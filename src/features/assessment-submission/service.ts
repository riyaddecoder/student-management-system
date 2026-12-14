import { Prisma, type PrismaClient } from '@prisma/client';
import type { StorageProvider } from '@/features/core-foundation/contracts';
import { getStorageProvider } from '@/features/core-foundation/storage';
import { getAssessmentUploadPolicy } from '@/features/core-foundation/storage/validation';
import { getStudentByUserId } from '@/features/student-enrolment/service';
import type { StudentSummary } from '@/features/student-enrolment/contracts';
import { db } from '@/lib/db';
import { AppError } from '@/lib/errors';
import type {
  AssessmentLookupContract,
  AssessmentSubmissionSummary,
  AssessmentSummary,
} from './contracts';
import {
  evaluateSubmissionEligibility,
  isStudentEligibleForAssessment,
  type SubmissionEligibilityResult,
} from './domain';
import type { CreateAssessmentInput, ToggleAssessmentOpenInput } from './schemas';

const ASSESSMENT_INCLUDE = {
  programme: {
    select: { id: true, code: true, name: true },
  },
  targetStudent: {
    select: { id: true, studentId: true, fullName: true },
  },
  createdBy: {
    select: { id: true, name: true },
  },
} satisfies Prisma.AssessmentInclude;

const SUBMISSION_INCLUDE = {
  student: {
    select: {
      id: true,
      studentId: true,
      fullName: true,
      programme: {
        select: { code: true },
      },
    },
  },
} satisfies Prisma.AssessmentSubmissionInclude;

type AssessmentRow = Prisma.AssessmentGetPayload<{ include: typeof ASSESSMENT_INCLUDE }>;
type SubmissionRow = Prisma.AssessmentSubmissionGetPayload<{ include: typeof SUBMISSION_INCLUDE }>;

function mapAssessment(row: AssessmentRow): AssessmentSummary {
  return {
    id: row.id,
    title: row.title,
    moduleCode: row.moduleCode,
    moduleName: row.moduleName,
    deadline: row.deadline,
    isOpen: row.isOpen,
    programmeId: row.programme.id,
    programmeCode: row.programme.code,
    programmeName: row.programme.name,
    academicYear: row.academicYear,
    targetStudentId: row.targetStudent?.id ?? null,
    targetStudentStudentId: row.targetStudent?.studentId ?? null,
    targetStudentName: row.targetStudent?.fullName ?? null,
    createdById: row.createdById,
    createdByName: row.createdBy.name,
    createdAt: row.createdAt,
  };
}

function mapSubmission(row: SubmissionRow): AssessmentSubmissionSummary {
  return {
    id: row.id,
    assessmentId: row.assessmentId,
    studentRecordId: row.student.id,
    studentId: row.student.studentId,
    studentName: row.student.fullName,
    programmeCode: row.student.programme.code,
    storageKey: row.storageKey,
    originalName: row.originalName,
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes,
    submittedAt: row.submittedAt,
    isLate: row.isLate,
  };
}

export async function createAssessment(
  actorId: string,
  input: CreateAssessmentInput,
  prismaClient?: PrismaClient
): Promise<AssessmentSummary> {
  const prisma = prismaClient ?? db;

  const programme = await prisma.programme.findFirst({
    where: { id: input.programmeId, isActive: true },
    select: { id: true },
  });
  if (!programme) {
    throw new AppError('NOT_FOUND', 'Selected programme was not found.');
  }

  if (input.targetStudentId) {
    const targetStudent = await prisma.student.findUnique({
      where: { id: input.targetStudentId },
      select: { id: true, programmeId: true, academicYear: true },
    });
    if (!targetStudent) {
      throw new AppError('NOT_FOUND', 'Selected student record was not found.');
    }
    if (
      targetStudent.programmeId !== input.programmeId ||
      targetStudent.academicYear !== input.academicYear
    ) {
      throw new AppError(
        'VALIDATION_ERROR',
        'Target student must belong to the selected programme and academic year.'
      );
    }
  }

  const created = await prisma.$transaction(async (tx) => {
    const assessment = await tx.assessment.create({
      data: {
        title: input.title,
        moduleCode: input.moduleCode,
        moduleName: input.moduleName,
        deadline: input.deadline,
        isOpen: input.isOpen,
        programmeId: input.programmeId,
        academicYear: input.academicYear,
        targetStudentId: input.targetStudentId ?? null,
        createdById: actorId,
      },
      include: ASSESSMENT_INCLUDE,
    });

    await tx.auditLog.create({
      data: {
        actorId,
        action: 'ASSESSMENT_CREATED',
        targetType: 'Assessment',
        targetId: assessment.id,
        metadata: {
          title: assessment.title,
          moduleCode: assessment.moduleCode,
          programmeId: assessment.programmeId,
          academicYear: assessment.academicYear,
          targetStudentId: assessment.targetStudentId,
          deadline: assessment.deadline.toISOString(),
        },
      },
    });

    return assessment;
  });

  return mapAssessment(created);
}

