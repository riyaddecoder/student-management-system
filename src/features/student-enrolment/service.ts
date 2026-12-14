import { Prisma, type PrismaClient } from '@prisma/client';
import { db } from '@/lib/db';
import { AppError } from '@/lib/errors';
import type { MailProvider } from '@/features/core-foundation/contracts';
import {
  issueTemporaryPasswordForUser,
  provisionUserWithInvite,
} from '@/features/core-foundation/users/service';
import type {
  CohortStudentLookupResult,
  EnrolmentStatus,
  ProgrammeSummary,
  StudentLookupContract,
  StudentSummary,
} from './contracts';
import { allocateNextStudentId } from './id-generator';
import type {
  CohortStudentLookupInput,
  CreateStudentInput,
  StudentFilterInput,
  UpdateStudentInput,
} from './schemas';

export interface EnrolmentServiceDeps {
  prisma?: PrismaClient;
  mail?: MailProvider;
  appUrl?: string;
}

const STUDENT_INCLUDE = {
  programme: {
    select: {
      id: true,
      code: true,
      name: true,
    },
  },
} as const;

type StudentWithProgramme = Prisma.StudentGetPayload<{ include: typeof STUDENT_INCLUDE }>;

function mapStudentRow(row: StudentWithProgramme): StudentSummary {
  return {
    id: row.id,
    studentId: row.studentId,
    userId: row.userId,
    fullName: row.fullName,
    email: row.email,
    dateOfBirth: row.dateOfBirth,
    programmeId: row.programme.id,
    programmeCode: row.programme.code,
    programmeName: row.programme.name,
    academicYear: row.academicYear,
    status: row.status as EnrolmentStatus,
  };
}

function isUniqueViolation(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';
}

export async function listActiveProgrammes(
  prismaClient?: PrismaClient
): Promise<ProgrammeSummary[]> {
  const prisma = prismaClient ?? db;
  return prisma.programme.findMany({
    where: { isActive: true },
    orderBy: { name: 'asc' },
    select: { id: true, code: true, name: true },
  });
}

export async function getStudentById(
  id: string,
  prismaClient?: PrismaClient
): Promise<StudentSummary | null> {
  const prisma = prismaClient ?? db;
  const row = await prisma.student.findUnique({
    where: { id },
    include: STUDENT_INCLUDE,
  });
  return row ? mapStudentRow(row) : null;
}

export async function getStudentByUserId(
  userId: string,
  prismaClient?: PrismaClient
): Promise<StudentSummary | null> {
  const prisma = prismaClient ?? db;
  const row = await prisma.student.findUnique({
    where: { userId },
    include: STUDENT_INCLUDE,
  });
  return row ? mapStudentRow(row) : null;
}

export async function listStudentsSummary(
  prismaClient?: PrismaClient
): Promise<StudentSummary[]> {
  const prisma = prismaClient ?? db;
  const rows = await prisma.student.findMany({
    orderBy: { studentId: 'asc' },
    include: STUDENT_INCLUDE,
  });
  return rows.map(mapStudentRow);
}

export function createStudentLookupContract(prismaClient?: PrismaClient): StudentLookupContract {
  return {
    getStudentById: (id) => getStudentById(id, prismaClient),
    getStudentByUserId: (userId) => getStudentByUserId(userId, prismaClient),
    listActiveProgrammes: () => listActiveProgrammes(prismaClient),
    listStudentsSummary: () => listStudentsSummary(prismaClient),
    searchCohortStudents: (filter) =>
      searchCohortStudents(
        {
          programmeId: filter.programmeId,
          academicYear: filter.academicYear,
          query: filter.query ?? '',
          limit: Math.min(Math.max(filter.limit ?? 20, 1), 20),
        },
        prismaClient
      ),
  };
}

