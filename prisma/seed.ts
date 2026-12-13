import { PrismaClient, Role } from '@prisma/client';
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

async function main(): Promise<void> {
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
    } else {
      await prisma.user.create({
        data: {
          email: account.email,
          name: account.name,
          role: account.role,
          passwordHash: hashPassword(account.password),
          isActive: true,
          mustChangePassword: false,
        },
      });
    }
  }

  console.info('Seeded base Registry accounts:', DEMO_ACCOUNTS.map((a) => `${a.role}:${a.email}`).join(', '));
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
