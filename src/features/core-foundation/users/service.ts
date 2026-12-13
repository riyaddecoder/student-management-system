import { AuthTokenPurpose, Prisma, type PrismaClient } from '@prisma/client';
import { db } from '@/lib/db';
import { getEnv } from '@/lib/env';
import { AppError } from '@/lib/errors';
import {
  buildInviteEmail,
  buildResetEmail,
  buildTempPasswordEmail,
} from '@/features/core-foundation/auth/email-templates';
import { generateRandomPassword, hashPassword } from '@/features/core-foundation/auth/password';
import {
  consumeAuthToken,
  createAuthToken,
  INVITE_TOKEN_TTL_MS,
  RESET_TOKEN_TTL_MS,
} from '@/features/core-foundation/auth/tokens';
import type {
  MailProvider,
  Role,
  UserProvisioningContract,
} from '@/features/core-foundation/contracts';
import { getMailProvider } from '@/features/core-foundation/mail/provider';

export interface ServiceDeps {
  prisma?: PrismaClient;
  mail?: MailProvider;
  appUrl?: string;
}

function resolveDeps(deps?: ServiceDeps): {
  prisma: PrismaClient;
  mail: MailProvider;
  appUrl: string;
} {
  return {
    prisma: deps?.prisma ?? db,
    mail: deps?.mail ?? getMailProvider(),
    appUrl: (deps?.appUrl ?? getEnv().APP_URL).replace(/\/$/, ''),
  };
}

function isUniqueViolation(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';
}

async function setPasswordAndRevokeSessions(
  prisma: PrismaClient,
  input: {
    userId: string;
    newPassword: string;
    actorId: string | null;
    auditAction: string;
  }
): Promise<void> {
  const passwordHash = hashPassword(input.newPassword);
  await prisma.$transaction([
    prisma.user.update({
      where: { id: input.userId },
      data: {
        passwordHash,
        mustChangePassword: false,
      },
    }),
    prisma.session.deleteMany({ where: { userId: input.userId } }),
    prisma.auditLog.create({
      data: {
        actorId: input.actorId,
        action: input.auditAction,
        targetType: 'User',
        targetId: input.userId,
      },
    }),
  ]);
}

export async function provisionUserWithInvite(
  input: {
    actorId: string | null;
    email: string;
    name: string;
    role: Role;
    sendEmail: boolean;
  },
  deps?: ServiceDeps
): Promise<{ userId: string; setupUrl: string; emailed: boolean }> {
  const { prisma, mail, appUrl } = resolveDeps(deps);
  const email = input.email.trim().toLowerCase();

  let userId: string;
  try {
    const created = await prisma.user.create({
      data: {
        email,
        name: input.name.trim(),
        role: input.role,
        passwordHash: null,
        isActive: true,
        mustChangePassword: false,
      },
      select: { id: true },
    });
    userId = created.id;
  } catch (err) {
    if (isUniqueViolation(err)) {
      throw new AppError('CONFLICT', 'A user with this email address already exists.');
    }
    throw err;
  }

  const { rawToken } = await createAuthToken(
    { userId, purpose: AuthTokenPurpose.INVITE, ttlMs: INVITE_TOKEN_TTL_MS },
    prisma
  );
  const setupUrl = `${appUrl}/setup?token=${encodeURIComponent(rawToken)}`;

  await prisma.auditLog.create({
    data: {
      actorId: input.actorId,
      action: 'USER_CREATED',
      targetType: 'User',
      targetId: userId,
      metadata: { role: input.role, onboardingMode: 'invite' },
    },
  });

  if (input.sendEmail) {
    const template = buildInviteEmail({ name: input.name.trim(), setupUrl });
    await mail.send({ to: email, ...template });
    await prisma.auditLog.create({
      data: {
        actorId: input.actorId,
        action: 'INVITE_SENT',
        targetType: 'User',
        targetId: userId,
      },
    });
  }

  return { userId, setupUrl, emailed: input.sendEmail };
}

