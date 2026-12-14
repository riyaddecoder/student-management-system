import { EnrolmentStatus, PrismaClient, Role } from '@prisma/client';
import { hashPassword } from '../src/features/core-foundation/auth/password';

const prisma = new PrismaClient();

interface SeedAccount {
  email: string;
  name: string;
  role: Role;
  password: string;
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

const SEED_ASSESSMENTS = [
  {
    moduleCode: 'CS301',
    moduleName: 'Software Architecture',
    title: 'Coursework 1: Domain & System Design',
    deadline: new Date('2027-05-15T23:59:00.000Z'),
    isOpen: true,
  },
  {
    moduleCode: 'CS302',
    moduleName: 'Distributed Systems',
    title: 'Systems Reliability Critique',
    deadline: new Date('2026-11-15T23:59:00.000Z'),
    isOpen: true,
  },
];

async function main(): Promise<void> {
  const userIdsByEmail = new Map<string, string>();

  for (const account of DEMO_ACCOUNTS) {
    const existing = await prisma.user.findUnique({
      where: { email: account.email },
      select: { id: true },
    });

    if (existing) {
      await prisma.user.update({
        where: { email: account.email },
        data: {
          name: account.name,
          role: account.role,
          isActive: true,
        },
      });
      userIdsByEmail.set(account.email, existing.id);
    } else {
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
      userIdsByEmail.set(account.email, created.id);
    }
  }

  for (const prog of SEED_PROGRAMMES) {
    await prisma.programme.upsert({
      where: { code: prog.code },
      update: { name: prog.name, isActive: true },
      create: { code: prog.code, name: prog.name, isActive: true },
    });
  }

  const adminUserId = userIdsByEmail.get('admin@registry.local');
  const demoStudentUserId = userIdsByEmail.get('student@registry.local');
  const csProgramme = await prisma.programme.findUnique({
    where: { code: 'CS-BSC' },
    select: { id: true },
  });

  if (demoStudentUserId && csProgramme) {
    const existingStudent = await prisma.student.findUnique({
      where: { userId: demoStudentUserId },
      select: { id: true },
    });

    if (!existingStudent) {
      await prisma.$transaction(async (tx) => {
        const seq = await tx.studentSequence.findUnique({ where: { year: 2025 } });
        if (!seq) {
          await tx.studentSequence.create({ data: { year: 2025, lastValue: 1 } });
        } else if (seq.lastValue < 1) {
          await tx.studentSequence.update({ where: { year: 2025 }, data: { lastValue: 1 } });
        }

        await tx.student.create({
          data: {
            studentId: 'SMS-2025-0001',
            userId: demoStudentUserId,
            fullName: 'Demo Student',
            email: 'student@registry.local',
            dateOfBirth: new Date('2003-05-14T00:00:00.000Z'),
            programmeId: csProgramme.id,
            academicYear: 2025,
            status: EnrolmentStatus.ENROLLED,
          },
        });
      });
    }
  }

  for (const fee of SEED_PROGRAMME_FEES) {
    const prog = await prisma.programme.findUnique({
      where: { code: fee.code },
      select: { id: true },
    });
    if (!prog) continue;

    await prisma.programmeFee.upsert({
      where: {
        programmeId_academicYear: {
          programmeId: prog.id,
          academicYear: fee.academicYear,
        },
      },
      update: {
        amountCents: fee.amountCents,
        dueDate: fee.dueDate,
      },
      create: {
        programmeId: prog.id,
        academicYear: fee.academicYear,
        amountCents: fee.amountCents,
        dueDate: fee.dueDate,
      },
    });
  }

  const demoStudentRecord = await prisma.student.findUnique({
    where: { studentId: 'SMS-2025-0001' },
    select: { id: true, programmeId: true, academicYear: true },
  });

  if (demoStudentRecord) {
    const demoProgrammeFee = await prisma.programmeFee.findUnique({
      where: {
        programmeId_academicYear: {
          programmeId: demoStudentRecord.programmeId,
          academicYear: demoStudentRecord.academicYear,
        },
      },
    });

    if (demoProgrammeFee) {
      const studentFee = await prisma.studentFee.upsert({
        where: { studentId: demoStudentRecord.id },
        update: {},
        create: {
          studentId: demoStudentRecord.id,
          programmeFeeId: demoProgrammeFee.id,
          assignedAmountCents: demoProgrammeFee.amountCents,
          dueDate: demoProgrammeFee.dueDate,
        },
      });

      await prisma.paymentTransaction.upsert({
        where: { referenceNumber: 'PAY-SEED-2025-001' },
        update: {},
        create: {
          studentFeeId: studentFee.id,
          amountCents: 150_000,
          paymentDate: new Date('2025-09-15T00:00:00.000Z'),
          referenceNumber: 'PAY-SEED-2025-001',
          notes: 'Initial seeded tuition deposit',
          recordedById: adminUserId ?? null,
        },
      });
    }
  }

  const staffUserId = userIdsByEmail.get('staff@registry.local');
  if (staffUserId && csProgramme) {
    for (const item of SEED_ASSESSMENTS) {
      const existing = await prisma.assessment.findFirst({
        where: {
          moduleCode: item.moduleCode,
          title: item.title,
        },
        select: { id: true },
      });

      if (!existing) {
        await prisma.assessment.create({
          data: {
            moduleCode: item.moduleCode,
            moduleName: item.moduleName,
            title: item.title,
            deadline: item.deadline,
            isOpen: item.isOpen,
            programmeId: csProgramme.id,
            academicYear: 2025,
            createdById: staffUserId,
          },
        });
      }
    }
  }

  console.info(
    'Seeded Registry base accounts, programmes, SMS-2025-0001, starter fees, and starter assessments:',
    DEMO_ACCOUNTS.map((a) => `${a.role}:${a.email}`).join(', ')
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
