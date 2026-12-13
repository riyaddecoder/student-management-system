'use server';

import { revalidatePath } from 'next/cache';
import { requireRole } from '@/features/core-foundation/auth/dal';
import { toActionError, type ActionResult } from '@/lib/errors';
import { CreateAssessmentSchema, ToggleAssessmentOpenSchema } from './schemas';
import { createAssessment, setAssessmentOpenStatus } from './service';

export async function createAssessmentAction(input: unknown): Promise<
  ActionResult<{
    assessmentId: string;
    title: string;
  }>
> {
  try {
    const actor = await requireRole(['STAFF']);
    const parsed = CreateAssessmentSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message ?? 'Invalid assessment details.',
          details: parsed.error.flatten().fieldErrors,
        },
      };
    }

    const created = await createAssessment(actor.id, parsed.data);
    revalidatePath('/assessments');
    revalidatePath('/');

    return {
      ok: true,
      data: {
        assessmentId: created.id,
        title: created.title,
      },
    };
  } catch (err) {
    return toActionError(err);
  }
}

export async function toggleAssessmentOpenAction(input: unknown): Promise<
  ActionResult<{
    assessmentId: string;
    isOpen: boolean;
  }>
> {
  try {
    const actor = await requireRole(['STAFF']);
    const parsed = ToggleAssessmentOpenSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message ?? 'Invalid assessment update.',
          details: parsed.error.flatten().fieldErrors,
        },
      };
    }

    const updated = await setAssessmentOpenStatus(actor.id, parsed.data);
    revalidatePath('/assessments');

    return {
      ok: true,
      data: {
        assessmentId: updated.id,
        isOpen: updated.isOpen,
      },
    };
  } catch (err) {
    return toActionError(err);
  }
}
