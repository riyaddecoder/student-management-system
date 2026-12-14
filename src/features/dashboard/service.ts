import type { PrismaClient } from '@prisma/client';
import type { FeeStatus, OverdueStudentSummary, StudentFeeSummary } from '@/features/fees-payments/contracts';
import { computeFeeSummary } from '@/features/fees-payments/domain';
import { getStudentFeeByStudentId, listOverdueStudents } from '@/features/fees-payments/service';
import type { ResultClassification } from '@/features/marksheet-results/contracts';
import { getStudentMarksheet } from '@/features/marksheet-results/service';
import type { StudentSummary } from '@/features/student-enrolment/contracts';
import { getStudentByUserId } from '@/features/student-enrolment/service';
import { db } from '@/lib/db';
import { AppError } from '@/lib/errors';

export interface AdminRemainingFeeRow {
  studentRecordId: string;
  studentId: string;
  fullName: string;
  programmeCode: string;
  assignedAmountCents: number;
  paidCents: number;
  outstandingCents: number;
  dueDate: Date;
  status: FeeStatus;
}

export interface AdminAwaitingFeeStudentRow {
  studentRecordId: string;
  studentId: string;
  fullName: string;
  programmeCode: string;
  academicYear: number;
  hasProgrammeFeeConfigured: boolean;
}

export interface AdminDashboardData {
  totalStudents: number;
  enrolledStudents: number;
  activeProgrammes: number;
  overdueBalanceCents: number;
  overdueCount: number;
  overdueStudents: OverdueStudentSummary[];
  totalOutstandingCents: number;
  feesRemainingCount: number;
  feesRemainingLast5: AdminRemainingFeeRow[];
  awaitingFeesCount: number;
  awaitingFeesStudents: AdminAwaitingFeeStudentRow[];
}

export interface StaffUpcomingAssessmentRow {
  id: string;
  title: string;
  moduleCode: string;
  moduleName: string;
  programmeCode: string;
  academicYear: number;
  targetStudentLabel: string | null;
  deadline: Date;
  submissionsCount: number;
  gradedCount: number;
}

export interface StaffUnpublishedStudentRow {
  id: string;
  studentId: string;
  fullName: string;
  programmeCode: string;
  gradedCount: number;
}

export interface StaffDashboardData {
  assessmentsRemainingCount: number;
  totalOpenAssessmentsCount: number;
  pendingGradingCount: number;
  unpublishedMarksheetsCount: number;
  publishedMarksheetsCount: number;
  totalStudentsCount: number;
  upcomingAssessments: StaffUpcomingAssessmentRow[];
  unpublishedStudents: StaffUnpublishedStudentRow[];
}

export interface StudentUpcomingAssessmentRow {
  id: string;
  title: string;
  moduleCode: string;
  moduleName: string;
  deadline: Date;
  submitted: boolean;
  isLate: boolean;
}

export interface StudentDashboardData {
  student: StudentSummary;
  dueFees: StudentFeeSummary | null;
  totalCoursesCount: number;
  upcomingAssessmentsCount: number;
  pendingUploadsCount: number;
  upcomingAssessments: StudentUpcomingAssessmentRow[];
  marksheetSummary: {
    published: boolean;
    gradedCount: number;
    averageScore: number | null;
    overallClassification: ResultClassification | null;
  };
}

