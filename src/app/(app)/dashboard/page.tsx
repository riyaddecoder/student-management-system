import { Suspense } from 'react';
import Link from 'next/link';
import { requirePageUser } from '@/features/core-foundation/auth/dal';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

const REGISTRY_MODULES = [
  {
    phase: 'Phase 1',
    title: 'Student Enrolment',
    description: 'Create and search student records with auto-generated SMS-YYYY-NNNN IDs.',
    roles: 'ADMIN',
  },
  {
    phase: 'Phase 2',
    title: 'Fees & Payments',
    description: 'Assign programme fees with due dates, record payments, and flag overdue balances.',
    roles: 'ADMIN',
  },
  {
    phase: 'Phase 3',
    title: 'Assessment Submission',
    description: 'Create assessments and collect PDF/DOCX submissions with late flagging.',
    roles: 'STAFF / STUDENT',
  },
  {
    phase: 'Phase 4',
    title: 'Marksheet & Results',
    description: 'Enter numeric grades, classify outcomes, and publish marksheets per student.',
    roles: 'STAFF / STUDENT',
  },
];

async function DashboardContent() {
  const user = await requirePageUser();

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Welcome back, {user.name}
          </h1>
          <p className="text-sm text-slate-600">
            Signed in as <span className="font-medium text-slate-900">{user.email}</span>
          </p>
        </div>
        <Badge variant="default" className="w-fit">
          Role: {user.role}
        </Badge>
      </div>

      {user.role === 'ADMIN' ? (
        <Card>
          <CardHeader>
            <CardTitle>Core Foundation Active</CardTitle>
            <CardDescription>
              Per-role authentication, invite/reset onboarding links, email delivery, and pluggable
              file storage are ready.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/admin/users"
              className="inline-flex h-9 items-center rounded-md bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-800"
            >
              Manage Users &amp; Onboarding
            </Link>
          </CardContent>
        </Card>
      ) : null}

      <section aria-labelledby="modules-heading" className="space-y-3">
        <h2 id="modules-heading" className="text-base font-semibold text-slate-900">
          Registry Workflow Modules
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {REGISTRY_MODULES.map((mod) => (
            <Card key={mod.phase}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="secondary">{mod.phase}</Badge>
                  <span className="text-xs font-medium text-slate-500">{mod.roles}</span>
                </div>
                <CardTitle className="pt-1 text-base">{mod.title}</CardTitle>
                <CardDescription>{mod.description}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<div className="h-48 animate-pulse rounded-xl bg-slate-200/70" />}>
      <DashboardContent />
    </Suspense>
  );
}
