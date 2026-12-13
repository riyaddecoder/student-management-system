import { Suspense } from 'react';
import { PasswordActionForm } from '@/components/auth/password-action-form';
import { requirePageUser } from '@/features/core-foundation/auth/dal';
import { changeOwnPasswordAction } from '@/features/core-foundation/users/actions';

async function ChangePasswordContent() {
  const user = await requirePageUser({ allowMustChangePassword: true });

  return (
    <div className="space-y-4">
      {user.mustChangePassword ? (
        <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          You signed in with a temporary password. Please set a new personal password to continue.
        </p>
      ) : null}

      <PasswordActionForm
        action={changeOwnPasswordAction}
        submitLabel="Update password"
        pendingLabel="Updating password…"
      />
    </div>
  );
}

export default function ChangePasswordPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-12">
      <div className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-8 shadow-sm">
        <div className="mb-6 space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
            Student Management Registry
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
            Change password
          </h1>
          <p className="text-sm text-zinc-600">
            Signed-in users can set a new password below.
          </p>
        </div>

        <Suspense fallback={<div className="h-44 animate-pulse rounded-md bg-zinc-100" />}>
          <ChangePasswordContent />
        </Suspense>
      </div>
    </main>
  );
}
