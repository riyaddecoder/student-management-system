import { Prisma, type PrismaClient } from '@prisma/client';
import { db } from '@/lib/db';
import { AppError } from '@/lib/errors';
import type {
  FeesLookupContract,
  OverdueStudentSummary,
  PaymentTransactionLedgerRow,
  ProgrammeFeeSummary,
  StudentFeeSummary,
} from './contracts';
import { computeFeeSummary, formatCurrencyCents, toUtcDateKey } from './domain';
import type {
  FeeFilterInput,
  PaymentTransactionFilterInput,
  ProgrammeFeeFilterInput,
  RecordPaymentInput,
  UpsertProgrammeFeeInput,
} from './schemas';

const STUDENT_FEE_INCLUDE = {
  student: {
    include: {
      programme: {
        select: { id: true, code: true, name: true },
      },
    },
  },
  payments: {
    orderBy: [{ paymentDate: 'desc' }, { createdAt: 'desc' }],
  },
} satisfies Prisma.StudentFeeInclude;

type StudentFeeRow = Prisma.StudentFeeGetPayload<{ include: typeof STUDENT_FEE_INCLUDE }>;

function isUniqueViolation(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';
}

function mapStudentFeeSummary(row: StudentFeeRow, asOfDate: Date = new Date()): StudentFeeSummary {
  const summary = computeFeeSummary(
    row.assignedAmountCents,
    row.payments.map((p) => p.amountCents),
    row.dueDate,
    asOfDate
  );

  return {
    studentFeeId: row.id,
    studentRecordId: row.student.id,
    studentId: row.student.studentId,
    fullName: row.student.fullName,
    email: row.student.email,
    programmeId: row.student.programme.id,
    programmeCode: row.student.programme.code,
    programmeName: row.student.programme.name,
    academicYear: row.student.academicYear,
    enrolmentStatus: row.student.status,
    assignedAmountCents: summary.assignedAmountCents,
    paidCents: summary.paidCents,
    outstandingCents: summary.outstandingCents,
    dueDate: row.dueDate,
    daysOverdue: summary.daysOverdue,
    status: summary.status,
    payments: row.payments.map((p) => ({
      id: p.id,
      amountCents: p.amountCents,
      paymentDate: p.paymentDate,
      referenceNumber: p.referenceNumber,
      notes: p.notes,
      createdAt: p.createdAt,
    })),
  };
}

export interface SearchProgrammeFeesResult {
  items: ProgrammeFeeSummary[];
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
  totalConfiguredCount: number;
  distinctYears: number[];
}

