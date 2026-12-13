import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient, Role } from '@prisma/client';
import { generateOpaqueToken, hashToken } from '@/features/core-foundation/auth/crypto-tokens';
import { hashPassword } from '@/features/core-foundation/auth/password';
import {
  assertAuthorizedUser,
  resolveUserFromSessionToken,
} from '@/features/core-foundation/auth/dal-core';
import { AppError } from '@/lib/errors';

const prisma = new PrismaClient();
const TEST_EMAIL_PREFIX = 'dal-int-test-';

describe('DAL session resolution & RBAC (PostgreSQL)', () => {
  const createdUserIds: string[] = [];

  beforeAll(async () => {
    await prisma.$connect();
  });

  afterAll(async () => {
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });
    }
    await prisma.$disconnect();
  });

  async function createTestUser(overrides?: {
    role?: Role;
    isActive?: boolean;
    mustChangePassword?: boolean;
  }) {
    const user = await prisma.user.create({
      data: {
        email: `${TEST_EMAIL_PREFIX}${Date.now()}-${Math.random().toString(36).slice(2)}@registry.local`,
        name: 'Integration Test User',
        role: overrides?.role ?? Role.STAFF,
        passwordHash: hashPassword('TestPass123'),
        isActive: overrides?.isActive ?? true,
        mustChangePassword: overrides?.mustChangePassword ?? false,
      },
    });
    createdUserIds.push(user.id);
    return user;
  }

  it('resolves active non-expired session tokens to AuthUser', async () => {
    const user = await createTestUser({ role: Role.ADMIN });
    const rawToken = generateOpaqueToken(32);

    await prisma.session.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(rawToken),
        expiresAt: new Date(Date.now() + 60_000),
      },
    });

    const resolved = await resolveUserFromSessionToken(rawToken, prisma);
    expect(resolved).toEqual({
      id: user.id,
      email: user.email,
      name: user.name,
      role: 'ADMIN',
      mustChangePassword: false,
    });
  });

  it('returns null for expired, unknown, or deactivated-user sessions', async () => {
    const activeUser = await createTestUser();
    const expiredToken = generateOpaqueToken(32);
    await prisma.session.create({
      data: {
        userId: activeUser.id,
        tokenHash: hashToken(expiredToken),
        expiresAt: new Date(Date.now() - 1000),
      },
    });

    expect(await resolveUserFromSessionToken(expiredToken, prisma)).toBeNull();
    expect(await resolveUserFromSessionToken('non-existent-token', prisma)).toBeNull();

    const inactiveUser = await createTestUser({ isActive: false });
    const inactiveToken = generateOpaqueToken(32);
    await prisma.session.create({
      data: {
        userId: inactiveUser.id,
        tokenHash: hashToken(inactiveToken),
        expiresAt: new Date(Date.now() + 60_000),
      },
    });

    expect(await resolveUserFromSessionToken(inactiveToken, prisma)).toBeNull();
  });

  it('enforces role allowlists and mustChangePassword in assertAuthorizedUser', async () => {
    const student = {
      id: 'u1',
      email: 's@registry.local',
      name: 'Student',
      role: 'STUDENT' as const,
      mustChangePassword: false,
    };

    expect(() => assertAuthorizedUser(null)).toThrowError(AppError);
    expect(() => assertAuthorizedUser(student, { allowedRoles: ['ADMIN', 'STAFF'] })).toThrowError(
      'Forbidden'
    );
    expect(assertAuthorizedUser(student, { allowedRoles: ['STUDENT'] })).toEqual(student);

    const tempUser = { ...student, mustChangePassword: true };
    expect(() => assertAuthorizedUser(tempUser, { allowedRoles: ['STUDENT'] })).toThrowError(
      'Password change required'
    );
    expect(
      assertAuthorizedUser(tempUser, {
        allowedRoles: ['STUDENT'],
        allowMustChangePassword: true,
      })
    ).toEqual(tempUser);
  });
});
