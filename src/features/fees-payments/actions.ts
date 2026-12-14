'use server';

import { revalidatePath } from 'next/cache';
import { requireRole } from '@/features/core-foundation/auth/dal';
import { toActionError, type ActionResult } from '@/lib/errors';
import {
  AssignStudentFeeSchema,
  RecordPaymentSchema,
  UpsertProgrammeFeeSchema,
} from './schemas';
import {
  assignStudentFeeFromProgramme,
  recordPaymentTransaction,
  syncMissingProgrammeFees,
  upsertProgrammeFee,
} from './service';

export async function upsertProgrammeFeeAction(input: unknown): Promise<
  ActionResult<{
    programmeFeeId: string;
    amountCents: number;
  }>
> {
  try {
    const actor = await requireRole(['ADMIN']);
    const parsed = UpsertProgrammeFeeSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message ?? 'Invalid programme fee details.',
          details: parsed.error.flatten().fieldErrors,
        },
      };
    }

    const saved = await upsertProgrammeFee(actor.id, parsed.data);
    revalidatePath('/fees');
    revalidatePath('/payments');
    revalidatePath('/');

    return {
      ok: true,
      data: {
        programmeFeeId: saved.id,
        amountCents: saved.amountCents,
      },
    };
  } catch (err) {
    return toActionError(err);
  }
}

export async function assignStudentFeeAction(input: unknown): Promise<
  ActionResult<{
    studentFeeId: string;
    assignedAmountCents: number;
  }>
> {
  try {
    const actor = await requireRole(['ADMIN']);
    const parsed = AssignStudentFeeSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message ?? 'Invalid student identifier.',
          details: parsed.error.flatten().fieldErrors,
        },
      };
    }

    const assigned = await assignStudentFeeFromProgramme(actor.id, parsed.data.studentRecordId);
    revalidatePath('/fees');
    revalidatePath('/payments');
    revalidatePath('/');

    return {
      ok: true,
      data: {
        studentFeeId: assigned.studentFeeId,
        assignedAmountCents: assigned.assignedAmountCents,
      },
    };
  } catch (err) {
    return toActionError(err);
  }
}

export async function syncMissingProgrammeFeesAction(): Promise<
  ActionResult<{
    assignedCount: number;
    skippedCount: number;
  }>
> {
  try {
    const actor = await requireRole(['ADMIN']);
    const summary = await syncMissingProgrammeFees(actor.id);
    revalidatePath('/fees');
    revalidatePath('/payments');
    revalidatePath('/');

    return { ok: true, data: summary };
  } catch (err) {
    return toActionError(err);
  }
}

export async function recordPaymentAction(input: unknown): Promise<
  ActionResult<{
    studentFeeId: string;
    paidCents: number;
    outstandingCents: number;
    status: string;
  }>
> {
  try {
    const actor = await requireRole(['ADMIN']);
    const parsed = RecordPaymentSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message ?? 'Invalid payment transaction details.',
          details: parsed.error.flatten().fieldErrors,
        },
      };
    }

    const updated = await recordPaymentTransaction(actor.id, parsed.data);
    revalidatePath('/fees');
    revalidatePath('/payments');
    revalidatePath('/');

    return {
      ok: true,
      data: {
        studentFeeId: updated.studentFeeId,
        paidCents: updated.paidCents,
        outstandingCents: updated.outstandingCents,
        status: updated.status,
      },
    };
  } catch (err) {
    return toActionError(err);
  }
}