export async function searchProgrammeFees(
  filters: ProgrammeFeeFilterInput,
  prismaClient?: PrismaClient
): Promise<SearchProgrammeFeesResult> {
  const prisma = prismaClient ?? db;
  const where: Prisma.ProgrammeFeeWhereInput = {};
  if (filters.programmeId) {
    where.programmeId = filters.programmeId;
  }
  if (filters.academicYear !== '') {
    where.academicYear = filters.academicYear;
  }

  const [rows, totalItems, totalConfiguredCount, yearRows] = await Promise.all([
    prisma.programmeFee.findMany({
      where,
      include: {
        programme: { select: { id: true, code: true, name: true } },
      },
      orderBy: [{ academicYear: 'desc' }, { programme: { code: 'asc' } }],
      skip: (filters.page - 1) * filters.pageSize,
      take: filters.pageSize,
    }),
    prisma.programmeFee.count({ where }),
    prisma.programmeFee.count(),
    prisma.programmeFee.findMany({
      select: { academicYear: true },
      distinct: ['academicYear'],
      orderBy: { academicYear: 'desc' },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalItems / filters.pageSize));

  return {
    items: rows.map((row) => ({
      id: row.id,
      programmeId: row.programme.id,
      programmeCode: row.programme.code,
      programmeName: row.programme.name,
      academicYear: row.academicYear,
      amountCents: row.amountCents,
      dueDate: row.dueDate,
    })),
    pagination: {
      page: filters.page,
      pageSize: filters.pageSize,
      totalItems,
      totalPages,
    },
    totalConfiguredCount,
    distinctYears: yearRows.map((y) => y.academicYear),
  };
}

export async function listProgrammeFees(
  prismaClient?: PrismaClient
): Promise<ProgrammeFeeSummary[]> {
  const prisma = prismaClient ?? db;
  const rows = await prisma.programmeFee.findMany({
    include: {
      programme: { select: { id: true, code: true, name: true } },
    },
    orderBy: [{ academicYear: 'desc' }, { programme: { code: 'asc' } }],
  });

  return rows.map((row) => ({
    id: row.id,
    programmeId: row.programme.id,
    programmeCode: row.programme.code,
    programmeName: row.programme.name,
    academicYear: row.academicYear,
    amountCents: row.amountCents,
    dueDate: row.dueDate,
  }));
}

export async function upsertProgrammeFee(
  actorId: string,
  input: UpsertProgrammeFeeInput,
  prismaClient?: PrismaClient
): Promise<ProgrammeFeeSummary> {
  const prisma = prismaClient ?? db;

  const programme = await prisma.programme.findFirst({
    where: { id: input.programmeId, isActive: true },
    select: { id: true, code: true, name: true },
  });
  if (!programme) {
    throw new AppError('NOT_FOUND', 'Selected programme was not found.');
  }

  const dueDate = new Date(`${input.dueDate}T00:00:00.000Z`);

  const saved = await prisma.$transaction(async (tx) => {
    const fee = await tx.programmeFee.upsert({
      where: {
        programmeId_academicYear: {
          programmeId: input.programmeId,
          academicYear: input.academicYear,
        },
      },
      update: {
        amountCents: input.amountCents,
        dueDate,
      },
      create: {
        programmeId: input.programmeId,
        academicYear: input.academicYear,
        amountCents: input.amountCents,
        dueDate,
      },
      include: {
        programme: { select: { id: true, code: true, name: true } },
      },
    });

    const existingStudentFees = await tx.studentFee.findMany({
      where: {
        OR: [
          { programmeFeeId: fee.id },
          {
            student: {
              programmeId: input.programmeId,
              academicYear: input.academicYear,
            },
          },
        ],
      },
      select: {
        id: true,
        payments: {
          select: { amountCents: true },
        },
      },
    });

    for (const existingFee of existingStudentFees) {
      const paidCents = existingFee.payments.reduce(
        (sum, payment) => sum + payment.amountCents,
        0
      );
      if (paidCents > input.amountCents) {
        throw new AppError(
          'CONFLICT',
          `Cannot lower fee below already-paid total (${formatCurrencyCents(paidCents)}).`
        );
      }
    }

    if (existingStudentFees.length > 0) {
      await tx.studentFee.updateMany({
        where: { id: { in: existingStudentFees.map((item) => item.id) } },
        data: {
          programmeFeeId: fee.id,
          assignedAmountCents: fee.amountCents,
          dueDate: fee.dueDate,
        },
      });
    }

    const unassignedCohortStudents = await tx.student.findMany({
      where: {
        programmeId: input.programmeId,
        academicYear: input.academicYear,
        studentFee: null,
      },
      select: { id: true },
    });

    if (unassignedCohortStudents.length > 0) {
      await tx.studentFee.createMany({
        data: unassignedCohortStudents.map((student) => ({
          studentId: student.id,
          programmeFeeId: fee.id,
          assignedAmountCents: fee.amountCents,
          dueDate: fee.dueDate,
        })),
        skipDuplicates: true,
      });
    }

    await tx.auditLog.create({
      data: {
        actorId,
        action: 'PROGRAMME_FEE_UPSERTED',
        targetType: 'ProgrammeFee',
        targetId: fee.id,
        metadata: {
          programmeCode: programme.code,
          academicYear: input.academicYear,
          amountCents: input.amountCents,
          dueDate: input.dueDate,
          autoAssignedCount: unassignedCohortStudents.length,
          autoUpdatedCount: existingStudentFees.length,
        },
      },
    });

    return fee;
  });

  return {
    id: saved.id,
    programmeId: saved.programme.id,
    programmeCode: saved.programme.code,
    programmeName: saved.programme.name,
    academicYear: saved.academicYear,
    amountCents: saved.amountCents,
    dueDate: saved.dueDate,
  };
}

export async function assignStudentFeeFromProgramme(
  actorId: string,
  studentRecordId: string,
  prismaClient?: PrismaClient,
  asOfDate: Date = new Date()
): Promise<StudentFeeSummary> {
  const prisma = prismaClient ?? db;

  const student = await prisma.student.findUnique({
    where: { id: studentRecordId },
    include: {
      programme: { select: { id: true, code: true, name: true } },
      studentFee: {
        include: {
          payments: { select: { amountCents: true } },
        },
      },
    },
  });

  if (!student) {
    throw new AppError('NOT_FOUND', 'Student record was not found.');
  }

  const programmeFee = await prisma.programmeFee.findUnique({
    where: {
      programmeId_academicYear: {
        programmeId: student.programmeId,
        academicYear: student.academicYear,
      },
    },
  });

  if (!programmeFee) {
    throw new AppError(
      'NOT_FOUND',
      `No programme fee configured for ${student.programme.code} (${student.academicYear}).`
    );
  }

  const paidCents = student.studentFee
    ? student.studentFee.payments.reduce((sum, p) => sum + p.amountCents, 0)
    : 0;

  if (paidCents > programmeFee.amountCents) {
    throw new AppError(
      'CONFLICT',
      `Cannot assign programme fee (${formatCurrencyCents(programmeFee.amountCents)}) below already paid amount (${formatCurrencyCents(paidCents)}).`
    );
  }

  const feeId = await prisma.$transaction(async (tx) => {
    const upserted = await tx.studentFee.upsert({
      where: { studentId: student.id },
      update: {
        programmeFeeId: programmeFee.id,
        assignedAmountCents: programmeFee.amountCents,
        dueDate: programmeFee.dueDate,
      },
      create: {
        studentId: student.id,
        programmeFeeId: programmeFee.id,
        assignedAmountCents: programmeFee.amountCents,
        dueDate: programmeFee.dueDate,
      },
      select: { id: true },
    });

    await tx.auditLog.create({
      data: {
        actorId,
        action: 'STUDENT_FEE_ASSIGNED',
        targetType: 'StudentFee',
        targetId: upserted.id,
        metadata: {
          studentId: student.studentId,
          programmeCode: student.programme.code,
          academicYear: student.academicYear,
          assignedAmountCents: programmeFee.amountCents,
        },
      },
    });

    return upserted.id;
  });

  const fullRow = await prisma.studentFee.findUniqueOrThrow({
    where: { id: feeId },
    include: STUDENT_FEE_INCLUDE,
  });

  return mapStudentFeeSummary(fullRow, asOfDate);
}

export async function syncMissingProgrammeFees(
  actorId: string,
  prismaClient?: PrismaClient
): Promise<{ assignedCount: number; skippedCount: number }> {
  const prisma = prismaClient ?? db;

  const [unassignedStudents, programmeFees] = await Promise.all([
    prisma.student.findMany({
      where: { studentFee: null },
      select: { id: true, programmeId: true, academicYear: true },
    }),
    prisma.programmeFee.findMany(),
  ]);

  const feeByKey = new Map(
    programmeFees.map((pf) => [`${pf.programmeId}:${pf.academicYear}`, pf])
  );

  const toCreate: Array<{
    studentId: string;
    programmeFeeId: string;
    assignedAmountCents: number;
    dueDate: Date;
  }> = [];

  let skippedCount = 0;
  for (const student of unassignedStudents) {
    const match = feeByKey.get(`${student.programmeId}:${student.academicYear}`);
    if (!match) {
      skippedCount += 1;
      continue;
    }
    toCreate.push({
      studentId: student.id,
      programmeFeeId: match.id,
      assignedAmountCents: match.amountCents,
      dueDate: match.dueDate,
    });
  }

  if (toCreate.length > 0) {
    await prisma.$transaction(async (tx) => {
      await tx.studentFee.createMany({
        data: toCreate,
        skipDuplicates: true,
      });

      await tx.auditLog.create({
        data: {
          actorId,
          action: 'PROGRAMME_FEES_SYNCED',
          targetType: 'StudentFee',
          metadata: { assignedCount: toCreate.length, skippedCount },
        },
      });
    });
  }

  return { assignedCount: toCreate.length, skippedCount };
}

export async function recordPaymentTransaction(
  actorId: string,
  input: RecordPaymentInput,
  prismaClient?: PrismaClient,
  asOfDate: Date = new Date()
): Promise<StudentFeeSummary> {
  const prisma = prismaClient ?? db;
  const paymentDate = new Date(`${input.paymentDate}T00:00:00.000Z`);

  try {
    await prisma.$transaction(async (tx) => {
      const fee = await tx.studentFee.findUnique({
        where: { id: input.studentFeeId },
        include: {
          payments: { select: { amountCents: true } },
          student: { select: { studentId: true } },
        },
      });

      if (!fee) {
        throw new AppError('NOT_FOUND', 'Student fee record was not found.');
      }

      const paidCents = fee.payments.reduce((sum, p) => sum + p.amountCents, 0);
      const outstandingCents = Math.max(0, fee.assignedAmountCents - paidCents);

      if (input.amountCents > outstandingCents) {
        throw new AppError(
          'VALIDATION_ERROR',
          `Payment exceeds remaining balance of ${formatCurrencyCents(outstandingCents)}.`
        );
      }

      const payment = await tx.paymentTransaction.create({
        data: {
          studentFeeId: fee.id,
          amountCents: input.amountCents,
          paymentDate,
          referenceNumber: input.referenceNumber,
          notes: input.notes,
          recordedById: actorId,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId,
          action: 'PAYMENT_RECORDED',
          targetType: 'PaymentTransaction',
          targetId: payment.id,
          metadata: {
            studentId: fee.student.studentId,
            studentFeeId: fee.id,
            amountCents: input.amountCents,
            referenceNumber: input.referenceNumber,
          },
        },
      });
    });
  } catch (err) {
    if (isUniqueViolation(err)) {
      throw new AppError('CONFLICT', 'A payment with this reference number already exists.');
    }
    throw err;
  }

  const updated = await prisma.studentFee.findUniqueOrThrow({
    where: { id: input.studentFeeId },
    include: STUDENT_FEE_INCLUDE,
  });

  return mapStudentFeeSummary(updated, asOfDate);
}

export async function getStudentFeeByStudentId(
  studentRecordId: string,
  asOfDate: Date = new Date(),
  prismaClient?: PrismaClient
): Promise<StudentFeeSummary | null> {
  const prisma = prismaClient ?? db;
  const row = await prisma.studentFee.findUnique({
    where: { studentId: studentRecordId },
    include: STUDENT_FEE_INCLUDE,
  });

  return row ? mapStudentFeeSummary(row, asOfDate) : null;
}

export async function listOverdueStudents(
  asOfDate: Date = new Date(),
  prismaClient?: PrismaClient
): Promise<OverdueStudentSummary[]> {
  const prisma = prismaClient ?? db;
  const todayUtcStart = new Date(`${toUtcDateKey(asOfDate)}T00:00:00.000Z`);

  const rows = await prisma.studentFee.findMany({
    where: {
      dueDate: { lt: todayUtcStart },
    },
    include: {
      student: {
        include: {
          programme: { select: { id: true, code: true, name: true } },
        },
      },
      payments: { select: { amountCents: true } },
    },
  });

  const overdue: OverdueStudentSummary[] = [];
  for (const row of rows) {
    const summary = computeFeeSummary(
      row.assignedAmountCents,
      row.payments.map((p) => p.amountCents),
      row.dueDate,
      asOfDate
    );
    if (summary.status !== 'OVERDUE') {
      continue;
    }

    overdue.push({
      studentFeeId: row.id,
      studentRecordId: row.student.id,
      studentId: row.student.studentId,
      fullName: row.student.fullName,
      programmeCode: row.student.programme.code,
      programmeName: row.student.programme.name,
      academicYear: row.student.academicYear,
      enrolmentStatus: row.student.status,
      assignedAmountCents: summary.assignedAmountCents,
      paidCents: summary.paidCents,
      outstandingCents: summary.outstandingCents,
      dueDate: row.dueDate,
      daysOverdue: summary.daysOverdue,
    });
  }

  overdue.sort(
    (a, b) => b.daysOverdue - a.daysOverdue || b.outstandingCents - a.outstandingCents
  );
  return overdue;
}

export interface StudentLedgerRow {
  studentRecordId: string;
  studentId: string;
  fullName: string;
  email: string;
  programmeId: string;
  programmeCode: string;
  programmeName: string;
  academicYear: number;
  enrolmentStatus: StudentFeeSummary['enrolmentStatus'];
  configuredProgrammeFee: {
    id: string;
    amountCents: number;
    dueDate: Date;
  } | null;
  studentFee: StudentFeeSummary | null;
}

export interface FeeLedgerStats {
  totalStudents: number;
  assignedCount: number;
  unassignedCount: number;
  overdueCount: number;
  totalOutstandingCents: number;
}

export interface SearchStudentLedgersResult {
  items: StudentLedgerRow[];
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
  stats: FeeLedgerStats;
}

export async function searchStudentLedgers(
  filters: FeeFilterInput,
  asOfDate: Date = new Date(),
  prismaClient?: PrismaClient
): Promise<SearchStudentLedgersResult> {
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

  const [students, allStudentsForStats, programmeFees] = await Promise.all([
    prisma.student.findMany({
      where,
      include: {
        programme: { select: { id: true, code: true, name: true } },
        studentFee: {
          include: {
            payments: {
              orderBy: [{ paymentDate: 'desc' }, { createdAt: 'desc' }],
            },
          },
        },
      },
      orderBy: [{ academicYear: 'desc' }, { studentId: 'desc' }],
    }),
    prisma.student.findMany({
      select: {
        id: true,
        studentFee: {
          select: {
            assignedAmountCents: true,
            dueDate: true,
            payments: { select: { amountCents: true } },
          },
        },
      },
    }),
    prisma.programmeFee.findMany(),
  ]);

  const programmeFeeMap = new Map(
    programmeFees.map((pf) => [`${pf.programmeId}:${pf.academicYear}`, pf])
  );

  let assignedCount = 0;
  let unassignedCount = 0;
  let overdueCount = 0;
  let totalOutstandingCents = 0;

  for (const s of allStudentsForStats) {
    if (!s.studentFee) {
      unassignedCount += 1;
      continue;
    }
    assignedCount += 1;
    const summary = computeFeeSummary(
      s.studentFee.assignedAmountCents,
      s.studentFee.payments.map((p) => p.amountCents),
      s.studentFee.dueDate,
      asOfDate
    );
    totalOutstandingCents += summary.outstandingCents;
    if (summary.status === 'OVERDUE') {
      overdueCount += 1;
    }
  }

  const mapped: StudentLedgerRow[] = students.map((student) => {
    const pf = programmeFeeMap.get(`${student.programmeId}:${student.academicYear}`) ?? null;
    const studentFee = student.studentFee
      ? mapStudentFeeSummary(
          {
            ...student.studentFee,
            student: {
              ...student,
              programme: student.programme,
            },
          },
          asOfDate
        )
      : null;

    return {
      studentRecordId: student.id,
      studentId: student.studentId,
      fullName: student.fullName,
      email: student.email,
      programmeId: student.programme.id,
      programmeCode: student.programme.code,
      programmeName: student.programme.name,
      academicYear: student.academicYear,
      enrolmentStatus: student.status,
      configuredProgrammeFee: pf
        ? { id: pf.id, amountCents: pf.amountCents, dueDate: pf.dueDate }
        : null,
      studentFee,
    };
  });

  const filteredByStatus = filters.status
    ? mapped.filter((row) => {
        if (filters.status === 'UNASSIGNED') {
          return row.studentFee === null;
        }
        return row.studentFee?.status === filters.status;
      })
    : mapped;

  const totalItems = filteredByStatus.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / filters.pageSize));
  const start = (filters.page - 1) * filters.pageSize;
  const items = filteredByStatus.slice(start, start + filters.pageSize);

  return {
    items,
    pagination: {
      page: filters.page,
      pageSize: filters.pageSize,
      totalItems,
      totalPages,
    },
    stats: {
      totalStudents: allStudentsForStats.length,
      assignedCount,
      unassignedCount,
      overdueCount,
      totalOutstandingCents,
    },
  };
}

