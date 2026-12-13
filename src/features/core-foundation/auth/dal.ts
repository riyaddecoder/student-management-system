import 'server-only';
import { redirect } from 'next/navigation';
import { db } from '@/lib/db';
import { AppError } from '@/lib/errors';
import type { AuthUser, Role } from '../contracts';
import {
  assertAuthorizedUser,
  resolveUserFromSessionToken,
  type AuthorizeOptions,
} from './dal-core';
import { readSessionCookieToken } from './session';

/**
 * Reads the current authenticated user from the session cookie and PostgreSQL.
 */
export async function getCurrentUser(): Promise<AuthUser | null> {
  const rawToken = await readSessionCookieToken();
  return resolveUserFromSessionToken(rawToken, db);
}

/**
 * Enforces an authenticated user for Server Actions and Route Handlers (throws AppError).
 */
export async function requireUser(options: AuthorizeOptions = {}): Promise<AuthUser> {
  const user = await getCurrentUser();
  return assertAuthorizedUser(user, options);
}

/**
 * Enforces an authenticated user with one of the allowed roles (throws AppError).
 */
export async function requireRole(
  allowedRoles: readonly Role[],
  options: Omit<AuthorizeOptions, 'allowedRoles'> = {}
): Promise<AuthUser> {
  return requireUser({ ...options, allowedRoles });
}

/**
 * Enforces authentication in Server Components, redirecting unauthenticated or password-reset users.
 */
export async function requirePageUser(
  options: { allowMustChangePassword?: boolean } = {}
): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }
  if (user.mustChangePassword && !options.allowMustChangePassword) {
    redirect('/change-password');
  }
  return user;
}

/**
 * Enforces role authorization in Server Components, returning null/redirecting or throwing FORBIDDEN.
 */
export async function requirePageRole(allowedRoles: readonly Role[]): Promise<AuthUser> {
  const user = await requirePageUser();
  if (!allowedRoles.includes(user.role)) {
    throw new AppError('FORBIDDEN', 'You do not have permission to access this page.');
  }
  return user;
}