export async function issueInviteLinkForUser(
  input: { actorId: string; targetUserId: string; sendEmail: boolean },
  deps?: ServiceDeps
): Promise<{ setupUrl: string; emailed: boolean }> {
  const { prisma, mail, appUrl } = resolveDeps(deps);
  const user = await prisma.user.findUnique({
    where: { id: input.targetUserId },
    select: { id: true, email: true, name: true, isActive: true },
  });
  if (!user) {
    throw new AppError('NOT_FOUND', 'User not found.');
  }
  if (!user.isActive) {
    throw new AppError('VALIDATION_ERROR', 'Cannot send setup link to an inactive user.');
  }

  const { rawToken } = await createAuthToken(
    { userId: user.id, purpose: AuthTokenPurpose.INVITE, ttlMs: INVITE_TOKEN_TTL_MS },
    prisma
  );
  const setupUrl = `${appUrl}/setup?token=${encodeURIComponent(rawToken)}`;

  if (input.sendEmail) {
    const template = buildInviteEmail({ name: user.name, setupUrl });
    await mail.send({ to: user.email, ...template });
  }

  await prisma.auditLog.create({
    data: {
      actorId: input.actorId,
      action: 'INVITE_SENT',
      targetType: 'User',
      targetId: user.id,
      metadata: { emailed: input.sendEmail },
    },
  });

  return { setupUrl, emailed: input.sendEmail };
}

