import { EnrolmentStatus, PrismaClient, Role } from '@prisma/client';
import { hashPassword } from '../src/features/core-foundation/auth/password';
import { classifyScore } from '../src/features/marksheet-results/domain';

const prisma = new PrismaClient();

interface SeedAccount {
  email: string;
  name: string;
  role: Role;
  password: string;
}

interface SeedStudentDef {
  studentId: string;
  fullName: string;
  email: string;
  dateOfBirth: Date;
  programmeCode: string;
  academicYear: number;
  status: EnrolmentStatus;
  payment?: {
    amountCents: number;
    paymentDate: Date;
    referenceNumber: string;
    notes: string;
  };
  isResultPublished: boolean;
}

interface SeedAssessmentDef {
  moduleCode: string;
  moduleName: string;
  title: string;
  programmeCode: string;
  academicYear: number;
  deadline: Date;
  isOpen: boolean;
}

interface SeedGradeDef {
  studentId: string;
  moduleCode: string;
  score: number;
}

const DEMO_ACCOUNTS: SeedAccount[] = [
  {
    email: 'admin@registry.local',
    name: 'Registry Administrator',
    role: Role.ADMIN,
    password: 'Password123!',
  },
  {
    email: 'staff@registry.local',
    name: 'Academic Staff Member',
    role: Role.STAFF,
    password: 'Password123!',
  },
  {
    email: 'student@registry.local',
    name: 'Demo Student',
    role: Role.STUDENT,
    password: 'Password123!',
  },
];

const SEED_PROGRAMMES = [
  { code: 'CS-BSC', name: 'BSc Computer Science' },
  { code: 'BUS-BBA', name: 'BBA Business Administration' },
  { code: 'ENG-MSC', name: 'MSc Software Engineering' },
];

const SEED_PROGRAMME_FEES = [
  {
    code: 'CS-BSC',
    academicYear: 2025,
    amountCents: 450_000,
    dueDate: new Date('2026-10-15T00:00:00.000Z'),
  },
  {
    code: 'BUS-BBA',
    academicYear: 2025,
    amountCents: 400_000,
    dueDate: new Date('2027-02-01T00:00:00.000Z'),
  },
  {
    code: 'ENG-MSC',
    academicYear: 2025,
    amountCents: 520_000,
    dueDate: new Date('2027-02-01T00:00:00.000Z'),
  },
];

const SEED_STUDENTS: SeedStudentDef[] = [
  {
    studentId: 'SMS-2025-0001',
    fullName: 'Demo Student',
    email: 'student@registry.local',
    dateOfBirth: new Date('2003-05-14T00:00:00.000Z'),
    programmeCode: 'CS-BSC',
    academicYear: 2025,
    status: EnrolmentStatus.ENROLLED,
    payment: {
      amountCents: 150_000,
      paymentDate: new Date('2025-09-15T00:00:00.000Z'),
      referenceNumber: 'PAY-SEED-2025-001',
      notes: 'Initial seeded tuition deposit',
    },
    isResultPublished: false,
  },
  {
    studentId: 'SMS-2025-0002',
    fullName: 'Amina Rahman',
    email: 'amina.rahman@registry.local',
    dateOfBirth: new Date('2003-02-19T00:00:00.000Z'),
    programmeCode: 'CS-BSC',
    academicYear: 2025,
    status: EnrolmentStatus.ENROLLED,
    payment: {
      amountCents: 200_000,
      paymentDate: new Date('2025-10-02T00:00:00.000Z'),
      referenceNumber: 'PAY-SEED-2025-002',
      notes: 'First semester tuition instalment',
    },
    isResultPublished: true,
  },
  {
    studentId: 'SMS-2025-0003',
    fullName: 'Daniel Okafor',
    email: 'daniel.okafor@registry.local',
    dateOfBirth: new Date('2002-11-08T00:00:00.000Z'),
    programmeCode: 'BUS-BBA',
    academicYear: 2025,
    status: EnrolmentStatus.ENROLLED,
    payment: {
      amountCents: 400_000,
      paymentDate: new Date('2025-09-20T00:00:00.000Z'),
      referenceNumber: 'PAY-SEED-2025-003',
      notes: 'Full annual tuition settlement',
    },
    isResultPublished: true,
  },
  {
    studentId: 'SMS-2025-0004',
    fullName: 'Mei Lin Chen',
    email: 'mei.chen@registry.local',
    dateOfBirth: new Date('2001-07-24T00:00:00.000Z'),
    programmeCode: 'ENG-MSC',
    academicYear: 2025,
    status: EnrolmentStatus.ENROLLED,
    payment: {
      amountCents: 300_000,
      paymentDate: new Date('2025-11-05T00:00:00.000Z'),
      referenceNumber: 'PAY-SEED-2025-004',
      notes: 'Postgraduate fee instalment',
    },
    isResultPublished: true,
  },
  {
    studentId: 'SMS-2025-0005',
    fullName: 'Tomasz Kowalski',
    email: 'tomasz.kowalski@registry.local',
    dateOfBirth: new Date('2003-01-30T00:00:00.000Z'),
    programmeCode: 'CS-BSC',
    academicYear: 2025,
    status: EnrolmentStatus.DEFERRED,
    isResultPublished: false,
  },
  {
    studentId: 'SMS-2025-0006',
    fullName: 'Priya Patel',
    email: 'priya.patel@registry.local',
    dateOfBirth: new Date('2002-04-12T00:00:00.000Z'),
    programmeCode: 'BUS-BBA',
    academicYear: 2025,
    status: EnrolmentStatus.COMPLETED,
    payment: {
      amountCents: 400_000,
      paymentDate: new Date('2025-09-10T00:00:00.000Z'),
      referenceNumber: 'PAY-SEED-2025-005',
      notes: 'Full tuition clearance prior to completion',
    },
    isResultPublished: true,
  },
];

