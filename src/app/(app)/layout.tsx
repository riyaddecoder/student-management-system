import { Suspense } from 'react';
import { AppShell } from '@/components/layout/app-shell';
import { requirePageUser } from '@/features/core-foundation/auth/dal';

async function AuthenticatedShell({ children }: { children: React.ReactNode }) {
  const user = await requirePageUser({ allowMustChangePassword: true });
  return <AppShell user={user}>{children}</AppShell>;
}

export default function AppGroupLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
          Loading workspace…
        </div>
      }
    >
      <AuthenticatedShell>{children}</AuthenticatedShell>
    </Suspense>
  );
}
