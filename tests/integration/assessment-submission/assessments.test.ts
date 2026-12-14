import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient, Role } from '@prisma/client';
import { LocalStorageProvider } from '@/features/core-foundation/storage/local-provider';
import {
  DOCX_MIME_TYPE,
  PDF_MIME_TYPE,
} from '@/features/core-foundation/storage/validation';
import type { MailMessage, MailProvider } from '@/features/core-foundation/contracts';
import { createStudentRecord } from '@/features/student-enrolment/service';
import {
  createAssessment,
  listStaffAssessments,
  listStudentAssessments,
  setAssessmentOpenStatus,
  submitAssessmentFile,
} from '@/features/assessment-submission/service';

const prisma = new PrismaClient();

class NullMailProvider implements MailProvider {
  async send(message: MailMessage) {
    return { messageId: `noop-${message.to}`, provider: 'console' as const };
  }
}

function makePdfFile(name = 'report.pdf'): File {
  const bytes = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF', 'utf8');
  return new File([bytes], name, { type: PDF_MIME_TYPE });
}

function makeDocxFile(name = 'revised.docx'): File {
  const header = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
  return new File([header], name, { type: DOCX_MIME_TYPE });
}

describe('Assessment Submission service (PostgreSQL + LocalStorage)', () => {
  const createdUserIds: string[] = [];
  const createdProgrammeIds: string[] = [];
  const createdAssessmentIds: string[] = [];
  const TEST_YEAR = 2046;
  const OTHER_YEAR = 2047;

  let storageRoot: string;
  let storage: LocalStorageProvider;
  let staffId: string;
  let progId: string;
  let otherProgId: string;
  let studentRecordId: string;
  let studentUserId: string;
  let secondStudentUserId: string;
  let otherProgrammeStudentUserId: string;
  let otherYearStudentUserId: string;

  beforeAll(async () => {
    await prisma.$connect();
    storageRoot = mkdtempSync(path.join(tmpdir(), 'sms-p3-int-'));
    storage = new LocalStorageProvider(storageRoot);

    const admin = await prisma.user.create({
      data: {
        email: `assess-admin-${Date.now()}@registry.local`,
        name: 'Assess Admin',
        role: Role.ADMIN,
      },
    });
    const staff = await prisma.user.create({
      data: {
        email: `assess-staff-${Date.now()}@registry.local`,
        name: 'Assess Staff',
        role: Role.STAFF,
      },
    });
    staffId = staff.id;
    createdUserIds.push(admin.id, staff.id);

    const prog = await prisma.programme.create({
      data: { code: `ASSESS-${Date.now()}`, name: 'Test Assessment Programme' },
    });
    const otherProg = await prisma.programme.create({
      data: { code: `ASSESS-OTH-${Date.now()}`, name: 'Other Programme' },
    });
    progId = prog.id;
    otherProgId = otherProg.id;
    createdProgrammeIds.push(prog.id, otherProg.id);

    const mail = new NullMailProvider();
    const s1 = await createStudentRecord(
      admin.id,
      {
        fullName: 'Tim Student',
        email: `tim-assess-${Date.now()}@registry.local`,
        dateOfBirth: '2003-01-12',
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
        fullName: 'Ada Student',
        email: `ada-assess-${Date.now()}@registry.local`,
        dateOfBirth: '2003-02-20',
        programmeId: prog.id,
        academicYear: TEST_YEAR,
        status: 'ENROLLED',
        onboardingMode: 'invite',
        sendEmail: false,
      },
      { prisma, mail, appUrl: 'http://localhost:3000' }
    );
    const sOtherProg = await createStudentRecord(
      admin.id,
      {
        fullName: 'Other Prog Student',
        email: `other-prog-assess-${Date.now()}@registry.local`,
        dateOfBirth: '2003-03-11',
        programmeId: otherProg.id,
        academicYear: TEST_YEAR,
        status: 'ENROLLED',
        onboardingMode: 'invite',
        sendEmail: false,
      },
      { prisma, mail, appUrl: 'http://localhost:3000' }
    );
    const sOtherYear = await createStudentRecord(
      admin.id,
      {
        fullName: 'Other Year Student',
        email: `other-year-assess-${Date.now()}@registry.local`,
        dateOfBirth: '2004-04-15',
        programmeId: prog.id,
        academicYear: OTHER_YEAR,
        status: 'ENROLLED',
        onboardingMode: 'invite',
        sendEmail: false,
      },
      { prisma, mail, appUrl: 'http://localhost:3000' }
    );

    studentRecordId = s1.student.id;
    studentUserId = s1.student.userId;
    secondStudentUserId = s2.student.userId;
    otherProgrammeStudentUserId = sOtherProg.student.userId;
    otherYearStudentUserId = sOtherYear.student.userId;
    createdUserIds.push(
      studentUserId,
      secondStudentUserId,
      otherProgrammeStudentUserId,
      otherYearStudentUserId
    );
  });

  afterAll(async () => {
    if (createdAssessmentIds.length > 0) {
      await prisma.assessment.deleteMany({
        where: { id: { in: createdAssessmentIds } },
      });
    }
    await prisma.studentSequence.deleteMany({ where: { year: { in: [TEST_YEAR, OTHER_YEAR] } } });
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    if (createdProgrammeIds.length > 0) {
      await prisma.programme.deleteMany({ where: { id: { in: createdProgrammeIds } } });
    }
    rmSync(storageRoot, { recursive: true, force: true });
    await prisma.$disconnect();
  });

  it('supports upload, pre-deadline resubmission with old file cleanup, and blocks post-deadline resubmission', async () => {
    const deadline = new Date('2027-03-01T12:00:00.000Z');
    const assessment = await createAssessment(
      staffId,
      {
        title: 'Midterm Coursework',
        moduleCode: 'CS401',
        moduleName: 'Compilers',
        programmeId: progId,
        academicYear: TEST_YEAR,
        targetStudentId: null,
        deadline,
        isOpen: true,
      },
      prisma
    );
    createdAssessmentIds.push(assessment.id);

    // 1. First on-time PDF upload
    const first = await submitAssessmentFile(studentUserId, assessment.id, makePdfFile('draft1.pdf'), {
      prisma,
      storage,
      now: new Date('2027-02-28T10:00:00.000Z'),
    });
    expect(first.isLate).toBe(false);
    expect(first.originalName).toBe('draft1.pdf');
    expect(existsSync(path.join(storageRoot, first.storageKey))).toBe(true);

    // 2. Pre-deadline DOCX resubmission replaces row and deletes old file
    const second = await submitAssessmentFile(
      studentUserId,
      assessment.id,
      makeDocxFile('final-paper.docx'),
      {
        prisma,
        storage,
        now: new Date('2027-03-01T11:30:00.000Z'),
      }
    );
    expect(second.id).toBe(first.id);
    expect(second.isLate).toBe(false);
    expect(second.originalName).toBe('final-paper.docx');
    expect(existsSync(path.join(storageRoot, first.storageKey))).toBe(false);
    expect(existsSync(path.join(storageRoot, second.storageKey))).toBe(true);

    // 3. Post-deadline resubmission rejected with CONFLICT
    await expect(
      submitAssessmentFile(studentUserId, assessment.id, makePdfFile('too-late.pdf'), {
        prisma,
        storage,
        now: new Date('2027-03-01T12:05:00.000Z'),
      })
    ).rejects.toMatchObject({ code: 'CONFLICT' });

    // 4. First-time late submission by another student is accepted and visually flagged isLate=true
    const lateFirst = await submitAssessmentFile(
      secondStudentUserId,
      assessment.id,
      makePdfFile('late-first.pdf'),
      {
        prisma,
        storage,
        now: new Date('2027-03-01T12:05:00.000Z'),
      }
    );
    expect(lateFirst.isLate).toBe(true);

    const staffList = await listStaffAssessments(prisma);
    const matching = staffList.find((a) => a.id === assessment.id);
    expect(matching?.submissions).toHaveLength(2);

    // 5. Closed assessment rejects even first-time submission
    await setAssessmentOpenStatus(staffId, { assessmentId: assessment.id, isOpen: false }, prisma);
    await expect(
      submitAssessmentFile(secondStudentUserId, assessment.id, makePdfFile('closed.pdf'), {
        prisma,
        storage,
        now: new Date('2027-02-20T10:00:00.000Z'),
      })
    ).rejects.toMatchObject({ code: 'CONFLICT' });
  });

  it('scopes assessments by Programme, Academic Year, and optional Specific Student', async () => {
    const deadline = new Date('2027-04-01T12:00:00.000Z');
    const cohortAssessment = await createAssessment(
      staffId,
      {
        title: 'Cohort Coursework',
        moduleCode: 'CS402',
        moduleName: 'Systems',
        programmeId: progId,
        academicYear: TEST_YEAR,
        targetStudentId: null,
        deadline,
        isOpen: true,
      },
      prisma
    );
    const individualAssessment = await createAssessment(
      staffId,
      {
        title: 'Tim Individual Resit',
        moduleCode: 'CS403',
        moduleName: 'Resit Project',
        programmeId: progId,
        academicYear: TEST_YEAR,
        targetStudentId: studentRecordId,
        deadline,
        isOpen: true,
      },
      prisma
    );
    createdAssessmentIds.push(cohortAssessment.id, individualAssessment.id);

    // Mismatched targetStudentId rejected on create
    await expect(
      createAssessment(
        staffId,
        {
          title: 'Invalid Target',
          moduleCode: 'CS404',
          moduleName: 'Bad',
          programmeId: otherProgId,
          academicYear: TEST_YEAR,
          targetStudentId: studentRecordId,
          deadline,
          isOpen: true,
        },
        prisma
      )
    ).rejects.toMatchObject({ code: 'VALIDATION_ERROR' });

    // Eligible student Tim sees both cohort & targeted assessment
    const timList = await listStudentAssessments(studentUserId, prisma);
    expect(timList.items.some((i) => i.assessment.id === cohortAssessment.id)).toBe(true);
    expect(timList.items.some((i) => i.assessment.id === individualAssessment.id)).toBe(true);

    // Peer Ada in same cohort sees cohortAssessment, NOT Tim's individual assessment
    const adaList = await listStudentAssessments(secondStudentUserId, prisma);
    expect(adaList.items.some((i) => i.assessment.id === cohortAssessment.id)).toBe(true);
    expect(adaList.items.some((i) => i.assessment.id === individualAssessment.id)).toBe(false);
    await expect(
      submitAssessmentFile(secondStudentUserId, individualAssessment.id, makePdfFile('ada.pdf'), {
        prisma,
        storage,
        now: new Date('2027-03-01T10:00:00.000Z'),
      })
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });

    // Other programme / other year students see neither and cannot upload
    const otherProgList = await listStudentAssessments(otherProgrammeStudentUserId, prisma);
    expect(otherProgList.items.some((i) => i.assessment.id === cohortAssessment.id)).toBe(false);
    await expect(
      submitAssessmentFile(
        otherProgrammeStudentUserId,
        cohortAssessment.id,
        makePdfFile('other-prog.pdf'),
        { prisma, storage, now: new Date('2027-03-01T10:00:00.000Z') }
      )
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });

    const otherYearList = await listStudentAssessments(otherYearStudentUserId, prisma);
    expect(otherYearList.items.some((i) => i.assessment.id === cohortAssessment.id)).toBe(false);
    await expect(
      submitAssessmentFile(
        otherYearStudentUserId,
        cohortAssessment.id,
        makePdfFile('other-year.pdf'),
        { prisma, storage, now: new Date('2027-03-01T10:00:00.000Z') }
      )
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });
});