const SEED_ASSESSMENTS: SeedAssessmentDef[] = [
  {
    moduleCode: 'CS301',
    moduleName: 'Software Architecture',
    title: 'Coursework 1: Domain & System Design',
    programmeCode: 'CS-BSC',
    academicYear: 2025,
    deadline: new Date('2027-05-15T23:59:00.000Z'),
    isOpen: true,
  },
  {
    moduleCode: 'CS302',
    moduleName: 'Distributed Systems',
    title: 'Systems Reliability Critique',
    programmeCode: 'CS-BSC',
    academicYear: 2025,
    deadline: new Date('2026-11-15T23:59:00.000Z'),
    isOpen: true,
  },
  {
    moduleCode: 'BUS201',
    moduleName: 'Corporate Finance',
    title: 'Financial Strategy Brief',
    programmeCode: 'BUS-BBA',
    academicYear: 2025,
    deadline: new Date('2027-04-20T23:59:00.000Z'),
    isOpen: true,
  },
  {
    moduleCode: 'ENG401',
    moduleName: 'Cloud Engineering',
    title: 'Cloud Architecture Case Study',
    programmeCode: 'ENG-MSC',
    academicYear: 2025,
    deadline: new Date('2027-05-01T23:59:00.000Z'),
    isOpen: true,
  },
];

const SEED_GRADES: SeedGradeDef[] = [
  { studentId: 'SMS-2025-0001', moduleCode: 'CS301', score: 78 },
  { studentId: 'SMS-2025-0001', moduleCode: 'CS302', score: 64 },
  { studentId: 'SMS-2025-0002', moduleCode: 'CS301', score: 86 },
  { studentId: 'SMS-2025-0002', moduleCode: 'CS302', score: 72 },
  { studentId: 'SMS-2025-0003', moduleCode: 'BUS201', score: 65 },
  { studentId: 'SMS-2025-0004', moduleCode: 'ENG401', score: 48 },
  { studentId: 'SMS-2025-0005', moduleCode: 'CS301', score: 34 },
  { studentId: 'SMS-2025-0006', moduleCode: 'BUS201', score: 74 },
];

async function upsertBaseAccount(account: SeedAccount): Promise<string> {
  const existing = await prisma.user.findUnique({
    where: { email: account.email },
    select: { id: true },
  });

  if (existing) {
    await prisma.user.update({
      where: { id: existing.id },
      data: {
        name: account.name,
        role: account.role,
        isActive: true,
      },
    });
    return existing.id;
  }

  const created = await prisma.user.create({
    data: {
      email: account.email,
      name: account.name,
      role: account.role,
      passwordHash: hashPassword(account.password),
      isActive: true,
      mustChangePassword: false,
    },
    select: { id: true },
  });
  return created.id;
}