export async function createStudentRecord(
  actorId: string,
  input: CreateStudentInput,
  deps?: EnrolmentServiceDeps
): Promise<{
  student: StudentSummary;
  setupUrl?: string;
  tempPassword?: string;
  emailed: boolean;
}> {
  const prisma = deps?.prisma ?? db;

  const programme = await prisma.programme.findFirst({
    where: { id: input.programmeId, isActive: true },
    select: { id: true },
  });
  if (!programme) {
    throw new AppError('NOT_FOUND', 'Selected programme was not found.');
  }

  const existingStudent = await prisma.student.findUnique({
    where: { email: input.email },
    select: { id: true },
  });
  if (existingStudent) {
    throw new AppError('CONFLICT', 'A student with this email address already exists.');
  }

  const provisioned = await provisionUserWithInvite(
    {
      actorId,
      email: input.email,
      name: input.fullName,
      role: 'STUDENT',
      sendEmail: input.onboardingMode === 'invite' ? input.sendEmail : false,
    },
    deps
  );

  let setupUrl: string | undefined =
    input.onboardingMode === 'invite' ? provisioned.setupUrl : undefined;
  let tempPassword: string | undefined;
  let emailed = input.onboardingMode === 'invite' ? provisioned.emailed : false;

  try {
    if (input.onboardingMode === 'temp_password') {
      const temp = await issueTemporaryPasswordForUser(
        {
          actorId,
          targetUserId: provisioned.userId,
          sendEmail: input.sendEmail,
        },
        deps
      );
      tempPassword = temp.tempPassword;
      emailed = temp.emailed;
      setupUrl = undefined;
    }

    const created = await prisma.$transaction(async (tx) => {
      const generatedId = await allocateNextStudentId(input.academicYear, tx);
      const student = await tx.student.create({
        data: {
          studentId: generatedId,
          userId: provisioned.userId,
          fullName: input.fullName,
          email: input.email,
          dateOfBirth: new Date(`${input.dateOfBirth}T00:00:00.000Z`),
          programmeId: input.programmeId,
          academicYear: input.academicYear,
          status: input.status,
        },
        include: STUDENT_INCLUDE,
      });

      const matchingFee = await tx.programmeFee.findUnique({
        where: {
          programmeId_academicYear: {
            programmeId: input.programmeId,
            academicYear: input.academicYear,
          },
        },
      });

      if (matchingFee) {
        await tx.studentFee.create({
          data: {
            studentId: student.id,
            programmeFeeId: matchingFee.id,
            assignedAmountCents: matchingFee.amountCents,
            dueDate: matchingFee.dueDate,
          },
        });
      }

      await tx.auditLog.create({
        data: {
          actorId,
          action: 'STUDENT_ENROLLED',
          targetType: 'Student',
          targetId: student.id,
          metadata: {
            studentId: student.studentId,
            programmeId: input.programmeId,
            academicYear: input.academicYear,
            status: input.status,
          },
        },
      });

      return student;
    });

    return {
      student: mapStudentRow(created),
      setupUrl,
      tempPassword,
      emailed,
    };
  } catch (err) {
    // Roll back newly provisioned user so failed enrolment never leaves an orphaned login
    await prisma.user.delete({ where: { id: provisioned.userId } }).catch(() => {});
    if (isUniqueViolation(err)) {
      throw new AppError('CONFLICT', 'A student with this email or ID already exists.');
    }
    throw err;
  }
}

