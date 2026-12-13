import { Suspense } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowRight, CheckCircle2, Lock, Mail, HardDrive } from 'lucide-react';
import type { Role } from '@/features/core-foundation/contracts';
import { requirePageUser } from '@/features/core-foundation/auth/dal';
import { formatCurrencyCents } from '@/features/fees-payments/domain';
import { listOverdueStudents } from '@/features/fees-payments/service';
import { getEnv } from '@/lib/env';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

const REGISTRY_MODULES: Array<{
  phase: string;
  title: string;
  description: string;
  roles: string;
  allowedRoles: readonly Role[];
  href?: string;
  active: boolean;
}> = [
  {
    phase: 'Phase 1',
    title: 'Student Enrolment',
    description: 'Create and search student records with auto-generated SMS-YYYY-NNNN IDs.',
    roles: 'ADMIN',
    allowedRoles: ['ADMIN'],
    href: '/enrolment',
    active: true,
  },
  {
    phase: 'Phase 2',
    title: 'Fees & Payments',
    description: 'Assign programme fees with due dates, record payments, and flag overdue balances.',
    roles: 'ADMIN',
    allowedRoles: ['ADMIN'],
    href: '/fees',
    active: true,
  },
  {
    phase: 'Phase 3',
    title: 'Assessment Submission',
    description: 'Create assessments and collect PDF/DOCX submissions with late flagging.',
    roles: 'STAFF / STUDENT',
    allowedRoles: ['STAFF', 'STUDENT'],
    href: '/assessments',
    active: true,
  },
  {
    phase: 'Phase 4',
    title: 'Marksheet & Results',
    description: 'Enter numeric grades, classify outcomes, and publish marksheets per student.',
    roles: 'STAFF / STUDENT',
    allowedRoles: ['STAFF', 'STUDENT'],
    href: '/marksheets',
    active: true,
  },
];

