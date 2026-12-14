import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient, Role } from '@prisma/client';
import type { MailMessage, MailProvider } from '@/features/core-foundation/contracts';
import { createStudentRecord } from '@/features/student-enrolment/service';
import { createAssessment } from '@/features/assessment-submission/service';
import {
  getStaffMarksheetWorkbench,
  getStudentMarksheet,
  publishAllStudentResults,
  setStudentPublishStatus,
  upsertAssessmentGrade,
} from '@/features/marksheet-results/service';

const prisma = new PrismaClient();

class NullMailProvider implements MailProvider {
  async send(message: MailMessage) {
    return { messageId: `noop-${message.to}`, provider: 'console' as const };
  }
}

describe('Marksheet & Results service (PostgreSQL)', () => {
  const createdUserIds: string[] = [];
  const createdProgrammeIds: string[] = [];
  const createdAssessmentIds: string[] = [];
  const TEST_YEAR = 2048;

  let adminId: string;
  let staffId: string;
  let progId: string;
  let student1UserId: string;
  let student1RecordId: string;
  let student2UserId: string;
  let student2RecordId: string;
  let otherStudentRecordId: string;
  let assessment1Id: string;
  let assessment2Id: string;

  beforeAll(async () => {
    await prisma.$connect();

    const admin = await prisma.user.create({
      data: {
        email: `mark-admin-${Date.now()}@registry.local`,
        name: 'Mark Admin',
        role: Role.ADMIN,
      },
    });
    const staff = await prisma.user.create({
      data: {
        email: `mark-staff-${Date.now()}@registry.local`,
        name: 'Mark Staff',
        role: Role.STAFF,
      },
    });
    staffId = staff.id;
    adminId = admin.id;
    createdUserIds.push(admin.id, staff.id);

    const prog = await prisma.programme.create({
      data: { code: `MK-${Date.now()}`, name: 'Test Marksheet Programme' },
    });
    const otherProg = await prisma.programme.create({
      data: { code: `MK-OTH-${Date.now()}`, name: 'Other Marksheet Programme' },
    });
    progId = prog.id;
    createdProgrammeIds.push(prog.id, otherProg.id);

    const mail = new NullMailProvider();
    const s1 = await createStudentRecord(
      admin.id,
      {
        fullName: 'Mark Student One',
        email: `mark-s1-${Date.now()}@registry.local`,
        dateOfBirth: '2003-04-04',
        programmeId: prog.id,
        academicYear: TEST_YEAR,
        status: 'ENROLLED',
        onboardingMode: 'invite',
        sendEmail: false,
      },
      { prisma, mail, appUrl: 'http://localhost:3000' }
    );
    const s2 = await createStudentRecord(
      admin.id,
      {
        fullName: 'Mark Student Two',
        email: `mark-s2-${Date.now()}@registry.local`,
        dateOfBirth: '2003-05-05',
        programmeId: prog.id,
        academicYear: TEST_YEAR,
        status: 'ENROLLED',
        onboardingMode: 'invite',
        sendEmail: false,
      },
      { prisma, mail, appUrl: 'http://localhost:3000' }
    );

    const s3Other = await createStudentRecord(
      adminId,
      {
        fullName: 'Other Cohort Student',
        email: `mark-s3-${Date.now()}@registry.local`,
        dateOfBirth: '2003-06-06',
        programmeId: createdProgrammeIds[1],
        academicYear: TEST_YEAR,
        status: 'ENROLLED',
        onboardingMode: 'invite',
        sendEmail: false,
      },
      { prisma, mail, appUrl: 'http://localhost:3000' }
    );

    student1UserId = s1.student.userId;
    student1RecordId = s1.student.id;
    student2UserId = s2.student.userId;
    student2RecordId = s2.student.id;
    otherStudentRecordId = s3Other.student.id;
    createdUserIds.push(student1UserId, student2UserId, s3Other.student.userId);

    const a1 = await createAssessment(
      staffId,
      {
        title: 'Algorithms CW1',
        moduleCode: 'CS501',
        moduleName: 'Algorithms',
        programmeId: prog.id,
        academicYear: TEST_YEAR,
        targetStudentId: null,
        deadline: new Date('2027-06-01T12:00:00.000Z'),
        isOpen: true,
      },
      prisma
    );
    const a2 = await createAssessment(
      staffId,
      {
        title: 'Databases CW2',
        moduleCode: 'CS502',
        moduleName: 'Databases',
        programmeId: prog.id,
        academicYear: TEST_YEAR,
        targetStudentId: null,
        deadline: new Date('2027-06-15T12:00:00.000Z'),
        isOpen: true,
      },
      prisma
    );
    assessment1Id = a1.id;
    assessment2Id = a2.id;
    createdAssessmentIds.push(a1.id, a2.id);
  });

  afterAll(async () => {
    await prisma.studentResultRelease.deleteMany({
      where: { updatedById: staffId },
    });
    await prisma.assessmentGrade.deleteMany({
      where: { gradedById: staffId },
    });
    if (createdAssessmentIds.length > 0) {
      await prisma.assessment.deleteMany({ where: { id: { in: createdAssessmentIds } } });
    }
    await prisma.studentSequence.deleteMany({ where: { year: TEST_YEAR } });
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    if (createdProgrammeIds.length > 0) {
      await prisma.programme.deleteMany({ where: { id: { in: createdProgrammeIds } } });
    }
    await prisma.$disconnect();
  });

  it('grades assessments, hides results until published, supports bulk publish-all and per-student withhold', async () => {
    // 1. Staff grades two assessments for student 1 (80 Distinction, 60 Merit -> avg 70 Distinction)
    // and one assessment for student 2 (35 Fail)
    const g1 = await upsertAssessmentGrade(
      staffId,
      { assessmentId: assessment1Id, studentRecordId: student1RecordId, score: 80 },
      prisma
    );
    expect(g1.classification).toBe('DISTINCTION');

    const g2 = await upsertAssessmentGrade(
      staffId,
      { assessmentId: assessment2Id, studentRecordId: student1RecordId, score: 60 },
      prisma
    );
    expect(g2.classification).toBe('MERIT');

    // Re-grading updates existing row cleanly
    const g2Updated = await upsertAssessmentGrade(
      staffId,
      { assessmentId: assessment2Id, studentRecordId: student1RecordId, score: 64 },
      prisma
    );
    expect(g2Updated.gradeId).toBe(g2.gradeId);
    expect(g2Updated.classification).toBe('MERIT');

    const g3 = await upsertAssessmentGrade(
      staffId,
      { assessmentId: assessment1Id, studentRecordId: student2RecordId, score: 35 },
      prisma
    );
    expect(g3.classification).toBe('FAIL');

    // 2. Before publish, Student sees zero grade entries (no leakage!)
    const s1BeforePublish = await getStudentMarksheet(student1UserId, prisma);
    expect(s1BeforePublish.published).toBe(false);
    expect(s1BeforePublish.entries).toEqual([]);
    expect(s1BeforePublish.averageScore).toBeNull();
    expect(s1BeforePublish.overallClassification).toBeNull();

    // 3. Bulk Publish All publishes both students' marksheets
    const bulkResult = await publishAllStudentResults(staffId, prisma);
    expect(bulkResult.publishedCount).toBeGreaterThanOrEqual(2);

    const s1Published = await getStudentMarksheet(student1UserId, prisma);
    expect(s1Published.published).toBe(true);
    expect(s1Published.entries).toHaveLength(2);
    expect(s1Published.averageScore).toBe(72);
    expect(s1Published.overallClassification).toBe('DISTINCTION');

    const s2Published = await getStudentMarksheet(student2UserId, prisma);
    expect(s2Published.published).toBe(true);
    expect(s2Published.entries).toHaveLength(1);
    expect(s2Published.overallClassification).toBe('FAIL');

    // 4. Withhold specifically Student 2 while keeping Student 1 published
    await setStudentPublishStatus(
      staffId,
      { studentRecordId: student2RecordId, isPublished: false },
      prisma
    );

    const s2Withheld = await getStudentMarksheet(student2UserId, prisma);
    expect(s2Withheld.published).toBe(false);
    expect(s2Withheld.entries).toEqual([]);
    expect(s2Withheld.averageScore).toBeNull();

    const s1StillPublished = await getStudentMarksheet(student1UserId, prisma);
    expect(s1StillPublished.published).toBe(true);

    // 5. Staff workbench summarizes both students cleanly
    const workbench = await getStaffMarksheetWorkbench(prisma);
    const wbS1 = workbench.students.find((s) => s.id === student1RecordId);
    const wbS2 = workbench.students.find((s) => s.id === student2RecordId);
    expect(wbS1?.isPublished).toBe(true);
    expect(wbS1?.averageScore).toBe(72);
    expect(wbS2?.isPublished).toBe(false);
    expect(wbS2?.gradedCount).toBe(1);
    expect(wbS1?.programmeId).toBe(progId);
    expect(workbench.assessments[0]?.programmeId).toBeTruthy();

    // 6. Cross-cohort grading blocked server-side
    await expect(
      upsertAssessmentGrade(
        staffId,
        { assessmentId: assessment1Id, studentRecordId: otherStudentRecordId, score: 75 },
        prisma
      )
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });
});