export async function getAdminDashboardData(
  asOfDate: Date = new Date(),
  prismaClient?: PrismaClient
): Promise<AdminDashboardData> {
  const prisma = prismaClient ?? db;

  const [
    totalStudents,
    enrolledStudents,
    activeProgrammes,
    overdueStudents,
    assignedFees,
    unassignedStudents,
    programmeFees,
    awaitingFeesCount,
  ] = await Promise.all([
    prisma.student.count(),
    prisma.student.count({ where: { status: 'ENROLLED' } }),
    prisma.programme.count({ where: { isActive: true } }),
    listOverdueStudents(asOfDate, prisma),
    prisma.studentFee.findMany({
      include: {
        student: {
          include: { programme: { select: { code: true } } },
        },
        payments: { select: { amountCents: true } },
      },
      orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
    }),
    prisma.student.findMany({
      where: { studentFee: null },
      include: { programme: { select: { code: true } } },
      orderBy: [{ createdAt: 'desc' }],
      take: 5,
    }),
    prisma.programmeFee.findMany({
      select: { programmeId: true, academicYear: true },
    }),
    prisma.student.count({ where: { studentFee: null } }),
  ]);

  const configuredFeeKeys = new Set(
    programmeFees.map((pf) => `${pf.programmeId}:${pf.academicYear}`)
  );

  let totalOutstandingCents = 0;
  let feesRemainingCount = 0;
  const feesRemainingLast5: AdminRemainingFeeRow[] = [];

  for (const fee of assignedFees) {
    const summary = computeFeeSummary(
      fee.assignedAmountCents,
      fee.payments.map((p) => p.amountCents),
      fee.dueDate,
      asOfDate
    );
    if (summary.outstandingCents <= 0) {
      continue;
    }

    totalOutstandingCents += summary.outstandingCents;
    feesRemainingCount += 1;

    if (feesRemainingLast5.length < 5) {
      feesRemainingLast5.push({
        studentRecordId: fee.student.id,
        studentId: fee.student.studentId,
        fullName: fee.student.fullName,
        programmeCode: fee.student.programme.code,
        assignedAmountCents: summary.assignedAmountCents,
        paidCents: summary.paidCents,
        outstandingCents: summary.outstandingCents,
        dueDate: fee.dueDate,
        status: summary.status,
      });
    }
  }

  const overdueBalanceCents = overdueStudents.reduce(
    (sum, item) => sum + item.outstandingCents,
    0
  );

  const awaitingFeesStudents: AdminAwaitingFeeStudentRow[] = unassignedStudents.map((s) => ({
    studentRecordId: s.id,
    studentId: s.studentId,
    fullName: s.fullName,
    programmeCode: s.programme.code,
    academicYear: s.academicYear,
    hasProgrammeFeeConfigured: configuredFeeKeys.has(`${s.programmeId}:${s.academicYear}`),
  }));

  return {
    totalStudents,
    enrolledStudents,
    activeProgrammes,
    overdueBalanceCents,
    overdueCount: overdueStudents.length,
    overdueStudents,
    totalOutstandingCents,
    feesRemainingCount,
    feesRemainingLast5,
    awaitingFeesCount,
    awaitingFeesStudents,
  };
}