export interface ListPaymentTransactionsResult {
  items: PaymentTransactionLedgerRow[];
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
  totalCollectedCents: number;
}

export async function listPaymentTransactions(
  filters: PaymentTransactionFilterInput,
  prismaClient?: PrismaClient
): Promise<ListPaymentTransactionsResult> {
  const prisma = prismaClient ?? db;

  const studentWhere: Prisma.StudentWhereInput = {};
  if (filters.programmeId) {
    studentWhere.programmeId = filters.programmeId;
  }

  const where: Prisma.PaymentTransactionWhereInput = {};
  if (filters.programmeId) {
    where.studentFee = { student: studentWhere };
  }
  if (filters.query) {
    where.OR = [
      { referenceNumber: { contains: filters.query, mode: 'insensitive' } },
      { notes: { contains: filters.query, mode: 'insensitive' } },
      {
        studentFee: {
          student: {
            OR: [
              { fullName: { contains: filters.query, mode: 'insensitive' } },
              { studentId: { contains: filters.query, mode: 'insensitive' } },
              { email: { contains: filters.query, mode: 'insensitive' } },
            ],
          },
        },
      },
    ];
  }

  const [rows, totalItems, aggregate] = await Promise.all([
    prisma.paymentTransaction.findMany({
      where,
      include: {
        recordedBy: { select: { name: true } },
        studentFee: {
          select: {
            id: true,
            student: {
              select: {
                id: true,
                studentId: true,
                fullName: true,
                academicYear: true,
                programme: { select: { code: true } },
              },
            },
          },
        },
      },
      orderBy: [{ paymentDate: 'desc' }, { createdAt: 'desc' }],
      skip: (filters.page - 1) * filters.pageSize,
      take: filters.pageSize,
    }),
    prisma.paymentTransaction.count({ where }),
    prisma.paymentTransaction.aggregate({
      _sum: { amountCents: true },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(totalItems / filters.pageSize));

  return {
    items: rows.map((row) => ({
      id: row.id,
      studentFeeId: row.studentFee.id,
      studentRecordId: row.studentFee.student.id,
      studentId: row.studentFee.student.studentId,
      fullName: row.studentFee.student.fullName,
      programmeCode: row.studentFee.student.programme.code,
      academicYear: row.studentFee.student.academicYear,
      amountCents: row.amountCents,
      paymentDate: row.paymentDate,
      referenceNumber: row.referenceNumber,
      notes: row.notes,
      recordedByName: row.recordedBy?.name ?? null,
      createdAt: row.createdAt,
    })),
    pagination: {
      page: filters.page,
      pageSize: filters.pageSize,
      totalItems,
      totalPages,
    },
    totalCollectedCents: aggregate._sum.amountCents ?? 0,
  };
}

export function createFeesLookupContract(prismaClient?: PrismaClient): FeesLookupContract {
  return {
    getStudentFeeByStudentId: (studentRecordId, asOfDate) =>
      getStudentFeeByStudentId(studentRecordId, asOfDate, prismaClient),
    listOverdueStudents: (asOfDate) => listOverdueStudents(asOfDate, prismaClient),
  };
}
