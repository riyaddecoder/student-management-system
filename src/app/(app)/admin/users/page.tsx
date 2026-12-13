import { Suspense } from 'react';
import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import { requirePageUser } from '@/features/core-foundation/auth/dal';
import { listUsers } from '@/features/core-foundation/users/service';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { UsersTable } from '@/components/admin/users-table';

async function AdminUsersContent() {
  const actor = await requirePageUser();
  if (actor.role !== 'ADMIN') {
    return (
      <Card className="border-red-200">
        <CardHeader>
          <div className="flex items-center gap-2 text-red-700">
            <ShieldAlert className="h-5 w-5" />
            <CardTitle>403 — Access Denied</CardTitle>
          </div>
          <CardDescription>
            Registry Administrator permissions are required to manage users and onboarding links.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link
            href="/dashboard"
            className="inline-flex h-9 items-center rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-slate-900 hover:bg-slate-50"
          >
            Return to dashboard
          </Link>
        </CardContent>
      </Card>
    );
  }

  const users = await listUsers();
  const serialized = users.map((u) => ({
    ...u,
    createdAt: u.createdAt.toISOString(),
  }));

  return <UsersTable currentUserId={actor.id} users={serialized} />;
}

export default function AdminUsersPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Users &amp; Onboarding
        </h1>
        <p className="text-sm text-slate-600">
          Provision Staff and Admin accounts, send temporary setup or password reset links, and
          issue forced-change temporary passwords.
        </p>
      </div>

      <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-slate-200/70" />}>
        <AdminUsersContent />
      </Suspense>
    </div>
  );
}
