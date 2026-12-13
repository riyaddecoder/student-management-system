'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireRole, requireUser } from '@/features/core-foundation/auth/dal';
import { createSession, setSessionCookie } from '@/features/core-foundation/auth/session';
import { toActionError, type ActionResult } from '@/lib/errors';
import {
  ChangeOwnPasswordSchema,
  CompleteTokenPasswordSchema,
  CreateAdminOrStaffUserSchema,
  ForgotPasswordSchema,
  TargetUserActionSchema,
  ToggleUserActiveSchema,
} from './schemas';
import {
  changeOwnPassword,
  completePasswordResetWithToken,
  completeSetupWithToken,
  issueInviteLinkForUser,
  issueResetLinkForUser,
  issueTemporaryPasswordForUser,
  provisionUserWithInvite,
  requestSelfServicePasswordReset,
  setUserActiveStatus,
} from './service';

export async function createUserAction(
  input: unknown
): Promise<ActionResult<{ userId: string; setupUrl?: string; tempPassword?: string; emailed: boolean }>> {
  try {
    const actor = await requireRole(['ADMIN']);
    const parsed = CreateAdminOrStaffUserSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid user details.',
          details: parsed.error.flatten().fieldErrors,
        },
      };
    }

    const { email, name, role, onboardingMode, sendEmail } = parsed.data;
    if (onboardingMode === 'invite') {
      const result = await provisionUserWithInvite({
        actorId: actor.id,
        email,
        name,
        role,
        sendEmail,
      });
      revalidatePath('/admin/users');
      return {
        ok: true,
        data: { userId: result.userId, setupUrl: result.setupUrl, emailed: result.emailed },
      };
    }

    const created = await provisionUserWithInvite({
      actorId: actor.id,
      email,
      name,
      role,
      sendEmail: false,
    });
    const temp = await issueTemporaryPasswordForUser({
      actorId: actor.id,
      targetUserId: created.userId,
      sendEmail,
    });
    revalidatePath('/admin/users');
    return {
      ok: true,
      data: {
        userId: created.userId,
        tempPassword: temp.tempPassword,
        emailed: temp.emailed,
      },
    };
  } catch (err) {
    return toActionError(err);
  }
}

export async function issueInviteLinkAction(
  input: unknown
): Promise<ActionResult<{ setupUrl: string; emailed: boolean }>> {
  try {
    const actor = await requireRole(['ADMIN']);
    const parsed = TargetUserActionSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid invite request.',
          details: parsed.error.flatten().fieldErrors,
        },
      };
    }

    const result = await issueInviteLinkForUser({
      actorId: actor.id,
      targetUserId: parsed.data.userId,
      sendEmail: parsed.data.sendEmail,
    });
    revalidatePath('/admin/users');
    return { ok: true, data: result };
  } catch (err) {
    return toActionError(err);
  }
}

export async function issueResetLinkAction(
  input: unknown
): Promise<ActionResult<{ resetUrl: string; emailed: boolean }>> {
  try {
    const actor = await requireRole(['ADMIN']);
    const parsed = TargetUserActionSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid reset request.',
          details: parsed.error.flatten().fieldErrors,
        },
      };
    }

    const result = await issueResetLinkForUser({
      actorId: actor.id,
      targetUserId: parsed.data.userId,
      sendEmail: parsed.data.sendEmail,
    });
    revalidatePath('/admin/users');
    return { ok: true, data: result };
  } catch (err) {
    return toActionError(err);
  }
}

export async function issueTempPasswordAction(
  input: unknown
): Promise<ActionResult<{ tempPassword: string; emailed: boolean }>> {
  try {
    const actor = await requireRole(['ADMIN']);
    const parsed = TargetUserActionSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid temporary password request.',
          details: parsed.error.flatten().fieldErrors,
        },
      };
    }

    const result = await issueTemporaryPasswordForUser({
      actorId: actor.id,
      targetUserId: parsed.data.userId,
      sendEmail: parsed.data.sendEmail,
    });
    revalidatePath('/admin/users');
    return { ok: true, data: result };
  } catch (err) {
    return toActionError(err);
  }
}

export async function toggleUserActiveAction(
  input: unknown
): Promise<ActionResult<{ updated: true }>> {
  try {
    const actor = await requireRole(['ADMIN']);
    const parsed = ToggleUserActiveSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid status update request.',
          details: parsed.error.flatten().fieldErrors,
        },
      };
    }

    await setUserActiveStatus({
      actorId: actor.id,
      targetUserId: parsed.data.userId,
      isActive: parsed.data.isActive,
    });
    revalidatePath('/admin/users');
    return { ok: true, data: { updated: true } };
  } catch (err) {
    return toActionError(err);
  }
}

export interface PasswordFormState {
  error?: string;
  successMessage?: string;
}

export async function completeSetupAction(
  _prevState: PasswordFormState,
  formData: FormData
): Promise<PasswordFormState> {
  const parsed = CompleteTokenPasswordSchema.safeParse({
    token: formData.get('token'),
    newPassword: formData.get('newPassword'),
    confirmPassword: formData.get('confirmPassword'),
  });

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? 'Invalid setup input.';
    return { error: firstIssue };
  }

  try {
    await completeSetupWithToken({
      token: parsed.data.token,
      newPassword: parsed.data.newPassword,
    });
  } catch (err) {
    const mapped = toActionError(err);
    return { error: mapped.error.message };
  }

  redirect('/login?setup=complete');
}

export async function completePasswordResetAction(
  _prevState: PasswordFormState,
  formData: FormData
): Promise<PasswordFormState> {
  const parsed = CompleteTokenPasswordSchema.safeParse({
    token: formData.get('token'),
    newPassword: formData.get('newPassword'),
    confirmPassword: formData.get('confirmPassword'),
  });

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? 'Invalid reset input.';
    return { error: firstIssue };
  }

  try {
    await completePasswordResetWithToken({
      token: parsed.data.token,
      newPassword: parsed.data.newPassword,
    });
  } catch (err) {
    const mapped = toActionError(err);
    return { error: mapped.error.message };
  }

  redirect('/login?reset=complete');
}

export async function forgotPasswordAction(
  _prevState: PasswordFormState,
  formData: FormData
): Promise<PasswordFormState> {
  const parsed = ForgotPasswordSchema.safeParse({
    email: formData.get('email'),
  });

  if (!parsed.success) {
    return { error: 'Please enter a valid email address.' };
  }

  await requestSelfServicePasswordReset(parsed.data.email);
  return {
    successMessage:
      'If an active account matches that email, a password reset link has been sent.',
  };
}

export async function changeOwnPasswordAction(
  _prevState: PasswordFormState,
  formData: FormData
): Promise<PasswordFormState> {
  const user = await requireUser({ allowMustChangePassword: true });
  const parsed = ChangeOwnPasswordSchema.safeParse({
    newPassword: formData.get('newPassword'),
    confirmPassword: formData.get('confirmPassword'),
  });

  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? 'Invalid password.';
    return { error: firstIssue };
  }

  await changeOwnPassword({
    userId: user.id,
    newPassword: parsed.data.newPassword,
  });
  const freshSession = await createSession(user.id);
  await setSessionCookie(freshSession.rawToken, freshSession.expiresAt);
  redirect('/dashboard');
}