export async function getStaffDashboardData(
  asOfDate: Date = new Date(),
  prismaClient?: PrismaClient
): Promise<StaffDashboardData> {
  const prisma = prismaClient ?? db;

  const [assessments, submissions, grades, students] = await Promise.all([
    prisma.assessment.findMany({
      include: {
        programme: { select: { code: true } },
        targetStudent: { select: { studentId: true } },
        _count: { select: { submissions: true, grades: true } },
      },
      orderBy: [{ deadline: 'asc' }],
    }),
    prisma.assessmentSubmission.findMany({
      select: { assessmentId: true, studentId: true },
    }),
    prisma.assessmentGrade.findMany({
      select: { assessmentId: true, studentId: true },
    }),
    prisma.student.findMany({
      include: {
        programme: { select: { code: true } },
        resultRelease: { select: { isPublished: true } },
        _count: { select: { grades: true } },
      },
      orderBy: [{ studentId: 'asc' }],
    }),
  ]);

  const gradedPairs = new Set(grades.map((g) => `${g.assessmentId}:${g.studentId}`));
  let pendingGradingCount = 0;
  for (const sub of submissions) {
    if (!gradedPairs.has(`${sub.assessmentId}:${sub.studentId}`)) {
      pendingGradingCount += 1;
    }
  }

  const openAssessments = assessments.filter((a) => a.isOpen);
  const upcomingOpen = openAssessments.filter(
    (a) => a.deadline.getTime() >= asOfDate.getTime()
  );

  const upcomingAssessments: StaffUpcomingAssessmentRow[] = upcomingOpen.slice(0, 5).map((a) => ({
    id: a.id,
    title: a.title,
    moduleCode: a.moduleCode,
    moduleName: a.moduleName,
    programmeCode: a.programme.code,
    academicYear: a.academicYear,
    targetStudentLabel: a.targetStudent?.studentId ?? null,
    deadline: a.deadline,
    submissionsCount: a._count.submissions,
    gradedCount: a._count.grades,
  }));

  const unpublished = students.filter((s) => !s.resultRelease?.isPublished);
  const publishedMarksheetsCount = students.length - unpublished.length;

  const unpublishedStudents: StaffUnpublishedStudentRow[] = unpublished.slice(0, 5).map((s) => ({
    id: s.id,
    studentId: s.studentId,
    fullName: s.fullName,
    programmeCode: s.programme.code,
    gradedCount: s._count.grades,
  }));

  return {
    assessmentsRemainingCount: upcomingOpen.length,
    totalOpenAssessmentsCount: openAssessments.length,
    pendingGradingCount,
    unpublishedMarksheetsCount: unpublished.length,
    publishedMarksheetsCount,
    totalStudentsCount: students.length,
    upcomingAssessments,
    unpublishedStudents,
  };
}

export async function getStudentDashboardData(
  studentUserId: string,
  asOfDate: Date = new Date(),
  prismaClient?: PrismaClient
): Promise<StudentDashboardData> {
  const prisma = prismaClient ?? db;
  const student = await getStudentByUserId(studentUserId, prisma);
  if (!student) {
    throw new AppError('FORBIDDEN', 'A linked student enrolment profile is required.');
  }

  const [dueFees, assessments, mySubmissions, marksheet] = await Promise.all([
    getStudentFeeByStudentId(student.id, asOfDate, prisma),
    prisma.assessment.findMany({
      where: {
        programmeId: student.programmeId,
        academicYear: student.academicYear,
        OR: [{ targetStudentId: null }, { targetStudentId: student.id }],
      },
      orderBy: [{ deadline: 'asc' }],
    }),
    prisma.assessmentSubmission.findMany({
      where: { studentId: student.id },
      select: { assessmentId: true, isLate: true },
    }),
    getStudentMarksheet(studentUserId, prisma),
  ]);

  const submissionMap = new Map(mySubmissions.map((s) => [s.assessmentId, s]));
  const totalCoursesCount = new Set(assessments.map((a) => a.moduleCode)).size;

  const upcomingOpen = assessments.filter(
    (a) => a.isOpen && a.deadline.getTime() >= asOfDate.getTime()
  );

  let pendingUploadsCount = 0;
  for (const a of upcomingOpen) {
    if (!submissionMap.has(a.id)) {
      pendingUploadsCount += 1;
    }
  }

  const upcomingAssessments: StudentUpcomingAssessmentRow[] = upcomingOpen.slice(0, 5).map((a) => {
    const sub = submissionMap.get(a.id);
    return {
      id: a.id,
      title: a.title,
      moduleCode: a.moduleCode,
      moduleName: a.moduleName,
      deadline: a.deadline,
      submitted: sub !== undefined,
      isLate: sub?.isLate ?? false,
    };
  });

  return {
    student,
    dueFees,
    totalCoursesCount,
    upcomingAssessmentsCount: upcomingOpen.length,
    pendingUploadsCount,
    upcomingAssessments,
    marksheetSummary: {
      published: marksheet.published,
      gradedCount: marksheet.entries.length,
      averageScore: marksheet.averageScore,
      overallClassification: marksheet.overallClassification,
    },
  };
}