export async function issueResetLinkForUser(
  input: { actorId: string | null; targetUserId: string; sendEmail: boolean },
  deps?: ServiceDeps
): Promise<{ resetUrl: string; emailed: boolean }> {
  const { prisma, mail, appUrl } = resolveDeps(deps);
  const user = await prisma.user.findUnique({
    where: { id: input.targetUserId },
    select: { id: true, email: true, name: true, isActive: true },
  });
  if (!user) {
    throw new AppError('NOT_FOUND', 'User not found.');
  }
  if (!user.isActive) {
    throw new AppError('VALIDATION_ERROR', 'Cannot reset password for an inactive user.');
  }

  const { rawToken } = await createAuthToken(
    { userId: user.id, purpose: AuthTokenPurpose.RESET, ttlMs: RESET_TOKEN_TTL_MS },
    prisma
  );
  const resetUrl = `${appUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;

  if (input.sendEmail) {
    const template = buildResetEmail({ name: user.name, resetUrl });
    await mail.send({ to: user.email, ...template });
  }

  await prisma.auditLog.create({
    data: {
      actorId: input.actorId,
      action: 'RESET_SENT',
      targetType: 'User',
      targetId: user.id,
      metadata: { emailed: input.sendEmail },
    },
  });

  return { resetUrl, emailed: input.sendEmail };
}

export async function issueTemporaryPasswordForUser(
  input: { actorId: string | null; targetUserId: string; sendEmail: boolean },
  deps?: ServiceDeps
): Promise<{ tempPassword: string; emailed: boolean }> {
  const { prisma, mail, appUrl } = resolveDeps(deps);
  const user = await prisma.user.findUnique({
    where: { id: input.targetUserId },
    select: { id: true, email: true, name: true, isActive: true },
  });
  if (!user) {
    throw new AppError('NOT_FOUND', 'User not found.');
  }
  if (!user.isActive) {
    throw new AppError('VALIDATION_ERROR', 'Cannot issue temporary password for an inactive user.');
  }

  const tempPassword = generateRandomPassword(14);
  const passwordHash = hashPassword(tempPassword);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        mustChangePassword: true,
      },
    }),
    prisma.session.deleteMany({ where: { userId: user.id } }),
    prisma.auditLog.create({
      data: {
        actorId: input.actorId,
        action: 'TEMP_PASSWORD_ISSUED',
        targetType: 'User',
        targetId: user.id,
        metadata: { emailed: input.sendEmail },
      },
    }),
  ]);

  if (input.sendEmail) {
    const template = buildTempPasswordEmail({
      name: user.name,
      email: user.email,
      tempPassword,
      loginUrl: `${appUrl}/login`,
    });
    await mail.send({ to: user.email, ...template });
  }

  return { tempPassword, emailed: input.sendEmail };
}

async function completeWithTokenPurpose(
  purpose: AuthTokenPurpose,
  input: { token: string; newPassword: string },
  prismaClient?: PrismaClient
): Promise<void> {
  const prisma = prismaClient ?? db;
  const userId = await consumeAuthToken(
    { rawToken: input.token, expectedPurpose: purpose },
    prisma
  );
  await setPasswordAndRevokeSessions(prisma, {
    userId,
    newPassword: input.newPassword,
    actorId: userId,
    auditAction: 'PASSWORD_CHANGED',
  });
}

export async function completeSetupWithToken(
  input: { token: string; newPassword: string },
  prismaClient?: PrismaClient
): Promise<void> {
  return completeWithTokenPurpose(AuthTokenPurpose.INVITE, input, prismaClient);
}

export async function completePasswordResetWithToken(
  input: { token: string; newPassword: string },
  prismaClient?: PrismaClient
): Promise<void> {
  return completeWithTokenPurpose(AuthTokenPurpose.RESET, input, prismaClient);
}

export async function changeOwnPassword(
  input: { userId: string; newPassword: string },
  prismaClient?: PrismaClient
): Promise<void> {
  const prisma = prismaClient ?? db;
  await setPasswordAndRevokeSessions(prisma, {
    userId: input.userId,
    newPassword: input.newPassword,
    actorId: input.userId,
    auditAction: 'PASSWORD_CHANGED',
  });
}

export async function requestSelfServicePasswordReset(
  email: string,
  deps?: ServiceDeps
): Promise<void> {
  const { prisma } = resolveDeps(deps);
  const user = await prisma.user.findUnique({
    where: { email: email.trim().toLowerCase() },
    select: { id: true, isActive: true },
  });

  if (!user || !user.isActive) {
    return;
  }

  await issueResetLinkForUser(
    { actorId: user.id, targetUserId: user.id, sendEmail: true },
    deps
  );
}

export async function setUserActiveStatus(
  input: { actorId: string; targetUserId: string; isActive: boolean },
  prismaClient?: PrismaClient
): Promise<void> {
  const prisma = prismaClient ?? db;
  if (input.actorId === input.targetUserId && !input.isActive) {
    throw new AppError('VALIDATION_ERROR', 'You cannot deactivate your own admin account.');
  }

  const existing = await prisma.user.findUnique({
    where: { id: input.targetUserId },
    select: { id: true },
  });
  if (!existing) {
    throw new AppError('NOT_FOUND', 'User not found.');
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: input.targetUserId },
      data: { isActive: input.isActive },
    }),
    ...(input.isActive
      ? []
      : [prisma.session.deleteMany({ where: { userId: input.targetUserId } })]),
    prisma.auditLog.create({
      data: {
        actorId: input.actorId,
        action: input.isActive ? 'USER_REACTIVATED' : 'USER_DEACTIVATED',
        targetType: 'User',
        targetId: input.targetUserId,
      },
    }),
  ]);
}

export interface UserSummary {
  id: string;
  email: string;
  name: string;
  role: Role;
  isActive: boolean;
  mustChangePassword: boolean;
  hasPassword: boolean;
  createdAt: Date;
}

export async function listUsers(prismaClient?: PrismaClient): Promise<UserSummary[]> {
  const prisma = prismaClient ?? db;
  const rows = await prisma.user.findMany({
    orderBy: [{ role: 'asc' }, { createdAt: 'desc' }],
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      isActive: true,
      mustChangePassword: true,
      passwordHash: true,
      createdAt: true,
    },
  });

  return rows.map((row) => ({
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    isActive: row.isActive,
    mustChangePassword: row.mustChangePassword,
    hasPassword: Boolean(row.passwordHash),
    createdAt: row.createdAt,
  }));
}

/**
 * Provides the cross-module UserProvisioningContract consumed by downstream Phase 1.
 */
export function createUserProvisioningContract(actorId: string | null): UserProvisioningContract {
  return {
    provisionUserWithInvite(input) {
      return provisionUserWithInvite({ ...input, actorId });
    },
    issueTemporaryPassword(userId, options) {
      return issueTemporaryPasswordForUser({
        actorId,
        targetUserId: userId,
        sendEmail: options.sendEmail,
      });
    },
  };
}
