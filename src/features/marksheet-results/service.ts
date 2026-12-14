import type { PrismaClient } from '@prisma/client';
import { isStudentEligibleForAssessment } from '@/features/assessment-submission/domain';
import { createAssessmentLookupContract } from '@/features/assessment-submission/service';
import type { AssessmentSummary } from '@/features/assessment-submission/contracts';
import { createStudentLookupContract, getStudentByUserId } from '@/features/student-enrolment/service';
import { db } from '@/lib/db';
import { AppError } from '@/lib/errors';
import type {
  MarksheetEntrySummary,
  MarksheetLookupContract,
  ResultClassification,
  StudentMarksheetResult,
} from './contracts';
import { classifyScore, computeOverallMarksheetStats } from './domain';
import type { SetStudentPublishInput, UpsertGradeInput } from './schemas';

export async function upsertAssessmentGrade(
  actorId: string,
  input: UpsertGradeInput,
  prismaClient?: PrismaClient
): Promise<MarksheetEntrySummary> {
  const prisma = prismaClient ?? db;

  const [assessment, student] = await Promise.all([
    prisma.assessment.findUnique({
      where: { id: input.assessmentId },
      select: {
        id: true,
        title: true,
        moduleCode: true,
        moduleName: true,
        programmeId: true,
        academicYear: true,
        targetStudentId: true,
      },
    }),
    prisma.student.findUnique({
      where: { id: input.studentRecordId },
      select: { id: true, studentId: true, programmeId: true, academicYear: true },
    }),
  ]);

  if (!assessment) {
    throw new AppError('NOT_FOUND', 'Assessment was not found.');
  }
  if (!student) {
    throw new AppError('NOT_FOUND', 'Student record was not found.');
  }
  if (!isStudentEligibleForAssessment(student, assessment)) {
    throw new AppError(
      'FORBIDDEN',
      'This student is outside the programme, academic year, or target restriction for this assessment.'
    );
  }

  const classification = classifyScore(input.score);

  const saved = await prisma.$transaction(async (tx) => {
    const grade = await tx.assessmentGrade.upsert({
      where: {
        assessmentId_studentId: {
          assessmentId: assessment.id,
          studentId: student.id,
        },
      },
      update: {
        score: input.score,
        classification,
        gradedById: actorId,
      },
      create: {
        assessmentId: assessment.id,
        studentId: student.id,
        score: input.score,
        classification,
        gradedById: actorId,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId,
        action: 'GRADE_RECORDED',
        targetType: 'AssessmentGrade',
        targetId: grade.id,
        metadata: {
          assessmentId: assessment.id,
          studentId: student.studentId,
          score: grade.score,
          classification: grade.classification,
        },
      },
    });

    return grade;
  });

  return {
    gradeId: saved.id,
    assessmentId: assessment.id,
    assessmentTitle: assessment.title,
    moduleCode: assessment.moduleCode,
    moduleName: assessment.moduleName,
    score: saved.score,
    classification: saved.classification,
    gradedAt: saved.updatedAt,
  };
}

export async function setStudentPublishStatus(
  actorId: string,
  input: SetStudentPublishInput,
  prismaClient?: PrismaClient
): Promise<{ studentRecordId: string; isPublished: boolean; publishedAt: Date | null }> {
  const prisma = prismaClient ?? db;

  const student = await prisma.student.findUnique({
    where: { id: input.studentRecordId },
    select: { id: true, studentId: true },
  });
  if (!student) {
    throw new AppError('NOT_FOUND', 'Student record was not found.');
  }

  const publishedAt = input.isPublished ? new Date() : null;

  const saved = await prisma.$transaction(async (tx) => {
    const release = await tx.studentResultRelease.upsert({
      where: { studentId: student.id },
      update: {
        isPublished: input.isPublished,
        publishedAt,
        updatedById: actorId,
      },
      create: {
        studentId: student.id,
        isPublished: input.isPublished,
        publishedAt,
        updatedById: actorId,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId,
        action: input.isPublished ? 'RESULTS_PUBLISHED_STUDENT' : 'RESULTS_WITHHELD_STUDENT',
        targetType: 'StudentResultRelease',
        targetId: release.id,
        metadata: {
          studentId: student.studentId,
          isPublished: input.isPublished,
        },
      },
    });

    return release;
  });

  return {
    studentRecordId: student.id,
    isPublished: saved.isPublished,
    publishedAt: saved.publishedAt,
  };
}

export async function publishAllStudentResults(
  actorId: string,
  prismaClient?: PrismaClient
): Promise<{ publishedCount: number }> {
  const prisma = prismaClient ?? db;
  const now = new Date();

  const publishedCount = await prisma.$transaction(async (tx) => {
    const affected = await tx.$executeRaw`
      INSERT INTO "StudentResultRelease" (
        "id",
        "studentId",
        "isPublished",
        "publishedAt",
        "updatedById",
        "createdAt",
        "updatedAt"
      )
      SELECT
        gen_random_uuid()::text,
        s."id",
        true,
        ${now},
        ${actorId},
        ${now},
        ${now}
      FROM "Student" s
      ON CONFLICT ("studentId") DO UPDATE SET
        "isPublished" = true,
        "publishedAt" = EXCLUDED."publishedAt",
        "updatedById" = EXCLUDED."updatedById",
        "updatedAt" = EXCLUDED."updatedAt"
    `;

    await tx.auditLog.create({
      data: {
        actorId,
        action: 'RESULTS_PUBLISHED_ALL',
        targetType: 'StudentResultRelease',
        metadata: { publishedCount: Number(affected) },
      },
    });

    return Number(affected);
  });

  return { publishedCount };
}

