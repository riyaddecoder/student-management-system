'use client';

import * as React from 'react';
import { Search } from 'lucide-react';
import type { Role } from '@/features/core-foundation/contracts';
import { Badge } from '@/components/ui/badge';
import { Input, Select } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { CreateUserDialog } from './create-user-dialog';
import { UserOnboardingActions } from './user-onboarding-actions';

export interface SerializedUserRow {
  id: string;
  email: string;
  name: string;
  role: Role;
  isActive: boolean;
  mustChangePassword: boolean;
  hasPassword: boolean;
  createdAt: string;
}

export function UsersTable({
  currentUserId,
  users,
}: {
  currentUserId: string;
  users: SerializedUserRow[];
}) {
  const [query, setQuery] = React.useState('');
  const [roleFilter, setRoleFilter] = React.useState<'ALL' | Role>('ALL');

  const filtered = React.useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return users.filter((user) => {
      if (roleFilter !== 'ALL' && user.role !== roleFilter) {
        return false;
      }
      if (!normalized) {
        return true;
      }
      return (
        user.name.toLowerCase().includes(normalized) ||
        user.email.toLowerCase().includes(normalized)
      );
    });
  }, [users, query, roleFilter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:max-w-xs">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <Input
              type="search"
              aria-label="Search users by name or email"
              placeholder="Search name or email…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select
            aria-label="Filter users by role"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as 'ALL' | Role)}
            className="sm:w-40"
          >
            <option value="ALL">All roles</option>
            <option value="ADMIN">ADMIN</option>
            <option value="STAFF">STAFF</option>
            <option value="STUDENT">STUDENT</option>
          </Select>
          <span id="users-table-caption" className="text-xs text-slate-500">
            Showing {filtered.length} of {users.length} accounts
          </span>
        </div>
        <CreateUserDialog />
      </div>

      <TableContainer labelledBy="users-table-caption">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>User</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="py-8 text-center text-sm text-slate-500">
                  No accounts match your current search or role filter.
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((user) => (
                <TableRow key={user.id}>
                  <TableCell>
                    <div className="font-medium text-slate-900">{user.name}</div>
                    <div className="text-xs text-slate-500">{user.email}</div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{user.role}</Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1.5">
                      <Badge variant={user.isActive ? 'success' : 'destructive'}>
                        {user.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                      {!user.hasPassword ? <Badge variant="warning">Pending setup</Badge> : null}
                      {user.mustChangePassword ? (
                        <Badge variant="warning">Temp password</Badge>
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell>
                    <UserOnboardingActions
                      userId={user.id}
                      userEmail={user.email}
                      isSelf={user.id === currentUserId}
                      isActive={user.isActive}
                      hasPassword={user.hasPassword}
                    />
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>
    </div>
  );
}
