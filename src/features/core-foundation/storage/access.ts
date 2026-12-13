import path from 'node:path';
import { AppError, toErrorResponse } from '@/lib/errors';
import type { AuthUser, StorageProvider } from '../contracts';
import { assertSafeObjectKey } from './validation';

export type FileAccessAuthorizer = (
  user: AuthUser,
  storageKey: string
) => Promise<boolean> | boolean;

const policyRegistry = new Map<string, FileAccessAuthorizer>();

/**
 * Allows downstream modules (e.g., Phase 3 submissions) to register ownership checks by key prefix.
 */
export function registerFileAccessPolicy(prefix: string, authorizer: FileAccessAuthorizer): void {
  policyRegistry.set(prefix, authorizer);
}

async function defaultAuthorizeFileAccess(user: AuthUser, storageKey: string): Promise<boolean> {
  if (user.role === 'ADMIN' || user.role === 'STAFF') {
    return true;
  }

  for (const [prefix, authorizer] of policyRegistry.entries()) {
    if (storageKey.startsWith(prefix)) {
      return authorizer(user, storageKey);
    }
  }

  return false;
}

export async function handleFileDownloadRequest(
  keySegments: string[],
  deps: {
    user: AuthUser | null;
    storage: StorageProvider;
    authorizeFileAccess?: FileAccessAuthorizer;
  }
): Promise<Response> {
  try {
    if (!deps.user) {
      throw new AppError('UNAUTHENTICATED', 'Authentication required.');
    }

    const rawKey = keySegments.join('/');
    const storageKey = assertSafeObjectKey(rawKey);
    const authorize = deps.authorizeFileAccess ?? defaultAuthorizeFileAccess;
    const allowed = await authorize(deps.user, storageKey);

    if (!allowed) {
      throw new AppError('FORBIDDEN', 'You do not have permission to access this file.');
    }

    const download = await deps.storage.getDownload(storageKey);
    if (download.kind === 'redirect') {
      return Response.redirect(download.signedUrl, 302);
    }

    const filename = path.basename(storageKey).replace(/["\r\n]/g, '');
    return new Response(download.stream, {
      status: 200,
      headers: {
        'Content-Type': download.contentType ?? 'application/octet-stream',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
