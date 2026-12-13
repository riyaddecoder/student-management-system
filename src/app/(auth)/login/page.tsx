import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { AuthShell } from '@/components/auth/auth-shell';
import { LoginForm } from '@/components/auth/login-form';
import { getCurrentUser } from '@/features/core-foundation/auth/dal';

async function LoginGate({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; setup?: string; reset?: string }>;
}) {
  const user = await getCurrentUser();
  if (user) {
    redirect(user.mustChangePassword ? '/change-password' : '/');
  }
  const params = await searchParams;
  const statusNotice =
    params.setup === 'complete'
      ? 'Account setup complete. Sign in with your new password.'
      : params.reset === 'complete'
        ? 'Password updated. Sign in with your new password.'
        : undefined;

  return <LoginForm nextPath={params.next} statusNotice={statusNotice} />;
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; setup?: string; reset?: string }>;
}) {
  return (
    <AuthShell
      title="Sign in"
      subtitle="Access Registry Administration, Academic Staff, or Student portals."
    >
      <Suspense fallback={<div className="h-52 animate-pulse rounded-md bg-slate-100" />}>
        <LoginGate searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}