export async function setAssessmentOpenStatus(
  actorId: string,
  input: ToggleAssessmentOpenInput,
  prismaClient?: PrismaClient
): Promise<AssessmentSummary> {
  const prisma = prismaClient ?? db;

  const existing = await prisma.assessment.findUnique({
    where: { id: input.assessmentId },
    select: { id: true },
  });
  if (!existing) {
    throw new AppError('NOT_FOUND', 'Assessment was not found.');
  }

  const updated = await prisma.$transaction(async (tx) => {
    const assessment = await tx.assessment.update({
      where: { id: input.assessmentId },
      data: { isOpen: input.isOpen },
      include: ASSESSMENT_INCLUDE,
    });

    await tx.auditLog.create({
      data: {
        actorId,
        action: 'ASSESSMENT_STATUS_UPDATED',
        targetType: 'Assessment',
        targetId: assessment.id,
        metadata: { isOpen: input.isOpen },
      },
    });

    return assessment;
  });

  return mapAssessment(updated);
}

export interface StaffAssessmentWithSubmissions extends AssessmentSummary {
  submissions: AssessmentSubmissionSummary[];
}

export async function listStaffAssessments(
  prismaClient?: PrismaClient
): Promise<StaffAssessmentWithSubmissions[]> {
  const prisma = prismaClient ?? db;
  const rows = await prisma.assessment.findMany({
    include: {
      ...ASSESSMENT_INCLUDE,
      submissions: {
        include: SUBMISSION_INCLUDE,
        orderBy: [{ submittedAt: 'desc' }],
      },
    },
    orderBy: [{ deadline: 'desc' }, { createdAt: 'desc' }],
  });

  return rows.map((row) => ({
    ...mapAssessment(row),
    submissions: row.submissions.map(mapSubmission),
  }));
}

export interface StudentAssessmentItem {
  assessment: AssessmentSummary;
  submission: AssessmentSubmissionSummary | null;
  eligibility: SubmissionEligibilityResult;
}

export async function listStudentAssessments(
  studentUserId: string,
  prismaClient?: PrismaClient,
  now: Date = new Date()
): Promise<{ student: StudentSummary; items: StudentAssessmentItem[] }> {
  const prisma = prismaClient ?? db;
  const student = await getStudentByUserId(studentUserId, prisma);
  if (!student) {
    throw new AppError('FORBIDDEN', 'A linked student enrolment profile is required.');
  }

  const assessments = await prisma.assessment.findMany({
    where: {
      programmeId: student.programmeId,
      academicYear: student.academicYear,
      OR: [{ targetStudentId: null }, { targetStudentId: student.id }],
    },
    include: {
      ...ASSESSMENT_INCLUDE,
      submissions: {
        where: { studentId: student.id },
        include: SUBMISSION_INCLUDE,
        take: 1,
      },
    },
    orderBy: [{ deadline: 'asc' }, { createdAt: 'desc' }],
  });

  const items: StudentAssessmentItem[] = assessments.map((row) => {
    const mapped = mapAssessment(row);
    const submission = row.submissions[0] ? mapSubmission(row.submissions[0]) : null;
    const eligibility = evaluateSubmissionEligibility({
      now,
      deadline: mapped.deadline,
      isOpen: mapped.isOpen,
      hasExistingSubmission: submission !== null,
    });

    return {
      assessment: mapped,
      submission,
      eligibility,
    };
  });

  return { student, items };
}

