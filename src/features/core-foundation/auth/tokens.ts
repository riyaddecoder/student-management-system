import { AuthTokenPurpose, type PrismaClient } from '@prisma/client';
import { AppError } from '@/lib/errors';
import { generateOpaqueToken, hashToken } from './crypto-tokens';

export const INVITE_TOKEN_TTL_MS = 48 * 60 * 60 * 1000;
export const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;

export type TokenDbClient = Pick<PrismaClient, 'authToken' | '$transaction'>;

/**
 * Issues a single-use hashed token while invalidating older unused tokens of the same purpose.
 */
export async function createAuthToken(
  input: {
    userId: string;
    purpose: AuthTokenPurpose;
    ttlMs?: number;
  },
  prismaClient: TokenDbClient
): Promise<{ rawToken: string; expiresAt: Date }> {
  const defaultTtl =
    input.purpose === AuthTokenPurpose.INVITE ? INVITE_TOKEN_TTL_MS : RESET_TOKEN_TTL_MS;
  const expiresAt = new Date(Date.now() + (input.ttlMs ?? defaultTtl));
  const rawToken = generateOpaqueToken(32);
  const tokenHash = hashToken(rawToken);
  const now = new Date();

  await prismaClient.$transaction([
    prismaClient.authToken.updateMany({
      where: {
        userId: input.userId,
        purpose: input.purpose,
        usedAt: null,
      },
      data: { usedAt: now },
    }),
    prismaClient.authToken.create({
      data: {
        userId: input.userId,
        purpose: input.purpose,
        tokenHash,
        expiresAt,
      },
    }),
  ]);

  return { rawToken, expiresAt };
}

/**
 * Atomically verifies and consumes a single-use token, returning its owning userId.
 */
export async function consumeAuthToken(
  input: {
    rawToken: string;
    expectedPurpose: AuthTokenPurpose;
  },
  prismaClient: TokenDbClient
): Promise<string> {
  if (!input.rawToken) {
    throw new AppError('VALIDATION_ERROR', 'Invalid or expired link.');
  }

  const tokenHash = hashToken(input.rawToken);
  const now = new Date();

  const userId = await prismaClient.$transaction(async (tx) => {
    const claimed = await tx.authToken.updateMany({
      where: {
        tokenHash,
        purpose: input.expectedPurpose,
        usedAt: null,
        expiresAt: { gt: now },
      },
      data: { usedAt: now },
    });

    if (claimed.count !== 1) {
      return null;
    }

    const record = await tx.authToken.findUnique({
      where: { tokenHash },
      select: { userId: true },
    });

    return record?.userId ?? null;
  });

  if (!userId) {
    throw new AppError('VALIDATION_ERROR', 'Invalid or expired link.');
  }

  return userId;
}