export interface StaffMarksheetStudentRow {
  id: string;
  studentId: string;
  fullName: string;
  email: string;
  programmeId: string;
  programmeCode: string;
  academicYear: number;
  enrolmentStatus: string;
  isPublished: boolean;
  publishedAt: Date | null;
  gradedCount: number;
  averageScore: number | null;
  overallClassification: ResultClassification | null;
}

export interface StaffMarksheetSubmissionContext {
  assessmentId: string;
  studentRecordId: string;
  isLate: boolean;
  originalName: string;
}

export interface StaffMarksheetGradeRow {
  id: string;
  assessmentId: string;
  studentRecordId: string;
  score: number;
  classification: ResultClassification;
  updatedAt: Date;
}

export interface StaffMarksheetWorkbench {
  assessments: AssessmentSummary[];
  students: StaffMarksheetStudentRow[];
  submissions: StaffMarksheetSubmissionContext[];
  grades: StaffMarksheetGradeRow[];
}

export async function getStaffMarksheetWorkbench(
  prismaClient?: PrismaClient
): Promise<StaffMarksheetWorkbench> {
  const prisma = prismaClient ?? db;
  const studentLookup = createStudentLookupContract(prisma);
  const assessmentLookup = createAssessmentLookupContract(prisma);

  const [assessments, students, rawSubmissions, rawGrades, releases] = await Promise.all([
    assessmentLookup.listAssessments(),
    studentLookup.listStudentsSummary(),
    prisma.assessmentSubmission.findMany({
      select: {
        assessmentId: true,
        studentId: true,
        isLate: true,
        originalName: true,
      },
    }),
    prisma.assessmentGrade.findMany({
      select: {
        id: true,
        assessmentId: true,
        studentId: true,
        score: true,
        classification: true,
        updatedAt: true,
      },
    }),
    prisma.studentResultRelease.findMany({
      select: {
        studentId: true,
        isPublished: true,
        publishedAt: true,
      },
    }),
  ]);

  const releaseByStudent = new Map(releases.map((r) => [r.studentId, r]));
  const scoresByStudent = new Map<string, number[]>();
  for (const grade of rawGrades) {
    const existing = scoresByStudent.get(grade.studentId) ?? [];
    existing.push(grade.score);
    scoresByStudent.set(grade.studentId, existing);
  }

  const studentRows: StaffMarksheetStudentRow[] = students.map((student) => {
    const release = releaseByStudent.get(student.id);
    const scores = scoresByStudent.get(student.id) ?? [];
    const stats = computeOverallMarksheetStats(scores);

    return {
      id: student.id,
      studentId: student.studentId,
      fullName: student.fullName,
      email: student.email,
      programmeId: student.programmeId,
      programmeCode: student.programmeCode,
      academicYear: student.academicYear,
      enrolmentStatus: student.status,
      isPublished: release?.isPublished ?? false,
      publishedAt: release?.publishedAt ?? null,
      gradedCount: scores.length,
      averageScore: stats.averageScore,
      overallClassification: stats.overallClassification,
    };
  });

  return {
    assessments,
    students: studentRows,
    submissions: rawSubmissions.map((sub) => ({
      assessmentId: sub.assessmentId,
      studentRecordId: sub.studentId,
      isLate: sub.isLate,
      originalName: sub.originalName,
    })),
    grades: rawGrades.map((g) => ({
      id: g.id,
      assessmentId: g.assessmentId,
      studentRecordId: g.studentId,
      score: g.score,
      classification: g.classification,
      updatedAt: g.updatedAt,
    })),
  };
}

/**
 * Queries a student's marksheet strictly gated by StudentResultRelease.isPublished.
 * When withheld or unpublished, returns empty entries without querying/leaking grades.
 */
export async function getStudentMarksheet(
  studentUserId: string,
  prismaClient?: PrismaClient
): Promise<StudentMarksheetResult> {
  const prisma = prismaClient ?? db;
  const student = await getStudentByUserId(studentUserId, prisma);
  if (!student) {
    throw new AppError('FORBIDDEN', 'A linked student enrolment profile is required.');
  }

  const studentInfo = {
    id: student.id,
    studentId: student.studentId,
    fullName: student.fullName,
    programmeCode: student.programmeCode,
    programmeName: student.programmeName,
    academicYear: student.academicYear,
  };

  const release = await prisma.studentResultRelease.findUnique({
    where: { studentId: student.id },
    select: { isPublished: true, publishedAt: true },
  });

  if (!release || !release.isPublished) {
    return {
      published: false,
      publishedAt: null,
      student: studentInfo,
      averageScore: null,
      overallClassification: null,
      entries: [],
    };
  }

  const gradeRows = await prisma.assessmentGrade.findMany({
    where: { studentId: student.id },
    include: {
      assessment: {
        select: { id: true, title: true, moduleCode: true, moduleName: true },
      },
    },
    orderBy: [{ assessment: { moduleCode: 'asc' } }, { assessment: { title: 'asc' } }],
  });

  const entries: MarksheetEntrySummary[] = gradeRows.map((row) => ({
    gradeId: row.id,
    assessmentId: row.assessment.id,
    assessmentTitle: row.assessment.title,
    moduleCode: row.assessment.moduleCode,
    moduleName: row.assessment.moduleName,
    score: row.score,
    classification: row.classification,
    gradedAt: row.updatedAt,
  }));

  const stats = computeOverallMarksheetStats(entries.map((e) => e.score));

  return {
    published: true,
    publishedAt: release.publishedAt,
    student: studentInfo,
    averageScore: stats.averageScore,
    overallClassification: stats.overallClassification,
    entries,
  };
}

export function createMarksheetLookupContract(
  prismaClient?: PrismaClient
): MarksheetLookupContract {
  return {
    getStudentMarksheet: (studentUserId: string) =>
      getStudentMarksheet(studentUserId, prismaClient),
  };
}
