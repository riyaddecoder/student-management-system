'use client';

import type { Role } from '@/features/core-foundation/contracts';
import { Badge } from '@/components/ui/badge';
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
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <p id="users-table-caption" className="text-sm text-slate-600">
          {users.length} {users.length === 1 ? 'account' : 'accounts'} registered
        </p>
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
            {users.map((user) => (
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
                    {!user.hasPassword ? (
                      <Badge variant="warning">Pending setup</Badge>
                    ) : null}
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
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </div>
  );
}
