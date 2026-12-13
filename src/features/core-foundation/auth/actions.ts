'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { db } from '@/lib/db';
import { recordAuditEvent } from '@/features/core-foundation/audit/service';
import { verifyPassword } from './password';
import {
  clearSessionCookie,
  createSession,
  readSessionCookieToken,
  revokeSessionByToken,
  setSessionCookie,
} from './session';

export interface LoginFormState {
  error?: string;
}

const LoginSchema = z.object({
  email: z.email('Enter a valid email address.').trim().toLowerCase(),
  password: z.string().min(1, 'Password is required.'),
  next: z.string().optional(),
});

function getSafeRedirectPath(nextPath: string | undefined): string {
  if (!nextPath || !nextPath.startsWith('/') || nextPath.startsWith('//')) {
    return '/dashboard';
  }
  return nextPath;
}

export async function loginAction(
  _prevState: LoginFormState,
  formData: FormData
): Promise<LoginFormState> {
  const parsed = LoginSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
    next: typeof formData.get('next') === 'string' ? formData.get('next') : undefined,
  });

  if (!parsed.success) {
    return { error: 'Please enter a valid email and password.' };
  }

  const { email, password, next } = parsed.data;
  const user = await db.user.findUnique({
    where: { email },
    select: {
      id: true,
      passwordHash: true,
      isActive: true,
      mustChangePassword: true,
    },
  });

  const validCredentials =
    Boolean(user) &&
    Boolean(user?.isActive) &&
    Boolean(user?.passwordHash) &&
    verifyPassword(password, user!.passwordHash!);

  if (!validCredentials || !user) {
    await recordAuditEvent({
      actorId: user?.id ?? null,
      action: 'LOGIN_FAILED',
      targetType: 'User',
      targetId: user?.id ?? null,
      metadata: { email },
    });
    return { error: 'Invalid email or password.' };
  }

  const session = await createSession(user.id);
  await setSessionCookie(session.rawToken, session.expiresAt);

  if (user.mustChangePassword) {
    redirect('/change-password');
  }

  redirect(getSafeRedirectPath(next));
}

export async function logoutAction(): Promise<void> {
  const rawToken = await readSessionCookieToken();
  if (rawToken) {
    await revokeSessionByToken(rawToken);
  }
  await clearSessionCookie();
  redirect('/login');
}
