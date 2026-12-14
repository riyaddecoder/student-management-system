'use server';

import { revalidatePath } from 'next/cache';
import { requireRole } from '@/features/core-foundation/auth/dal';
import { toActionError, type ActionResult } from '@/lib/errors';
import { CreateStudentSchema, UpdateStudentSchema } from './schemas';
import { createStudentRecord, updateStudentRecord } from './service';

export async function createStudentAction(input: unknown): Promise<
  ActionResult<{
    studentId: string;
    setupUrl?: string;
    tempPassword?: string;
    emailed: boolean;
  }>
> {
  try {
    const actor = await requireRole(['ADMIN']);
    const parsed = CreateStudentSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message ?? 'Invalid student enrolment details.',
          details: parsed.error.flatten().fieldErrors,
        },
      };
    }

    const result = await createStudentRecord(actor.id, parsed.data);
    revalidatePath('/enrolment');
    revalidatePath('/fees');
    revalidatePath('/payments');
    revalidatePath('/admin/users');
    revalidatePath('/');

    return {
      ok: true,
      data: {
        studentId: result.student.studentId,
        setupUrl: result.setupUrl,
        tempPassword: result.tempPassword,
        emailed: result.emailed,
      },
    };
  } catch (err) {
    return toActionError(err);
  }
}

export async function updateStudentAction(input: unknown): Promise<
  ActionResult<{
    studentId: string;
  }>
> {
  try {
    const actor = await requireRole(['ADMIN']);
    const parsed = UpdateStudentSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message ?? 'Invalid student update details.',
          details: parsed.error.flatten().fieldErrors,
        },
      };
    }

    const updated = await updateStudentRecord(actor.id, parsed.data);
    revalidatePath('/enrolment');
    revalidatePath('/fees');
    revalidatePath('/payments');
    revalidatePath('/admin/users');
    revalidatePath('/');

    return {
      ok: true,
      data: { studentId: updated.studentId },
    };
  } catch (err) {
    return toActionError(err);
  }
}
