import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AuthTokenPurpose, PrismaClient, Role } from '@prisma/client';
import { parseEnv } from '@/lib/env';
import { createMailProvider } from '@/features/core-foundation/mail/provider';
import { consumeAuthToken, createAuthToken } from '@/features/core-foundation/auth/tokens';
import { buildInviteEmail, buildResetEmail } from '@/features/core-foundation/auth/email-templates';

const prisma = new PrismaClient();

describe('createMailProvider', () => {
  it('selects console provider by default and sends without external config', async () => {
    const logSpy = vi.spyOn(console, 'info').mockImplementation(() => {});
    const env = parseEnv({
      DATABASE_URL: 'postgresql://postgres:postgres@localhost:5435/student_registry',
      AUTH_SECRET: 'test-secret-key-with-at-least-32-characters',
    });

    const provider = createMailProvider(env);
    const result = await provider.send({
      to: 'staff@registry.local',
      subject: 'Setup link',
      text: 'Click http://localhost:3000/setup?token=abc',
      html: '<p>Setup</p>',
    });

    expect(result.provider).toBe('console');
    expect(result.messageId).toMatch(/^console-/);
    expect(logSpy).toHaveBeenCalledOnce();
    logSpy.mockRestore();
  });

  it('builds invite and reset email payloads containing the action link', () => {
    const invite = buildInviteEmail({
      name: 'Alice',
      setupUrl: 'http://localhost:3000/setup?token=xyz',
    });
    expect(invite.text).toContain('http://localhost:3000/setup?token=xyz');
    expect(invite.html).toContain('http://localhost:3000/setup?token=xyz');

    const reset = buildResetEmail({
      name: 'Alice',
      resetUrl: 'http://localhost:3000/reset-password?token=rst',
    });
    expect(reset.text).toContain('http://localhost:3000/reset-password?token=rst');
  });
});

describe('AuthToken lifecycle (PostgreSQL)', () => {
  const createdUserIds: string[] = [];

  beforeAll(async () => {
    await prisma.$connect();
  });

  afterAll(async () => {
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await prisma.$disconnect();
  });

  async function createTempUser() {
    const user = await prisma.user.create({
      data: {
        email: `token-test-${Date.now()}-${Math.random().toString(36).slice(2)}@registry.local`,
        name: 'Token Test User',
        role: Role.STAFF,
      },
    });
    createdUserIds.push(user.id);
    return user;
  }

  it('consumes a valid token once and rejects replay or wrong purpose', async () => {
    const user = await createTempUser();
    const { rawToken } = await createAuthToken(
      { userId: user.id, purpose: AuthTokenPurpose.INVITE },
      prisma
    );

    await expect(
      consumeAuthToken(
        { rawToken, expectedPurpose: AuthTokenPurpose.RESET },
        prisma
      )
    ).rejects.toThrow(/Invalid or expired/);

    const consumedUserId = await consumeAuthToken(
      { rawToken, expectedPurpose: AuthTokenPurpose.INVITE },
      prisma
    );
    expect(consumedUserId).toBe(user.id);

    await expect(
      consumeAuthToken(
        { rawToken, expectedPurpose: AuthTokenPurpose.INVITE },
        prisma
      )
    ).rejects.toThrow(/Invalid or expired/);
  });

  it('invalidates older unused tokens of the same purpose when issuing a new token', async () => {
    const user = await createTempUser();
    const first = await createAuthToken(
      { userId: user.id, purpose: AuthTokenPurpose.RESET },
      prisma
    );
    const second = await createAuthToken(
      { userId: user.id, purpose: AuthTokenPurpose.RESET },
      prisma
    );

    await expect(
      consumeAuthToken(
        { rawToken: first.rawToken, expectedPurpose: AuthTokenPurpose.RESET },
        prisma
      )
    ).rejects.toThrow(/Invalid or expired/);

    expect(
      await consumeAuthToken(
        { rawToken: second.rawToken, expectedPurpose: AuthTokenPurpose.RESET },
        prisma
      )
    ).toBe(user.id);
  });
});
