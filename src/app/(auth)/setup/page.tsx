import { Suspense } from 'react';
import Link from 'next/link';
import { AuthShell } from '@/components/auth/auth-shell';
import { PasswordActionForm } from '@/components/auth/password-action-form';
import { completeSetupAction } from '@/features/core-foundation/users/actions';

async function SetupContent({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  if (!token) {
    return (
      <div className="space-y-4">
        <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          Setup token is missing or invalid. Please ask your Registry Administrator for a fresh
          invite link.
        </p>
        <Link
          href="/login"
          className="inline-block text-sm font-medium text-slate-900 underline underline-offset-4"
        >
          Go to sign in
        </Link>
      </div>
    );
  }

  return (
    <PasswordActionForm
      action={completeSetupAction}
      token={token}
      submitLabel="Complete account setup"
      pendingLabel="Activating account…"
    />
  );
}

export default function SetupPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  return (
    <AuthShell
      title="Set up your password"
      subtitle="Choose a personal password to activate your Registry account."
    >
      <Suspense fallback={<div className="h-44 animate-pulse rounded-md bg-slate-100" />}>
        <SetupContent searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}
