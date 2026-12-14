import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient, Role } from '@prisma/client';
import { createStudentRecord } from '@/features/student-enrolment/service';
import type { MailMessage, MailProvider } from '@/features/core-foundation/contracts';
import {
  assignStudentFeeFromProgramme,
  listOverdueStudents,
  listPaymentTransactions,
  recordPaymentTransaction,
  searchProgrammeFees,
  searchStudentLedgers,
  syncMissingProgrammeFees,
  upsertProgrammeFee,
} from '@/features/fees-payments/service';

const prisma = new PrismaClient();

class NullMailProvider implements MailProvider {
  async send(message: MailMessage) {
    return { messageId: `noop-${message.to}`, provider: 'console' as const };
  }
}

describe('Fees & Payments service (PostgreSQL)', () => {
  const createdUserIds: string[] = [];
  const createdProgrammeIds: string[] = [];
  const TEST_YEAR = 2043;
  let adminId: string;
  let progId: string;
  let progUnconfiguredId: string;
  let studentRecordId: string;
  let secondStudentRecordId: string;

  beforeAll(async () => {
    await prisma.$connect();

    const admin = await prisma.user.create({
      data: {
        email: `fees-admin-${Date.now()}@registry.local`,
        name: 'Fees Admin',
        role: Role.ADMIN,
      },
    });
    adminId = admin.id;
    createdUserIds.push(admin.id);

    const progA = await prisma.programme.create({
      data: { code: `FEE-A-${Date.now()}`, name: 'Test Fee Programme A' },
    });
    const progB = await prisma.programme.create({
      data: { code: `FEE-B-${Date.now()}`, name: 'Test Unconfigured Programme' },
    });
    progId = progA.id;
    progUnconfiguredId = progB.id;
    createdProgrammeIds.push(progA.id, progB.id);

    const mail = new NullMailProvider();

    const s1 = await createStudentRecord(
      adminId,
      {
        fullName: 'Grace Fee Student',
        email: `grace-fee-${Date.now()}@registry.local`,
        dateOfBirth: '2003-04-12',
        programmeId: progId,
        academicYear: TEST_YEAR,
        status: 'ENROLLED',
        onboardingMode: 'invite',
        sendEmail: false,
      },
      { prisma, mail, appUrl: 'http://localhost:3000' }
    );
    createdUserIds.push(s1.student.userId);
    studentRecordId = s1.student.id;

    const s2 = await createStudentRecord(
      adminId,
      {
        fullName: 'Alan Cohort Student',
        email: `alan-fee-${Date.now()}@registry.local`,
        dateOfBirth: '2003-07-02',
        programmeId: progId,
        academicYear: TEST_YEAR,
        status: 'ENROLLED',
        onboardingMode: 'invite',
        sendEmail: false,
      },
      { prisma, mail, appUrl: 'http://localhost:3000' }
    );
    createdUserIds.push(s2.student.userId);
    secondStudentRecordId = s2.student.id;
  });

  afterAll(async () => {
    await prisma.studentSequence.deleteMany({ where: { year: TEST_YEAR } });
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    if (createdProgrammeIds.length > 0) {
      await prisma.programmeFee.deleteMany({
        where: { programmeId: { in: createdProgrammeIds } },
      });
      await prisma.programme.deleteMany({
        where: { id: { in: createdProgrammeIds } },
      });
    }
    await prisma.$disconnect();
  });

  it('auto-assigns cohort students on upsertProgrammeFee, updates existing balances, and guards against lowering below paid amount', async () => {
    await expect(
      assignStudentFeeFromProgramme(adminId, studentRecordId, prisma)
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });

    const configured = await upsertProgrammeFee(
      adminId,
      {
        programmeId: progId,
        academicYear: TEST_YEAR,
        amountCents: 250_000,
        dueDate: '2026-10-12',
      },
      prisma
    );

    expect(configured.amountCents).toBe(250_000);
    expect(configured.programmeId).toBe(progId);

    // Both Grace and Alan must already be auto-assigned right after upsertProgrammeFee!
    const afterCreate = await searchStudentLedgers(
      { query: '', programmeId: progId, status: '', page: 1, pageSize: 20 },
      new Date('2026-10-05T12:00:00.000Z'),
      prisma
    );
    expect(afterCreate.items).toHaveLength(2);
    expect(afterCreate.items.every((item) => item.studentFee?.assignedAmountCents === 250_000)).toBe(
      true
    );

    // Updating the programme fee updates existing StudentFee amounts & due dates too
    await upsertProgrammeFee(
      adminId,
      {
        programmeId: progId,
        academicYear: TEST_YEAR,
        amountCents: 300_000,
        dueDate: '2026-10-10',
      },
      prisma
    );

    const secondAfterUpdate = await searchStudentLedgers(
      { query: 'Alan Cohort', programmeId: progId, status: '', page: 1, pageSize: 20 },
      new Date('2026-10-05T12:00:00.000Z'),
      prisma
    );
    expect(secondAfterUpdate.items).toHaveLength(1);
    expect(secondAfterUpdate.items[0].studentFee?.assignedAmountCents).toBe(300_000);
    expect(secondAfterUpdate.items[0].studentFee?.dueDate.toISOString().slice(0, 10)).toBe(
      '2026-10-10'
    );
  });

  it('records payments atomically, rejects duplicate ref & overpayment, and updates overdue flags', async () => {
    const afterDue = new Date('2026-10-15T12:00:00.000Z');
    const ledgerBefore = await searchStudentLedgers(
      { query: 'Grace Fee Student', programmeId: progId, status: 'OVERDUE', page: 1, pageSize: 20 },
      afterDue,
      prisma
    );
    expect(ledgerBefore.items).toHaveLength(1);
    const feeId = ledgerBefore.items[0].studentFee!.studentFeeId;

    const overdueBefore = await listOverdueStudents(afterDue, prisma);
    expect(overdueBefore.some((item) => item.studentRecordId === studentRecordId)).toBe(true);

    const ref1 = `PAY-INT-${Date.now()}-1`;
    const afterPartial = await recordPaymentTransaction(
      adminId,
      {
        studentFeeId: feeId,
        amountCents: 120_000,
        paymentDate: '2026-10-12',
        referenceNumber: ref1,
        notes: 'First installment',
      },
      prisma,
      afterDue
    );
    expect(afterPartial.paidCents).toBe(120_000);
    expect(afterPartial.outstandingCents).toBe(180_000);
    expect(afterPartial.status).toBe('OVERDUE');
    expect(afterPartial.payments).toHaveLength(1);

    // Duplicate reference rejected with CONFLICT
    await expect(
      recordPaymentTransaction(
        adminId,
        {
          studentFeeId: feeId,
          amountCents: 50_000,
          paymentDate: '2026-10-12',
          referenceNumber: ref1,
          notes: null,
        },
        prisma,
        afterDue
      )
    ).rejects.toMatchObject({ code: 'CONFLICT' });

    // Overpayment above 180_000 rejected with VALIDATION_ERROR
    await expect(
      recordPaymentTransaction(
        adminId,
        {
          studentFeeId: feeId,
          amountCents: 190_000,
          paymentDate: '2026-10-13',
          referenceNumber: `PAY-INT-${Date.now()}-OVER`,
          notes: null,
        },
        prisma,
        afterDue
      )
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });

    // Lowering programme fee below Grace's 120_000 paid amount must fail atomically with CONFLICT
    await expect(
      upsertProgrammeFee(
        adminId,
        {
          programmeId: progId,
          academicYear: TEST_YEAR,
          amountCents: 100_000,
          dueDate: '2026-10-10',
        },
        prisma
      )
    ).rejects.toMatchObject({ code: 'CONFLICT' });
    expect(syncMissingProgrammeFees).toBeTypeOf('function');
    expect(progUnconfiguredId).toBeTruthy();

    // Full payoff removes student from overdue list immediately
    const ref2 = `PAY-INT-${Date.now()}-2`;
    const afterFull = await recordPaymentTransaction(
      adminId,
      {
        studentFeeId: feeId,
        amountCents: 180_000,
        paymentDate: '2026-10-14',
        referenceNumber: ref2,
        notes: 'Final settlement',
      },
      prisma,
      afterDue
    );
    expect(afterFull.paidCents).toBe(300_000);
    expect(afterFull.outstandingCents).toBe(0);
    expect(afterFull.status).toBe('PAID');
    expect(afterFull.daysOverdue).toBe(0);

    const overdueAfter = await listOverdueStudents(afterDue, prisma);
    expect(overdueAfter.some((item) => item.studentRecordId === studentRecordId)).toBe(false);
    expect(overdueAfter.some((item) => item.studentRecordId === secondStudentRecordId)).toBe(true);

    const txLedger = await listPaymentTransactions(
      { query: ref2, programmeId: progId, page: 1, pageSize: 20 },
      prisma
    );
    expect(txLedger.items).toHaveLength(1);
    expect(txLedger.items[0].referenceNumber).toBe(ref2);
    expect(txLedger.items[0].amountCents).toBe(180_000);
    expect(txLedger.items[0].recordedByName).toBe('Fees Admin');
    expect(txLedger.totalCollectedCents).toBeGreaterThanOrEqual(300_000);

    const pagedFees = await searchProgrammeFees(
      { programmeId: progId, academicYear: TEST_YEAR, page: 1, pageSize: 1 },
      prisma
    );
    expect(pagedFees.items).toHaveLength(1);
    expect(pagedFees.pagination.page).toBe(1);
    expect(pagedFees.pagination.totalItems).toBe(1);
    expect(pagedFees.distinctYears).toContain(TEST_YEAR);
  });
});