export async function updateStudentRecord(
  actorId: string,
  input: UpdateStudentInput,
  prismaClient?: PrismaClient
): Promise<StudentSummary> {
  const prisma = prismaClient ?? db;

  const [existing, programme] = await Promise.all([
    prisma.student.findUnique({
      where: { id: input.id },
      select: { id: true, userId: true },
    }),
    prisma.programme.findFirst({
      where: { id: input.programmeId, isActive: true },
      select: { id: true },
    }),
  ]);

  if (!existing) {
    throw new AppError('NOT_FOUND', 'Student record not found.');
  }
  if (!programme) {
    throw new AppError('NOT_FOUND', 'Selected programme was not found.');
  }

  try {
    const updated = await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: existing.userId },
        data: {
          email: input.email,
          name: input.fullName,
        },
      });

      const student = await tx.student.update({
        where: { id: input.id },
        data: {
          fullName: input.fullName,
          email: input.email,
          dateOfBirth: new Date(`${input.dateOfBirth}T00:00:00.000Z`),
          programmeId: input.programmeId,
          academicYear: input.academicYear,
          status: input.status,
        },
        include: STUDENT_INCLUDE,
      });

      const matchingFee = await tx.programmeFee.findUnique({
        where: {
          programmeId_academicYear: {
            programmeId: input.programmeId,
            academicYear: input.academicYear,
          },
        },
      });

      if (matchingFee) {
        const existingStudentFee = await tx.studentFee.findUnique({
          where: { studentId: student.id },
          include: {
            payments: { select: { amountCents: true } },
          },
        });

        if (!existingStudentFee) {
          await tx.studentFee.create({
            data: {
              studentId: student.id,
              programmeFeeId: matchingFee.id,
              assignedAmountCents: matchingFee.amountCents,
              dueDate: matchingFee.dueDate,
            },
          });
        } else if (existingStudentFee.programmeFeeId !== matchingFee.id) {
          const paidCents = existingStudentFee.payments.reduce(
            (sum, payment) => sum + payment.amountCents,
            0
          );
          if (paidCents > matchingFee.amountCents) {
            throw new AppError(
              'CONFLICT',
              'Cannot move student to a cohort with a fee lower than their recorded payments.'
            );
          }
          await tx.studentFee.update({
            where: { id: existingStudentFee.id },
            data: {
              programmeFeeId: matchingFee.id,
              assignedAmountCents: matchingFee.amountCents,
              dueDate: matchingFee.dueDate,
            },
          });
        }
      }

      await tx.auditLog.create({
        data: {
          actorId,
          action: 'STUDENT_UPDATED',
          targetType: 'Student',
          targetId: student.id,
          metadata: {
            studentId: student.studentId,
            programmeId: input.programmeId,
            academicYear: input.academicYear,
            status: input.status,
          },
        },
      });

      return student;
    });

    return mapStudentRow(updated);
  } catch (err) {
    if (isUniqueViolation(err)) {
      throw new AppError('CONFLICT', 'Another user or student already uses this email address.');
    }
    throw err;
  }
}

export interface SearchStudentsResult {
  items: StudentSummary[];
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
}

export async function searchStudents(
  filters: StudentFilterInput,
  prismaClient?: PrismaClient
): Promise<SearchStudentsResult> {
  const prisma = prismaClient ?? db;
  const where: Prisma.StudentWhereInput = {};

  if (filters.query) {
    where.OR = [
      { fullName: { contains: filters.query, mode: 'insensitive' } },
      { studentId: { contains: filters.query, mode: 'insensitive' } },
      { email: { contains: filters.query, mode: 'insensitive' } },
    ];
  }

  if (filters.programmeId) {
    where.programmeId = filters.programmeId;
  }

  if (filters.status) {
    where.status = filters.status;
  }

  const skip = (filters.page - 1) * filters.pageSize;

  const [totalItems, rows] = await Promise.all([
    prisma.student.count({ where }),
    prisma.student.findMany({
      where,
      include: STUDENT_INCLUDE,
      orderBy: [{ academicYear: 'desc' }, { studentId: 'desc' }],
      skip,
      take: filters.pageSize,
    }),
  ]);

  return {
    items: rows.map(mapStudentRow),
    pagination: {
      page: filters.page,
      pageSize: filters.pageSize,
      totalItems,
      totalPages: Math.max(1, Math.ceil(totalItems / filters.pageSize)),
    },
  };
}

export async function searchCohortStudents(
  filter: CohortStudentLookupInput,
  prismaClient?: PrismaClient
): Promise<CohortStudentLookupResult> {
  const prisma = prismaClient ?? db;
  const limit = Math.min(Math.max(filter.limit ?? 20, 1), 20);
  const query = filter.query.trim();

  const cohortWhere: Prisma.StudentWhereInput = {
    programmeId: filter.programmeId,
    academicYear: filter.academicYear,
    status: 'ENROLLED',
  };

  const searchWhere: Prisma.StudentWhereInput = query
    ? {
        ...cohortWhere,
        OR: [
          { fullName: { contains: query, mode: 'insensitive' } },
          { studentId: { contains: query, mode: 'insensitive' } },
          { email: { contains: query, mode: 'insensitive' } },
        ],
      }
    : cohortWhere;

  const [totalCount, rows] = await Promise.all([
    prisma.student.count({ where: cohortWhere }),
    prisma.student.findMany({
      where: searchWhere,
      select: {
        id: true,
        studentId: true,
        fullName: true,
        programmeId: true,
        academicYear: true,
      },
      orderBy: [{ fullName: 'asc' }, { studentId: 'asc' }],
      take: limit,
    }),
  ]);

  return {
    totalCount,
    students: rows,
  };
}