async function main(): Promise<void> {
  const userIdsByEmail = new Map<string, string>();
  for (const account of DEMO_ACCOUNTS) {
    const id = await upsertBaseAccount(account);
    userIdsByEmail.set(account.email, id);
  }

  const programmesByCode = new Map<string, string>();
  for (const prog of SEED_PROGRAMMES) {
    const saved = await prisma.programme.upsert({
      where: { code: prog.code },
      update: { name: prog.name, isActive: true },
      create: { code: prog.code, name: prog.name, isActive: true },
      select: { id: true, code: true },
    });
    programmesByCode.set(saved.code, saved.id);
  }

  const programmeFeeByKey = new Map<string, { id: string; amountCents: number; dueDate: Date }>();
  for (const fee of SEED_PROGRAMME_FEES) {
    const programmeId = programmesByCode.get(fee.code);
    if (!programmeId) continue;

    const savedFee = await prisma.programmeFee.upsert({
      where: {
        programmeId_academicYear: {
          programmeId,
          academicYear: fee.academicYear,
        },
      },
      update: {
        amountCents: fee.amountCents,
        dueDate: fee.dueDate,
      },
      create: {
        programmeId,
        academicYear: fee.academicYear,
        amountCents: fee.amountCents,
        dueDate: fee.dueDate,
      },
    });
    programmeFeeByKey.set(`${fee.code}:${fee.academicYear}`, savedFee);
  }

  const existingSeq = await prisma.studentSequence.findUnique({ where: { year: 2025 } });
  const targetSeqValue = Math.max(existingSeq?.lastValue ?? 0, SEED_STUDENTS.length);
  await prisma.studentSequence.upsert({
    where: { year: 2025 },
    update: { lastValue: targetSeqValue },
    create: { year: 2025, lastValue: targetSeqValue },
  });

  const adminUserId = userIdsByEmail.get('admin@registry.local') ?? null;
  const staffUserId = userIdsByEmail.get('staff@registry.local') ?? adminUserId;
  const studentRecordsByCode = new Map<string, string>();

  for (const studentDef of SEED_STUDENTS) {
    const programmeId = programmesByCode.get(studentDef.programmeCode);
    if (!programmeId) continue;

    const existingUser = await prisma.user.findUnique({
      where: { email: studentDef.email },
      select: { id: true },
    });
    const userId =
      existingUser?.id ??
      (
        await prisma.user.create({
          data: {
            email: studentDef.email,
            name: studentDef.fullName,
            role: Role.STUDENT,
            passwordHash: hashPassword('Password123!'),
            isActive: true,
            mustChangePassword: false,
          },
          select: { id: true },
        })
      ).id;

    let studentRow = await prisma.student.findFirst({
      where: {
        OR: [{ userId }, { studentId: studentDef.studentId }],
      },
      select: { id: true },
    });

    if (!studentRow) {
      studentRow = await prisma.student.create({
        data: {
          studentId: studentDef.studentId,
          userId,
          fullName: studentDef.fullName,
          email: studentDef.email,
          dateOfBirth: studentDef.dateOfBirth,
          programmeId,
          academicYear: studentDef.academicYear,
          status: studentDef.status,
        },
        select: { id: true },
      });
    }

    studentRecordsByCode.set(studentDef.studentId, studentRow.id);

    const matchingFee = programmeFeeByKey.get(
      `${studentDef.programmeCode}:${studentDef.academicYear}`
    );
    if (matchingFee) {
      const studentFee = await prisma.studentFee.upsert({
        where: { studentId: studentRow.id },
        update: {},
        create: {
          studentId: studentRow.id,
          programmeFeeId: matchingFee.id,
          assignedAmountCents: matchingFee.amountCents,
          dueDate: matchingFee.dueDate,
        },
      });

      if (studentDef.payment) {
        await prisma.paymentTransaction.upsert({
          where: { referenceNumber: studentDef.payment.referenceNumber },
          update: {},
          create: {
            studentFeeId: studentFee.id,
            amountCents: studentDef.payment.amountCents,
            paymentDate: studentDef.payment.paymentDate,
            referenceNumber: studentDef.payment.referenceNumber,
            notes: studentDef.payment.notes,
            recordedById: adminUserId,
          },
        });
      }
    }

    if (staffUserId) {
      await prisma.studentResultRelease.upsert({
        where: { studentId: studentRow.id },
        update: {},
        create: {
          studentId: studentRow.id,
          isPublished: studentDef.isResultPublished,
          publishedAt: studentDef.isResultPublished ? new Date('2025-12-01T12:00:00.000Z') : null,
          updatedById: staffUserId,
        },
      });
    }
  }

  const assessmentsByModule = new Map<string, string>();
  if (staffUserId) {
    for (const item of SEED_ASSESSMENTS) {
      const programmeId = programmesByCode.get(item.programmeCode);
      if (!programmeId) continue;

      let existing = await prisma.assessment.findFirst({
        where: {
          moduleCode: item.moduleCode,
          title: item.title,
        },
        select: { id: true },
      });

      if (!existing) {
        existing = await prisma.assessment.create({
          data: {
            moduleCode: item.moduleCode,
            moduleName: item.moduleName,
            title: item.title,
            deadline: item.deadline,
            isOpen: item.isOpen,
            programmeId,
            academicYear: item.academicYear,
            createdById: staffUserId,
          },
          select: { id: true },
        });
      }

      assessmentsByModule.set(item.moduleCode, existing.id);
    }

    for (const gradeDef of SEED_GRADES) {
      const assessmentId = assessmentsByModule.get(gradeDef.moduleCode);
      const studentRecordId = studentRecordsByCode.get(gradeDef.studentId);
      if (!assessmentId || !studentRecordId) continue;

      await prisma.assessmentGrade.upsert({
        where: {
          assessmentId_studentId: {
            assessmentId,
            studentId: studentRecordId,
          },
        },
        update: {},
        create: {
          assessmentId,
          studentId: studentRecordId,
          score: gradeDef.score,
          classification: classifyScore(gradeDef.score),
          gradedById: staffUserId,
        },
      });
    }
  }

  console.info(
    `Seeded ${DEMO_ACCOUNTS.length} base accounts, ${SEED_PROGRAMMES.length} programmes, ${SEED_STUDENTS.length} students (with fees & payments), ${SEED_ASSESSMENTS.length} assessments, and ${SEED_GRADES.length} sample grades.`
  );
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
