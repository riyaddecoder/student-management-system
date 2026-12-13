import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient, Role } from '@prisma/client';
import {
  completePasswordResetWithToken,
  completeSetupWithToken,
  issueResetLinkForUser,
  issueTemporaryPasswordForUser,
  provisionUserWithInvite,
  setUserActiveStatus,
} from '@/features/core-foundation/users/service';
import type { MailMessage, MailProvider } from '@/features/core-foundation/contracts';
import { verifyPassword, PasswordSchema } from '@/features/core-foundation/auth/password';
import { resolveUserFromSessionToken } from '@/features/core-foundation/auth/dal-core';
import { generateOpaqueToken, hashToken } from '@/features/core-foundation/auth/crypto-tokens';

const prisma = new PrismaClient();

class MemoryMailProvider implements MailProvider {
  public sent: MailMessage[] = [];
  async send(message: MailMessage) {
    this.sent.push(message);
    return { messageId: `mem-${this.sent.length}`, provider: 'console' as const };
  }
}

describe('User onboarding & recovery lifecycle (PostgreSQL)', () => {
  const createdUserIds: string[] = [];
  let actorAdminId: string;

  beforeAll(async () => {
    await prisma.$connect();
    const admin = await prisma.user.create({
      data: {
        email: `onboard-admin-${Date.now()}@registry.local`,
        name: 'Onboarding Test Admin',
        role: Role.ADMIN,
      },
    });
    actorAdminId = admin.id;
    createdUserIds.push(admin.id);
  });

  afterAll(async () => {
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await prisma.$disconnect();
  });

  it('provisions a user with invite link, completes setup, and rejects duplicate emails', async () => {
    const mail = new MemoryMailProvider();
    const email = `staff-invite-${Date.now()}@registry.local`;

    const provisioned = await provisionUserWithInvite(
      {
        actorId: actorAdminId,
        email,
        name: 'Dr. Ada Lovelace',
        role: 'STAFF',
        sendEmail: true,
      },
      { prisma, mail, appUrl: 'http://localhost:3000' }
    );
    createdUserIds.push(provisioned.userId);

    expect(provisioned.emailed).toBe(true);
    expect(provisioned.setupUrl).toContain('/setup?token=');
    expect(mail.sent).toHaveLength(1);
    expect(mail.sent[0].to).toBe(email);

    await expect(
      provisionUserWithInvite(
        {
          actorId: actorAdminId,
          email,
          name: 'Duplicate',
          role: 'STAFF',
          sendEmail: false,
        },
        { prisma, mail, appUrl: 'http://localhost:3000' }
      )
    ).rejects.toThrow(/already exists/i);

    const rawToken = new URL(provisioned.setupUrl).searchParams.get('token')!;
    await completeSetupWithToken({ token: rawToken, newPassword: 'StaffPass123' }, prisma);

    const updated = await prisma.user.findUniqueOrThrow({ where: { id: provisioned.userId } });
    expect(updated.passwordHash).toBeTruthy();
    expect(verifyPassword('StaffPass123', updated.passwordHash!)).toBe(true);
    expect(updated.mustChangePassword).toBe(false);
  });

  it('issues reset link, completes password reset, and revokes existing active sessions', async () => {
    const mail = new MemoryMailProvider();
    const email = `reset-user-${Date.now()}@registry.local`;
    const provisioned = await provisionUserWithInvite(
      { actorId: actorAdminId, email, name: 'Reset Target', role: 'STAFF', sendEmail: false },
      { prisma, mail, appUrl: 'http://localhost:3000' }
    );
    createdUserIds.push(provisioned.userId);

    const sessionToken = generateOpaqueToken(32);
    await prisma.session.create({
      data: {
        userId: provisioned.userId,
        tokenHash: hashToken(sessionToken),
        expiresAt: new Date(Date.now() + 60_000),
      },
    });
    expect(await resolveUserFromSessionToken(sessionToken, prisma)).not.toBeNull();

    const { resetUrl } = await issueResetLinkForUser(
      { actorId: actorAdminId, targetUserId: provisioned.userId, sendEmail: true },
      { prisma, mail, appUrl: 'http://localhost:3000' }
    );
    expect(resetUrl).toContain('/reset-password?token=');

    const resetToken = new URL(resetUrl).searchParams.get('token')!;
    await completePasswordResetWithToken(
      { token: resetToken, newPassword: 'NewStrongPass9' },
      prisma
    );

    expect(await resolveUserFromSessionToken(sessionToken, prisma)).toBeNull();
    const user = await prisma.user.findUniqueOrThrow({ where: { id: provisioned.userId } });
    expect(verifyPassword('NewStrongPass9', user.passwordHash!)).toBe(true);
  });

  it('issues temporary password with mustChangePassword=true and revokes active sessions', async () => {
    const mail = new MemoryMailProvider();
    const email = `temp-pass-${Date.now()}@registry.local`;
    const provisioned = await provisionUserWithInvite(
      { actorId: actorAdminId, email, name: 'Temp User', role: 'STUDENT', sendEmail: false },
      { prisma, mail, appUrl: 'http://localhost:3000' }
    );
    createdUserIds.push(provisioned.userId);

    const sessionToken = generateOpaqueToken(32);
    await prisma.session.create({
      data: {
        userId: provisioned.userId,
        tokenHash: hashToken(sessionToken),
        expiresAt: new Date(Date.now() + 60_000),
      },
    });

    const { tempPassword, emailed } = await issueTemporaryPasswordForUser(
      { actorId: actorAdminId, targetUserId: provisioned.userId, sendEmail: true },
      { prisma, mail, appUrl: 'http://localhost:3000' }
    );

    expect(emailed).toBe(true);
    expect(PasswordSchema.safeParse(tempPassword).success).toBe(true);
    expect(await resolveUserFromSessionToken(sessionToken, prisma)).toBeNull();

    const user = await prisma.user.findUniqueOrThrow({ where: { id: provisioned.userId } });
    expect(user.mustChangePassword).toBe(true);
    expect(verifyPassword(tempPassword, user.passwordHash!)).toBe(true);

    const auditCount = await prisma.auditLog.count({
      where: { targetId: provisioned.userId, action: 'TEMP_PASSWORD_ISSUED' },
    });
    expect(auditCount).toBe(1);
  });

  it('deactivating a user revokes active sessions immediately', async () => {
    const mail = new MemoryMailProvider();
    const email = `deactivate-${Date.now()}@registry.local`;
    const provisioned = await provisionUserWithInvite(
      { actorId: actorAdminId, email, name: 'Deactivate Target', role: 'STAFF', sendEmail: false },
      { prisma, mail, appUrl: 'http://localhost:3000' }
    );
    createdUserIds.push(provisioned.userId);

    const sessionToken = generateOpaqueToken(32);
    await prisma.session.create({
      data: {
        userId: provisioned.userId,
        tokenHash: hashToken(sessionToken),
        expiresAt: new Date(Date.now() + 60_000),
      },
    });

    await setUserActiveStatus(
      { actorId: actorAdminId, targetUserId: provisioned.userId, isActive: false },
      prisma
    );

    expect(await resolveUserFromSessionToken(sessionToken, prisma)).toBeNull();
  });
});
