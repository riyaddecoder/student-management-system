import 'server-only';
import type { Prisma } from '@prisma/client';
import { db } from '@/lib/db';

export interface AuditEventInput {
  actorId?: string | null;
  action: string;
  targetType: string;
  targetId?: string | null;
  metadata?: Prisma.InputJsonValue;
}

/**
 * Persists a security or lifecycle audit entry in PostgreSQL.
 */
export async function recordAuditEvent(input: AuditEventInput): Promise<void> {
  await db.auditLog.create({
    data: {
      actorId: input.actorId ?? null,
      action: input.action,
      targetType: input.targetType,
      targetId: input.targetId ?? null,
      metadata: input.metadata,
    },
  });
}
