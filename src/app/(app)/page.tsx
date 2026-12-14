import { Suspense } from 'react';
import { requirePageUser } from '@/features/core-foundation/auth/dal';
import {
  getAdminDashboardData,
  getStaffDashboardData,
  getStudentDashboardData,
} from '@/features/dashboard/service';
import { AdminDashboard } from '@/components/dashboard/admin-dashboard';
import { StaffDashboard } from '@/components/dashboard/staff-dashboard';
import { StudentDashboard } from '@/components/dashboard/student-dashboard';

async function HomeContent() {
  const user = await requirePageUser();

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 pb-5">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Registry Dashboard
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Welcome back, {user.name}
          </h1>
          <p className="text-sm text-slate-600">{user.email}</p>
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