export async function submitAssessmentFile(
  studentUserId: string,
  assessmentId: string,
  file: File,
  deps?: {
    prisma?: PrismaClient;
    storage?: StorageProvider;
    now?: Date;
  }
): Promise<AssessmentSubmissionSummary> {
  const prisma = deps?.prisma ?? db;
  const storage = deps?.storage ?? getStorageProvider();
  const now = deps?.now ?? new Date();

  const student = await getStudentByUserId(studentUserId, prisma);
  if (!student) {
    throw new AppError('FORBIDDEN', 'A linked student enrolment profile is required.');
  }
  if (student.status !== 'ENROLLED') {
    throw new AppError('FORBIDDEN', 'Only currently enrolled students may upload coursework.');
  }

  const assessment = await prisma.assessment.findUnique({
    where: { id: assessmentId },
    select: {
      id: true,
      title: true,
      deadline: true,
      isOpen: true,
      programmeId: true,
      academicYear: true,
      targetStudentId: true,
    },
  });
  if (!assessment) {
    throw new AppError('NOT_FOUND', 'Assessment was not found.');
  }
  if (!isStudentEligibleForAssessment(student, assessment)) {
    throw new AppError(
      'FORBIDDEN',
      'This assessment is not assigned to your programme or academic cohort.'
    );
  }

  const existingBeforeUpload = await prisma.assessmentSubmission.findUnique({
    where: {
      assessmentId_studentId: {
        assessmentId,
        studentId: student.id,
      },
    },
    select: { id: true, storageKey: true },
  });

  const preCheck = evaluateSubmissionEligibility({
    now,
    deadline: assessment.deadline,
    isOpen: assessment.isOpen,
    hasExistingSubmission: existingBeforeUpload !== null,
  });

  if (!preCheck.allowed) {
    throw new AppError('CONFLICT', preCheck.message);
  }

  const uploaded = await storage.upload(file, getAssessmentUploadPolicy());
  let previousStorageKey: string | null = null;

  try {
    const saved = await prisma.$transaction(async (tx) => {
      const existing = await tx.assessmentSubmission.findUnique({
        where: {
          assessmentId_studentId: {
            assessmentId,
            studentId: student.id,
          },
        },
        select: { id: true, storageKey: true },
      });

      const txEligibility = evaluateSubmissionEligibility({
        now,
        deadline: assessment.deadline,
        isOpen: assessment.isOpen,
        hasExistingSubmission: existing !== null,
      });

      if (!txEligibility.allowed) {
        throw new AppError('CONFLICT', txEligibility.message);
      }

      if (existing) {
        previousStorageKey = existing.storageKey;
      }

      const submission = await tx.assessmentSubmission.upsert({
        where: {
          assessmentId_studentId: {
            assessmentId,
            studentId: student.id,
          },
        },
        update: {
          storageKey: uploaded.storageKey,
          originalName: uploaded.originalName,
          mimeType: uploaded.mimeType,
          sizeBytes: uploaded.sizeBytes,
          submittedAt: now,
          isLate: txEligibility.isLate,
        },
        create: {
          assessmentId,
          studentId: student.id,
          storageKey: uploaded.storageKey,
          originalName: uploaded.originalName,
          mimeType: uploaded.mimeType,
          sizeBytes: uploaded.sizeBytes,
          submittedAt: now,
          isLate: txEligibility.isLate,
        },
        include: SUBMISSION_INCLUDE,
      });

      await tx.auditLog.create({
        data: {
          actorId: studentUserId,
          action: existing ? 'SUBMISSION_RESUBMITTED' : 'SUBMISSION_UPLOADED',
          targetType: 'AssessmentSubmission',
          targetId: submission.id,
          metadata: {
            assessmentId,
            studentId: student.studentId,
            originalName: uploaded.originalName,
            isLate: txEligibility.isLate,
          },
        },
      });

      return submission;
    });

    if (previousStorageKey && previousStorageKey !== uploaded.storageKey) {
      await storage.remove(previousStorageKey).catch((err) => {
        console.warn('[AssessmentSubmission] Failed to delete superseded file:', err);
      });
    }

    return mapSubmission(saved);
  } catch (err) {
    await storage.remove(uploaded.storageKey).catch(() => {});
    throw err;
  }
}

export function createAssessmentLookupContract(
  prismaClient?: PrismaClient
): AssessmentLookupContract {
  const prisma = prismaClient ?? db;
  return {
    async listAssessments() {
      const rows = await prisma.assessment.findMany({
        include: ASSESSMENT_INCLUDE,
        orderBy: [{ deadline: 'desc' }, { createdAt: 'desc' }],
      });
      return rows.map(mapAssessment);
    },
    async getAssessmentById(id: string) {
      const row = await prisma.assessment.findUnique({
        where: { id },
        include: ASSESSMENT_INCLUDE,
      });
      return row ? mapAssessment(row) : null;
    },
    async listSubmissionsForAssessment(assessmentId: string) {
      const rows = await prisma.assessmentSubmission.findMany({
        where: { assessmentId },
        include: SUBMISSION_INCLUDE,
        orderBy: [{ submittedAt: 'desc' }],
      });
      return rows.map(mapSubmission);
    },
    async listSubmissionsForStudent(studentRecordId: string) {
      const rows = await prisma.assessmentSubmission.findMany({
        where: { studentId: studentRecordId },
        include: SUBMISSION_INCLUDE,
        orderBy: [{ submittedAt: 'desc' }],
      });
      return rows.map(mapSubmission);
    },
  };
}
