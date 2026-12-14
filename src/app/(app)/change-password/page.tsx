import { Suspense } from 'react';
import { PasswordActionForm } from '@/components/auth/password-action-form';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { requirePageUser } from '@/features/core-foundation/auth/dal';
import { changeOwnPasswordAction } from '@/features/core-foundation/users/actions';

async function ChangePasswordContent() {
  const user = await requirePageUser({ allowMustChangePassword: true });

  return (
    <Card className="max-w-lg">
      <CardHeader>
        <CardTitle>Change Password</CardTitle>
        <CardDescription>Update the password used to access your Registry account.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {user.mustChangePassword ? (
          <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            You signed in with a temporary password. Set a new personal password to unlock the
            workspace.
          </p>
        ) : null}

        <PasswordActionForm
          action={changeOwnPasswordAction}
          submitLabel="Update password"
          pendingLabel="Updating password…"
          showBackToLogin={false}
        />
      </CardContent>
    </Card>
  );
}

export default function ChangePasswordPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Account Security</h1>
        <p className="text-sm text-slate-600">Manage your sign-in credentials.</p>
      </div>

      <Suspense fallback={<div className="h-56 max-w-lg animate-pulse rounded-xl bg-slate-200/70" />}>
        <ChangePasswordContent />
      </Suspense>
    </div>
  );
}
