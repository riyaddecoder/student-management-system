import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient, Role } from '@prisma/client';
import {
  createStudentRecord,
  searchCohortStudents,
  searchStudents,
  updateStudentRecord,
} from '@/features/student-enrolment/service';
import type { MailMessage, MailProvider } from '@/features/core-foundation/contracts';

const prisma = new PrismaClient();

class MemoryMailProvider implements MailProvider {
  public sent: MailMessage[] = [];
  async send(message: MailMessage) {
    this.sent.push(message);
    return { messageId: `mem-${this.sent.length}`, provider: 'console' as const };
  }
}

describe('Student Enrolment service (PostgreSQL)', () => {
  const createdUserIds: string[] = [];
  const createdProgrammeIds: string[] = [];
  let actorAdminId: string;
  let progAId: string;
  let progBId: string;
  const TEST_YEAR = 2041;

  beforeAll(async () => {
    await prisma.$connect();
    const admin = await prisma.user.create({
      data: {
        email: `enrol-admin-${Date.now()}@registry.local`,
        name: 'Enrolment Admin',
        role: Role.ADMIN,
      },
    });
    actorAdminId = admin.id;
    createdUserIds.push(admin.id);

    const progA = await prisma.programme.create({
      data: { code: `TST-A-${Date.now()}`, name: 'Test Programme Alpha' },
    });
    const progB = await prisma.programme.create({
      data: { code: `TST-B-${Date.now()}`, name: 'Test Programme Beta' },
    });
    progAId = progA.id;
    progBId = progB.id;
    createdProgrammeIds.push(progA.id, progB.id);
  });

  afterAll(async () => {
    await prisma.studentSequence.deleteMany({ where: { year: TEST_YEAR } });
    if (createdProgrammeIds.length > 0) {
      await prisma.studentFee.deleteMany({
        where: { student: { programmeId: { in: createdProgrammeIds } } },
      });
      await prisma.programmeFee.deleteMany({
        where: { programmeId: { in: createdProgrammeIds } },
      });
    }
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    if (createdProgrammeIds.length > 0) {
      await prisma.programme.deleteMany({ where: { id: { in: createdProgrammeIds } } });
    }
    await prisma.$disconnect();
  });

  it('auto-generates sequential SMS-YYYY-NNNN IDs and links a STUDENT user account', async () => {
    const mail = new MemoryMailProvider();
    const email1 = `student-a-${Date.now()}@registry.local`;
    const email2 = `student-b-${Date.now()}@registry.local`;

    const first = await createStudentRecord(
      actorAdminId,
      {
        fullName: 'Alice Turing',
        email: email1,
        dateOfBirth: '2004-03-10',
        programmeId: progAId,
        academicYear: TEST_YEAR,
        status: 'ENROLLED',
        onboardingMode: 'invite',
        sendEmail: true,
      },
      { prisma, mail, appUrl: 'http://localhost:3000' }
    );
    createdUserIds.push(first.student.userId);

    expect(first.student.studentId).toBe(`SMS-${TEST_YEAR}-0001`);
    expect(first.setupUrl).toContain('/setup?token=');
    expect(mail.sent).toHaveLength(1);

    const second = await createStudentRecord(
      actorAdminId,
      {
        fullName: 'Bob Hopper',
        email: email2,
        dateOfBirth: '2003-08-22',
        programmeId: progBId,
        academicYear: TEST_YEAR,
        status: 'DEFERRED',
        onboardingMode: 'temp_password',
        sendEmail: false,
      },
      { prisma, mail, appUrl: 'http://localhost:3000' }
    );
    createdUserIds.push(second.student.userId);

    expect(second.student.studentId).toBe(`SMS-${TEST_YEAR}-0002`);
    expect(second.tempPassword).toBeTruthy();
    expect(second.student.status).toBe('DEFERRED');

    await expect(
      createStudentRecord(
        actorAdminId,
        {
          fullName: 'Duplicate Email',
          email: email1,
          dateOfBirth: '2004-01-01',
          programmeId: progAId,
          academicYear: TEST_YEAR,
          status: 'ENROLLED',
          onboardingMode: 'invite',
          sendEmail: false,
        },
        { prisma, mail, appUrl: 'http://localhost:3000' }
      )
    ).rejects.toMatchObject({ code: 'CONFLICT' });
  });

  it('searches by name, studentId, programme, and status and updates status cleanly', async () => {
    const byId = await searchStudents(
      { query: `SMS-${TEST_YEAR}-0001`, programmeId: '', status: '', page: 1, pageSize: 20 },
      prisma
    );
    expect(byId.items).toHaveLength(1);
    expect(byId.items[0].fullName).toBe('Alice Turing');

    const byProgAndStatus = await searchStudents(
      { query: '', programmeId: progBId, status: 'DEFERRED', page: 1, pageSize: 20 },
      prisma
    );
    expect(byProgAndStatus.items.some((s) => s.fullName === 'Bob Hopper')).toBe(true);

    const target = byId.items[0];
    const updated = await updateStudentRecord(
      actorAdminId,
      {
        id: target.id,
        fullName: 'Alice M. Turing',
        email: target.email,
        dateOfBirth: '2004-03-10',
        programmeId: progBId,
        academicYear: TEST_YEAR,
        status: 'COMPLETED',
      },
      prisma
    );

    expect(updated.fullName).toBe('Alice M. Turing');
    expect(updated.status).toBe('COMPLETED');
    expect(updated.programmeId).toBe(progBId);
  });

  it('auto-assigns StudentFee on enrolment when a matching ProgrammeFee already exists', async () => {
    await prisma.programmeFee.create({
      data: {
        programmeId: progAId,
        academicYear: TEST_YEAR,
        amountCents: 410_000,
        dueDate: new Date('2027-03-01T00:00:00.000Z'),
      },
    });

    const mail = new MemoryMailProvider();
    const created = await createStudentRecord(
      actorAdminId,
      {
        fullName: 'Auto Fee Enrollee',
        email: `auto-fee-enrol-${Date.now()}@registry.local`,
        dateOfBirth: '2004-06-15',
        programmeId: progAId,
        academicYear: TEST_YEAR,
        status: 'ENROLLED',
        onboardingMode: 'invite',
        sendEmail: false,
      },
      { prisma, mail, appUrl: 'http://localhost:3000' }
    );
    createdUserIds.push(created.student.userId);

    const assignedFee = await prisma.studentFee.findUnique({
      where: { studentId: created.student.id },
    });
    expect(assignedFee?.assignedAmountCents).toBe(410_000);
  });

  it('searchCohortStudents returns bounded ENROLLED matches and exact cohort totalCount', async () => {
    const mail = new MemoryMailProvider();
    const secondEnrolled = await createStudentRecord(
      actorAdminId,
      {
        fullName: 'Cohort Second Student',
        email: `cohort-second-${Date.now()}@registry.local`,
        dateOfBirth: '2004-03-11',
        programmeId: progAId,
        academicYear: TEST_YEAR,
        status: 'ENROLLED',
        onboardingMode: 'invite',
        sendEmail: false,
      },
      { prisma, mail, appUrl: 'http://localhost:3000' }
    );
    createdUserIds.push(secondEnrolled.student.userId);

    const deferred = await createStudentRecord(
      actorAdminId,
      {
        fullName: 'Deferred Cohort Member',
        email: `deferred-cohort-${Date.now()}@registry.local`,
        dateOfBirth: '2004-02-10',
        programmeId: progAId,
        academicYear: TEST_YEAR,
        status: 'DEFERRED',
        onboardingMode: 'invite',
        sendEmail: false,
      },
      { prisma, mail, appUrl: 'http://localhost:3000' }
    );
    createdUserIds.push(deferred.student.userId);

    const fullCohort = await searchCohortStudents(
      {
        programmeId: progAId,
        academicYear: TEST_YEAR,
        query: '',
        limit: 20,
      },
      prisma
    );

    expect(fullCohort.totalCount).toBe(fullCohort.students.length);
    expect(fullCohort.totalCount).toBeGreaterThanOrEqual(2);
    expect(fullCohort.students.every((s) => s.programmeId === progAId && s.academicYear === TEST_YEAR)).toBe(true);
    expect(fullCohort.students.some((s) => s.fullName === 'Deferred Cohort Member')).toBe(false);

    const capped = await searchCohortStudents(
      {
        programmeId: progAId,
        academicYear: TEST_YEAR,
        query: 'Auto Fee',
        limit: 1,
      },
      prisma
    );
    expect(capped.totalCount).toBe(fullCohort.totalCount);
    expect(capped.students).toHaveLength(1);
    expect(capped.students[0].fullName).toBe('Auto Fee Enrollee');
  });
});
