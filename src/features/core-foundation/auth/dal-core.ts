import type { PrismaClient } from '@prisma/client';
import { AppError } from '@/lib/errors';
import type { AuthUser, Role } from '../contracts';
import { hashToken } from './crypto-tokens';

export interface AuthorizeOptions {
  allowedRoles?: readonly Role[];
  allowMustChangePassword?: boolean;
}

/**
 * Resolves an active, non-expired user from a raw opaque session token.
 */
export async function resolveUserFromSessionToken(
  rawToken: string | null | undefined,
  prismaClient: Pick<PrismaClient, 'session'>
): Promise<AuthUser | null> {
  if (!rawToken) {
    return null;
  }

  const tokenHash = hashToken(rawToken);
  const session = await prismaClient.session.findUnique({
    where: { tokenHash },
    include: {
      user: {
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          isActive: true,
          mustChangePassword: true,
        },
      },
    },
  });

  if (!session || session.expiresAt <= new Date() || !session.user.isActive) {
    return null;
  }

  return {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
    role: session.user.role,
    mustChangePassword: session.user.mustChangePassword,
  };
}

/**
 * Verifies authentication, password-rotation requirement, and role allowlist.
 */
export function assertAuthorizedUser(
  user: AuthUser | null,
  options: AuthorizeOptions = {}
): AuthUser {
  if (!user) {
    throw new AppError('UNAUTHENTICATED', 'Authentication required.');
  }

  if (user.mustChangePassword && !options.allowMustChangePassword) {
    throw new AppError('FORBIDDEN', 'Password change required before continuing.');
  }

  if (options.allowedRoles && !options.allowedRoles.includes(user.role)) {
    throw new AppError('FORBIDDEN', 'Forbidden: insufficient role permissions.');
  }

  return user;
}
