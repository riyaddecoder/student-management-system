import 'server-only';
import { cookies } from 'next/headers';
import { db } from '@/lib/db';
import { getEnv } from '@/lib/env';
import { generateOpaqueToken, hashToken } from './crypto-tokens';
import { SESSION_COOKIE_NAME, SESSION_TTL_MS } from './session-constants';

export { SESSION_COOKIE_NAME, SESSION_TTL_MS };

export interface SessionRecord {
  rawToken: string;
  expiresAt: Date;
}

export async function createSession(userId: string): Promise<SessionRecord> {
  const rawToken = generateOpaqueToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await db.session.create({
    data: {
      userId,
      tokenHash,
      expiresAt,
    },
  });

  return { rawToken, expiresAt };
}

export async function revokeSessionByToken(rawToken: string): Promise<void> {
  if (!rawToken) {
    return;
  }
  await db.session.deleteMany({
    where: { tokenHash: hashToken(rawToken) },
  });
}

export async function revokeAllUserSessions(userId: string): Promise<void> {
  await db.session.deleteMany({
    where: { userId },
  });
}

export async function setSessionCookie(rawToken: string, expiresAt: Date): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: getEnv().APP_URL.startsWith('https://'),
    path: '/',
    expires: expiresAt,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function readSessionCookieToken(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(SESSION_COOKIE_NAME)?.value ?? null;
}
