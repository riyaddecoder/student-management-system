import { Suspense } from 'react';
import { AuthShell } from '@/components/auth/auth-shell';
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
    <AuthShell
      title="Change password"
      subtitle="Signed-in users can update their account password below."
    >
      <Suspense fallback={<div className="h-44 animate-pulse rounded-md bg-slate-100" />}>
        <ChangePasswordContent />
      </Suspense>
    </AuthShell>
  );
}
