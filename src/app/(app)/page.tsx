import { Suspense } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { requirePageUser } from '@/features/core-foundation/auth/dal';
import {
  getAdminDashboardData,
  getStaffDashboardData,
  getStudentDashboardData,
} from '@/features/dashboard/service';
import { AdminDashboard } from '@/components/dashboard/admin-dashboard';
import { StaffDashboard } from '@/components/dashboard/staff-dashboard';
import { StudentDashboard } from '@/components/dashboard/student-dashboard';
import { Badge } from '@/components/ui/badge';

async function HomeContent() {
  const user = await requirePageUser();

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Registry Dashboard
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Welcome back, {user.name}
          </h1>
          <p className="text-sm text-slate-600">{user.email}</p>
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
                <span>Users &amp; Access</span>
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

      {user.role === 'ADMIN' ? (
        <AdminDashboard data={await getAdminDashboardData()} />
      ) : user.role === 'STAFF' ? (
        <StaffDashboard data={await getStaffDashboardData()} />
      ) : (
        <StudentDashboard data={await getStudentDashboardData(user.id)} />
      )}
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
