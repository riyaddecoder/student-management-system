'use server';

import { revalidatePath } from 'next/cache';
import { requireRole } from '@/features/core-foundation/auth/dal';
import { toActionError, type ActionResult } from '@/lib/errors';
import { SetStudentPublishSchema, UpsertGradeSchema } from './schemas';
import {
  publishAllStudentResults,
  setStudentPublishStatus,
  upsertAssessmentGrade,
} from './service';

export async function upsertGradeAction(input: unknown): Promise<
  ActionResult<{
    gradeId: string;
    score: number;
    classification: string;
  }>
> {
  try {
    const actor = await requireRole(['STAFF']);
    const parsed = UpsertGradeSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message ?? 'Invalid grade details.',
          details: parsed.error.flatten().fieldErrors,
        },
      };
    }

    const saved = await upsertAssessmentGrade(actor.id, parsed.data);
    revalidatePath('/marksheets');

    return {
      ok: true,
      data: {
        gradeId: saved.gradeId,
        score: saved.score,
        classification: saved.classification,
      },
    };
  } catch (err) {
    return toActionError(err);
  }
}

export async function setStudentPublishStatusAction(input: unknown): Promise<
  ActionResult<{
    studentRecordId: string;
    isPublished: boolean;
  }>
> {
  try {
    const actor = await requireRole(['STAFF']);
    const parsed = SetStudentPublishSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message ?? 'Invalid publish update.',
          details: parsed.error.flatten().fieldErrors,
        },
      };
    }

    const updated = await setStudentPublishStatus(actor.id, parsed.data);
    revalidatePath('/marksheets');

    return {
      ok: true,
      data: {
        studentRecordId: updated.studentRecordId,
        isPublished: updated.isPublished,
      },
    };
  } catch (err) {
    return toActionError(err);
  }
}

export async function publishAllResultsAction(): Promise<
  ActionResult<{
    publishedCount: number;
  }>
> {
  try {
    const actor = await requireRole(['STAFF']);
    const result = await publishAllStudentResults(actor.id);
    revalidatePath('/marksheets');

    return {
      ok: true,
      data: result,
    };
  } catch (err) {
    return toActionError(err);
  }
}
