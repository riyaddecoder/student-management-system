'use client';

import Link from 'next/link';
import { LogOut, KeyRound } from 'lucide-react';
import { logoutAction } from '@/features/core-foundation/auth/actions';
import type { AuthUser } from '@/features/core-foundation/contracts';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export function UserMenu({ user }: { user: AuthUser }) {
  return (
    <div className="flex items-center gap-3">
      <div className="hidden text-right sm:block">
        <p className="text-sm font-medium text-slate-900">{user.name}</p>
        <p className="text-xs text-slate-500">{user.email}</p>
      </div>
      <Badge variant="outline">{user.role}</Badge>
      <Link
        href="/change-password"
        title="Change password"
        className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
      >
        <KeyRound className="h-4 w-4" />
      </Link>
      <form action={logoutAction}>
        <Button type="submit" variant="outline" size="sm">
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign out</span>
        </Button>
      </form>
    </div>
  );
}
