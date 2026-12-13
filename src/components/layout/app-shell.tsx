'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BookOpenCheck,
  CreditCard,
  FileUp,
  GraduationCap,
  KeyRound,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { logoutAction } from '@/features/core-foundation/auth/actions';
import type { AuthUser, Role } from '@/features/core-foundation/contracts';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { MobileNavDrawer } from './mobile-nav-drawer';

interface NavItem {
  href: string;
  label: string;
  roles: readonly Role[];
  icon: 'overview' | 'enrolment' | 'fees' | 'assessments' | 'users' | 'security';
}

const PRIMARY_NAV: NavItem[] = [
  {
    href: '/',
    label: 'Overview',
    roles: ['ADMIN', 'STAFF', 'STUDENT'],
    icon: 'overview',
  },
  {
    href: '/enrolment',
    label: 'Student Enrolment',
    roles: ['ADMIN'],
    icon: 'enrolment',
  },
  {
    href: '/fees',
    label: 'Fees & Payments',
    roles: ['ADMIN'],
    icon: 'fees',
  },
  {
    href: '/assessments',
    label: 'Assessments',
    roles: ['STAFF', 'STUDENT'],
    icon: 'assessments',
  },
  {
    href: '/admin/users',
    label: 'Users & Access',
    roles: ['ADMIN'],
    icon: 'users',
  },
  {
    href: '/change-password',
    label: 'Account Security',
    roles: ['ADMIN', 'STAFF', 'STUDENT'],
    icon: 'security',
  },
];

const UPCOMING_MODULES = [
  { label: 'Marksheets', phase: 'P4', icon: BookOpenCheck },
];

function NavIcon({ icon }: { icon: NavItem['icon'] }) {
  if (icon === 'enrolment') return <GraduationCap className="h-4 w-4 shrink-0" />;
  if (icon === 'fees') return <CreditCard className="h-4 w-4 shrink-0" />;
  if (icon === 'assessments') return <FileUp className="h-4 w-4 shrink-0" />;
  if (icon === 'users') return <Users className="h-4 w-4 shrink-0" />;
  if (icon === 'security') return <KeyRound className="h-4 w-4 shrink-0" />;
  return <LayoutDashboard className="h-4 w-4 shrink-0" />;
}

function SidebarBody({
  user,
  pathname,
}: {
  user: AuthUser;
  pathname: string;
}) {
  const visibleItems = PRIMARY_NAV.filter((item) => item.roles.includes(user.role));

  return (
    <div className="flex h-full flex-col justify-between gap-6">
      <div className="space-y-6">
        <div className="space-y-1.5">
          <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Workspace
          </p>
          <ul className="space-y-1">
            {visibleItems.map((item) => {
              const active =
                item.href === '/'
                  ? pathname === '/'
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors',
                      active
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                    )}
                  >
                    <NavIcon icon={item.icon} />
                    <span>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="space-y-1.5">
          <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Registry Phases
          </p>
          <ul className="space-y-1">
            {UPCOMING_MODULES.map((mod) => {
              const Icon = mod.icon;
              return (
                <li
                  key={mod.phase}
                  className="flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs text-slate-500"
                >
                  <span className="flex items-center gap-2">
                    <Icon className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span>{mod.label}</span>
                  </span>
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                    {mod.phase}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <div className="space-y-3 border-t border-slate-200 pt-4">
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-sm font-medium text-slate-900">{user.name}</p>
            <Badge variant="outline" className="shrink-0 bg-white text-[10px]">
              {user.role}
            </Badge>
          </div>
          <p className="mt-0.5 truncate text-xs text-slate-500">{user.email}</p>
        </div>

        <form action={logoutAction}>
          <Button type="submit" variant="outline" size="sm" className="w-full justify-center">
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign out</span>
          </Button>
        </form>
      </div>
    </div>
  );
}

export function AppShell({
  user,
  children,
}: {
  user: AuthUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const drawerId = React.useId();

  const pageLabel = pathname.startsWith('/enrolment')
    ? 'Student Enrolment'
    : pathname.startsWith('/fees')
      ? 'Fees & Payments'
      : pathname.startsWith('/assessments')
        ? 'Assessment Submissions'
        : pathname.startsWith('/admin/users')
          ? 'Users & Onboarding'
          : pathname.startsWith('/change-password')
            ? 'Account Security'
            : 'Registry Overview';

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Persistent Desktop Left Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-slate-200 bg-white md:flex">
        <div className="flex h-14 items-center gap-2.5 border-b border-slate-200 px-5">
          <Link href="/" className="flex items-center gap-2.5 font-semibold text-slate-900">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div className="leading-tight">
              <span className="block text-sm font-semibold tracking-tight">Student Registry</span>
              <span className="block text-[11px] font-normal text-slate-500">
                Academic Operations
              </span>
            </div>
          </Link>
        </div>

        <nav aria-label="Primary sidebar navigation" className="flex-1 overflow-y-auto p-4">
          <SidebarBody user={user} pathname={pathname} />
        </nav>
      </aside>

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs sm:px-6">
          <div className="flex items-center gap-3">
            <MobileNavDrawer drawerId={drawerId}>
              <SidebarBody user={user} pathname={pathname} />
            </MobileNavDrawer>
            <div className="flex items-center gap-2 text-sm">
              <span className="font-medium text-slate-500">Registry</span>
              <span className="text-slate-300">/</span>
              <span className="font-semibold text-slate-900">{pageLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 md:hidden">
            <Badge variant="outline">{user.role}</Badge>
          </div>

          <div className="hidden items-center gap-3 md:flex">
            <span className="text-xs text-slate-500">
              Signed in as <strong className="font-medium text-slate-800">{user.name}</strong>
            </span>
            <Badge variant="secondary">{user.role}</Badge>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
