import { Suspense } from 'react';
import Link from 'next/link';
import { AuthShell } from '@/components/auth/auth-shell';
import { PasswordActionForm } from '@/components/auth/password-action-form';
import { completePasswordResetAction } from '@/features/core-foundation/users/actions';

async function ResetPasswordContent({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  if (!token) {
    return (
      <div className="space-y-4">
        <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          Reset token is missing or invalid. Request a new password reset link below.
        </p>
        <Link
          href="/forgot-password"
          className="inline-block text-sm font-medium text-slate-900 underline underline-offset-4"
        >
          Request reset link
        </Link>
      </div>
    );
  }

  return (
    <PasswordActionForm
      action={completePasswordResetAction}
      token={token}
      submitLabel="Reset password"
      pendingLabel="Updating password…"
    />
  );
}

export default function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  return (
    <AuthShell
      title="Reset password"
      subtitle="Enter a new password. All existing active sessions will be signed out."
    >
      <Suspense fallback={<div className="h-44 animate-pulse rounded-md bg-slate-100" />}>
        <ResetPasswordContent searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}
