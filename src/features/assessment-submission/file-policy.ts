import type { PrismaClient } from '@prisma/client';
import type { AuthUser } from '@/features/core-foundation/contracts';
import { registerFileAccessPolicy } from '@/features/core-foundation/storage/access';
import { db } from '@/lib/db';

/**
 * Authorizes access to objects stored under `submissions/`.
 * ADMIN and STAFF can access any submission; STUDENT users can access only their own.
 */
export async function authorizeSubmissionFileAccess(
  user: AuthUser,
  storageKey: string,
  prismaClient?: PrismaClient
): Promise<boolean> {
  if (user.role === 'ADMIN' || user.role === 'STAFF') {
    return true;
  }

  const prisma = prismaClient ?? db;
  const submission = await prisma.assessmentSubmission.findUnique({
    where: { storageKey },
    select: {
      student: {
        select: { userId: true },
      },
    },
  });

  if (!submission) {
    return false;
  }

  return submission.student.userId === user.id;
}

registerFileAccessPolicy('submissions/', (user, storageKey) =>
  authorizeSubmissionFileAccess(user, storageKey)
);
