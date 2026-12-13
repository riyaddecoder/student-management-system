import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/features/core-foundation/auth/dal';

async function HomeRedirect(): Promise<React.ReactNode> {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }
  redirect(user.mustChangePassword ? '/change-password' : '/dashboard');
  return null;
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
          Redirecting…
        </main>
      }
    >
      <HomeRedirect />
    </Suspense>
  );
}
