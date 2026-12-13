'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, ShieldCheck, Users } from 'lucide-react';
import type { AuthUser, Role } from '@/features/core-foundation/contracts';
import { cn } from '@/lib/utils';
import { UserMenu } from './user-menu';

interface NavItem {
  href: string;
  label: string;
  roles: readonly Role[];
  icon: 'dashboard' | 'users';
}

const NAV_ITEMS: NavItem[] = [
  {
    href: '/dashboard',
    label: 'Overview',
    roles: ['ADMIN', 'STAFF', 'STUDENT'],
    icon: 'dashboard',
  },
  {
    href: '/admin/users',
    label: 'Users & Access',
    roles: ['ADMIN'],
    icon: 'users',
  },
];

function NavIcon({ icon }: { icon: NavItem['icon'] }) {
  return icon === 'users' ? (
    <Users className="h-4 w-4 shrink-0" />
  ) : (
    <LayoutDashboard className="h-4 w-4 shrink-0" />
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
  const visibleItems = NAV_ITEMS.filter((item) => item.roles.includes(user.role));

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link href="/dashboard" className="flex items-center gap-2.5 font-semibold text-slate-900">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <span className="tracking-tight">Student Registry</span>
          </Link>
          <UserMenu user={user} />
        </div>
      </header>

      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 md:flex-row">
        <aside className="w-full shrink-0 md:w-56">
          <nav aria-label="Main navigation" className="flex flex-row gap-1 md:flex-col">
            {visibleItems.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                    active
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-700 hover:bg-slate-200/60 hover:text-slate-900'
                  )}
                >
                  <NavIcon icon={item.icon} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </aside>

        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
