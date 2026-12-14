import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient, Role } from '@prisma/client';
import type { MailMessage, MailProvider } from '@/features/core-foundation/contracts';
import { LocalStorageProvider } from '@/features/core-foundation/storage/local-provider';
import { PDF_MIME_TYPE } from '@/features/core-foundation/storage/validation';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createStudentRecord } from '@/features/student-enrolment/service';
import {
  assignStudentFeeFromProgramme,
  recordPaymentTransaction,
  upsertProgrammeFee,
} from '@/features/fees-payments/service';
import {
  createAssessment,
  submitAssessmentFile,
} from '@/features/assessment-submission/service';
import { upsertAssessmentGrade } from '@/features/marksheet-results/service';
import {
  getAdminDashboardData,
  getStaffDashboardData,
  getStudentDashboardData,
} from '@/features/dashboard/service';

const prisma = new PrismaClient();

class NullMailProvider implements MailProvider {
  async send(message: MailMessage) {
    return { messageId: `noop-${message.to}`, provider: 'console' as const };
  }
}

describe('Role Dashboard service (PostgreSQL)', () => {
  const createdUserIds: string[] = [];
  const createdProgrammeIds: string[] = [];
  const createdAssessmentIds: string[] = [];
  const TEST_YEAR = 2049;

  let storageRoot: string;
  let adminId: string;
  let staffId: string;
  let progId: string;
  let assignedStudentUserId: string;
  let unassignedStudentUserId: string;

  beforeAll(async () => {
    await prisma.$connect();
    storageRoot = mkdtempSync(path.join(tmpdir(), 'sms-dash-int-'));
    const storage = new LocalStorageProvider(storageRoot);

    const admin = await prisma.user.create({
      data: {
        email: `dash-admin-${Date.now()}@registry.local`,
        name: 'Dash Admin',
        role: Role.ADMIN,
      },
    });
    const staff = await prisma.user.create({
      data: {
        email: `dash-staff-${Date.now()}@registry.local`,
        name: 'Dash Staff',
        role: Role.STAFF,
      },
    });
    adminId = admin.id;
    staffId = staff.id;
    createdUserIds.push(admin.id, staff.id);

    const prog = await prisma.programme.create({
      data: { code: `DASH-${Date.now()}`, name: 'Dashboard Test Programme' },
    });
    const otherProg = await prisma.programme.create({
      data: { code: `DASH-OTH-${Date.now()}`, name: 'Other Dashboard Programme' },
    });
    progId = prog.id;
    createdProgrammeIds.push(prog.id, otherProg.id);

    const mail = new NullMailProvider();
    const s1 = await createStudentRecord(
      adminId,
      {
        fullName: 'Dash Student Assigned',
        email: `dash-s1-${Date.now()}@registry.local`,
        dateOfBirth: '2003-01-10',
        programmeId: progId,
        academicYear: TEST_YEAR,
        status: 'ENROLLED',
        onboardingMode: 'invite',
        sendEmail: false,
      },
      { prisma, mail, appUrl: 'http://localhost:3000' }
    );
    const s2 = await createStudentRecord(
      adminId,
      {
        fullName: 'Dash Student Unassigned',
        email: `dash-s2-${Date.now()}@registry.local`,
        dateOfBirth: '2003-02-10',
        programmeId: otherProg.id,
        academicYear: TEST_YEAR,
        status: 'ENROLLED',
        onboardingMode: 'invite',
        sendEmail: false,
      },
      { prisma, mail, appUrl: 'http://localhost:3000' }
    );
    assignedStudentUserId = s1.student.userId;
    unassignedStudentUserId = s2.student.userId;
    createdUserIds.push(assignedStudentUserId, unassignedStudentUserId);

    await upsertProgrammeFee(
      adminId,
      {
        programmeId: progId,
        academicYear: TEST_YEAR,
        amountCents: 200_000,
        dueDate: '2026-01-01',
      },
      prisma
    );

    const assignedFee = await assignStudentFeeFromProgramme(adminId, s1.student.id, prisma);
    await recordPaymentTransaction(
      adminId,
      {
        studentFeeId: assignedFee.studentFeeId,
        amountCents: 50_000,
        paymentDate: '2026-01-05',
        referenceNumber: `DASH-PAY-${Date.now()}`,
        notes: 'Deposit',
      },
      prisma
    );

    const a1 = await createAssessment(
      staffId,
      {
        title: 'Dash Upcoming 1',
        moduleCode: 'DS101',
        moduleName: 'Data Systems',
        programmeId: progId,
        academicYear: TEST_YEAR,
        targetStudentId: null,
        deadline: new Date('2028-05-01T12:00:00.000Z'),
        isOpen: true,
      },
      prisma
    );
    const a2 = await createAssessment(
      staffId,
      {
        title: 'Dash Upcoming 2',
        moduleCode: 'DS102',
        moduleName: 'Cloud Architecture',
        programmeId: progId,
        academicYear: TEST_YEAR,
        targetStudentId: null,
        deadline: new Date('2028-06-01T12:00:00.000Z'),
        isOpen: true,
      },
      prisma
    );
    const a3OtherProg = await createAssessment(
      staffId,
      {
        title: 'Other Programme Module',
        moduleCode: 'OTH999',
        moduleName: 'Unrelated Programme Course',
        programmeId: createdProgrammeIds[1],
        academicYear: TEST_YEAR,
        targetStudentId: null,
        deadline: new Date('2028-07-01T12:00:00.000Z'),
        isOpen: true,
      },
      prisma
    );
    createdAssessmentIds.push(a1.id, a2.id, a3OtherProg.id);

    const pdf = new File([Buffer.from('%PDF-1.4\n%%EOF', 'utf8')], 'dash.pdf', {
      type: PDF_MIME_TYPE,
    });
    await submitAssessmentFile(assignedStudentUserId, a1.id, pdf, {
      prisma,
      storage,
      now: new Date('2027-01-01T10:00:00.000Z'),
    });

    // Grade one submission on a2? Leave a1 submitted & ungraded so pendingGradingCount >= 1
    await upsertAssessmentGrade(
      staffId,
      { assessmentId: a2.id, studentRecordId: s1.student.id, score: 85 },
      prisma
    );
  });

  afterAll(async () => {
    await prisma.studentResultRelease.deleteMany({ where: { updatedById: staffId } });
    await prisma.assessmentGrade.deleteMany({ where: { gradedById: staffId } });
    if (createdAssessmentIds.length > 0) {
      await prisma.assessment.deleteMany({ where: { id: { in: createdAssessmentIds } } });
    }
    await prisma.studentSequence.deleteMany({ where: { year: TEST_YEAR } });
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    if (createdProgrammeIds.length > 0) {
      await prisma.programmeFee.deleteMany({ where: { programmeId: { in: createdProgrammeIds } } });
      await prisma.programme.deleteMany({ where: { id: { in: createdProgrammeIds } } });
    }
    rmSync(storageRoot, { recursive: true, force: true });
    await prisma.$disconnect();
  });

  it('computes accurate Admin, Staff, and Student dashboard metrics with role isolation', async () => {
    const asOf = new Date('2026-12-14T12:00:00.000Z');

    const adminData = await getAdminDashboardData(asOf, prisma);
    expect(adminData.totalStudents).toBeGreaterThanOrEqual(2);
    expect(adminData.overdueCount).toBeGreaterThanOrEqual(1);
    expect(adminData.overdueBalanceCents).toBeGreaterThanOrEqual(150_000);
    expect(adminData.feesRemainingLast5.length).toBeGreaterThanOrEqual(1);
    expect(adminData.feesRemainingLast5.length).toBeLessThanOrEqual(5);
    expect(adminData.awaitingFeesCount).toBeGreaterThanOrEqual(1);
    expect(
      adminData.awaitingFeesStudents.some((s) => s.fullName === 'Dash Student Unassigned')
    ).toBe(true);

    const staffData = await getStaffDashboardData(asOf, prisma);
    expect(staffData.assessmentsRemainingCount).toBeGreaterThanOrEqual(2);
    expect(staffData.pendingGradingCount).toBeGreaterThanOrEqual(1);
    expect(staffData.unpublishedMarksheetsCount).toBeGreaterThanOrEqual(2);
    expect(staffData.upcomingAssessments.some((a) => a.title === 'Dash Upcoming 1')).toBe(true);

    const student1Data = await getStudentDashboardData(assignedStudentUserId, asOf, prisma);
    expect(student1Data.dueFees?.outstandingCents).toBe(150_000);
    expect(student1Data.totalCoursesCount).toBe(2);
    expect(student1Data.upcomingAssessmentsCount).toBe(2);
    expect(student1Data.upcomingAssessments.some((a) => a.moduleCode === 'OTH999')).toBe(false);
    expect(student1Data.pendingUploadsCount).toBe(1);
    // Unpublished grade (85) must remain withheld on dashboard!
    expect(student1Data.marksheetSummary.published).toBe(false);
    expect(student1Data.marksheetSummary.averageScore).toBeNull();
    expect(student1Data.marksheetSummary.overallClassification).toBeNull();

    const student2Data = await getStudentDashboardData(unassignedStudentUserId, asOf, prisma);
    expect(student2Data.dueFees).toBeNull();
  });
});
