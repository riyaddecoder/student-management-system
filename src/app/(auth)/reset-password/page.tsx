import { Suspense } from 'react';
import Link from 'next/link';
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
        <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          Reset token is missing or invalid. Request a new password reset link below.
        </p>
        <Link
          href="/forgot-password"
          className="inline-block text-sm font-medium text-zinc-900 underline underline-offset-4"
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
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-12">
      <div className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-8 shadow-sm">
        <div className="mb-6 space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
            Student Management Registry
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
            Reset password
          </h1>
          <p className="text-sm text-zinc-600">
            Enter a new password. All existing sessions will be signed out.
          </p>
        </div>

        <Suspense fallback={<div className="h-44 animate-pulse rounded-md bg-zinc-100" />}>
          <ResetPasswordContent searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}