async function HomeContent() {
  const user = await requirePageUser();
  const env = getEnv();
  const overdueStudents = user.role === 'ADMIN' ? await listOverdueStudents() : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Registry Workspace
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Welcome back, {user.name}
          </h1>
          <p className="text-sm text-slate-600">
            Active session for <span className="font-medium text-slate-900">{user.email}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="default">Role: {user.role}</Badge>
          {user.role === 'ADMIN' ? (
            <>
              <Link
                href="/enrolment"
                className="inline-flex h-8 items-center gap-1.5 rounded-md bg-slate-900 px-3 text-xs font-medium text-white hover:bg-slate-800"
              >
                <span>Student Enrolment</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/fees"
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900 hover:bg-slate-50"
              >
                <span>Fees &amp; Payments</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/admin/users"
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900 hover:bg-slate-50"
              >
                <span>Users &amp; Onboarding</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/assessments"
                className="inline-flex h-8 items-center gap-1.5 rounded-md bg-slate-900 px-3 text-xs font-medium text-white hover:bg-slate-800"
              >
                <span>Assessments</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/marksheets"
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900 hover:bg-slate-50"
              >
                <span>Marksheets</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Phase 0 Operational Readiness Strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-medium uppercase tracking-wide">Authentication</span>
              <Lock className="h-4 w-4" />
            </div>
            <CardTitle className="flex items-center gap-2 text-base">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span>RBAC Enforced</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-600">
            Revocable PostgreSQL session with strict {user.role} route permissions.
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-medium uppercase tracking-wide">Email Adapter</span>
              <Mail className="h-4 w-4" />
            </div>
            <CardTitle className="text-base capitalize">{env.MAIL_PROVIDER} Provider</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-600">
            Switched via <code>MAIL_PROVIDER</code> for invite links, resets, and temp passwords.
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-medium uppercase tracking-wide">File Handler</span>
              <HardDrive className="h-4 w-4" />
            </div>
            <CardTitle className="text-base uppercase">{env.STORAGE_PROVIDER} Storage</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-600">
            Max {env.MAX_FILE_SIZE_MB} MB upload limit with PDF/DOCX magic-byte checks.
          </CardContent>
        </Card>
      </div>

      {user.role === 'ADMIN' ? (
        <section aria-labelledby="overdue-heading" className="space-y-3">
          {overdueStudents.length > 0 ? (
            <Card className="border-red-200 bg-red-50/40">
              <CardHeader className="pb-3">
                <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                  <div className="flex items-center gap-2 text-red-800">
                    <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <CardTitle id="overdue-heading" className="text-base">
                      Overdue Balances ({overdueStudents.length})
                    </CardTitle>
                  </div>
                  <Link
                    href="/fees?status=OVERDUE"
                    className="inline-flex items-center gap-1 text-xs font-medium text-red-800 hover:underline"
                  >
                    <span>Review overdue accounts</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
                <CardDescription className="text-red-700/90">
                  Students below have an outstanding tuition balance past their programme due date.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <TableContainer label="Overdue student fee balances">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Student</TableHead>
                        <TableHead>Programme</TableHead>
                        <TableHead>Due Date</TableHead>
                        <TableHead className="text-right">Outstanding</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {overdueStudents.map((item) => (
                        <TableRow key={item.studentFeeId}>
                          <TableCell>
                            <div className="font-mono text-xs font-semibold text-slate-900">
                              {item.studentId}
                            </div>
                            <div className="font-medium text-slate-900">{item.fullName}</div>
                          </TableCell>
                          <TableCell>
                            <div className="font-medium text-slate-800">{item.programmeCode}</div>
                            <div className="text-xs text-slate-500">{item.academicYear}</div>
                          </TableCell>
                          <TableCell>
                            <div className="text-xs text-slate-800">
                              {item.dueDate.toISOString().slice(0, 10)}
                            </div>
                            <div className="text-[11px] font-medium text-red-700">
                              {item.daysOverdue}d overdue
                            </div>
                          </TableCell>
                          <TableCell className="text-right font-mono text-xs font-semibold text-red-700 tabular-nums">
                            {formatCurrencyCents(item.outstandingCents)}
                          </TableCell>
                          <TableCell className="text-right">
                            <Link
                              href={`/fees?query=${encodeURIComponent(item.studentId)}`}
                              className="inline-flex h-8 items-center rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900 hover:bg-slate-50"
                            >
                              Open Ledger
                            </Link>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </CardContent>
            </Card>
          ) : (
            <Card className="border-emerald-200 bg-emerald-50/40">
              <CardHeader className="py-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <CardTitle id="overdue-heading" className="text-sm font-medium">
                      Overdue Balances: None
                    </CardTitle>
                  </div>
                  <Link
                    href="/fees"
                    className="inline-flex items-center gap-1 text-xs font-medium text-emerald-900 hover:underline"
                  >
                    <span>Open Fees &amp; Payments</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </CardHeader>
            </Card>
          )}
        </section>
      ) : null}

      <section aria-labelledby="modules-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 id="modules-heading" className="text-base font-semibold text-slate-900">
            Registry Workflow Roadmap
          </h2>
          <span className="text-xs text-slate-500">All 4 Registry Workflows Active</span>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {REGISTRY_MODULES.map((mod) => (
            <Card key={mod.phase}>
              <CardHeader className="pb-4">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant={mod.active ? 'success' : 'secondary'}>
                    {mod.phase}
                    {mod.active ? ' · Active' : ''}
                  </Badge>
                  <span className="text-xs font-medium text-slate-500">{mod.roles}</span>
                </div>
                <CardTitle className="pt-1.5 text-base">{mod.title}</CardTitle>
                <CardDescription>{mod.description}</CardDescription>
              </CardHeader>
              {mod.active && mod.href && mod.allowedRoles.includes(user.role) ? (
                <CardContent className="pt-0">
                  <Link
                    href={mod.href}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-900 hover:underline"
                  >
                    <span>Open {mod.title}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </CardContent>
              ) : null}
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-slate-200/70" />}>
      <HomeContent />
    </Suspense>
  );
}
