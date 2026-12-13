'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Pencil, RotateCcw, Search, UserPlus } from 'lucide-react';
import type { EnrolmentStatus } from '@/features/student-enrolment/contracts';
import { ENROLMENT_STATUSES } from '@/features/student-enrolment/schemas';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
import { StudentFormDialog } from './student-form-dialog';
import {
  STATUS_BADGE_VARIANT,
  STATUS_LABELS,
  type ProgrammeOption,
  type SerializedStudentRow,
} from './types';

interface EnrolmentWorkspaceProps {
  students: SerializedStudentRow[];
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
  programmes: ProgrammeOption[];
  initialFilters: {
    query: string;
    programmeId: string;
    status: '' | EnrolmentStatus;
  };
}

export function EnrolmentWorkspace({
  students,
  pagination,
  programmes,
  initialFilters,
}: EnrolmentWorkspaceProps) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();

  const [query, setQuery] = React.useState(initialFilters.query);

  const [dialogState, setDialogState] = React.useState<
    { mode: 'create' } | { mode: 'edit'; student: SerializedStudentRow } | null
  >(null);

  const programmeId = initialFilters.programmeId;
  const status = initialFilters.status;

  function navigateWithFilters(next: {
    query: string;
    programmeId: string;
    status: '' | EnrolmentStatus;
    page?: number;
  }) {
    const params = new URLSearchParams();
    if (next.query.trim()) params.set('query', next.query.trim());
    if (next.programmeId) params.set('programmeId', next.programmeId);
    if (next.status) params.set('status', next.status);
    if (next.page && next.page > 1) params.set('page', String(next.page));

    const qs = params.toString();
    startTransition(() => {
      router.replace(qs ? `/enrolment?${qs}` : '/enrolment');
    });
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    navigateWithFilters({ query, programmeId, status, page: 1 });
  }

  function handleClearFilters() {
    setQuery('');
    navigateWithFilters({ query: '', programmeId: '', status: '', page: 1 });
  }

  const hasFilters = Boolean(query.trim() || programmeId || status);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <form
          onSubmit={handleSearchSubmit}
          className="flex flex-1 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center"
        >
          <div className="relative flex-1 sm:min-w-60 sm:max-w-xs">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <Input
              type="search"
              aria-label="Search students by name, Student ID, or email"
              placeholder="Search name, SMS-ID, email…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-9"
            />
          </div>

          <Select
            aria-label="Filter students by programme"
            value={programmeId}
            onChange={(e) => {
              navigateWithFilters({ query, programmeId: e.target.value, status, page: 1 });
            }}
            className="sm:w-52"
          >
            <option value="">All programmes</option>
            {programmes.map((prog) => (
              <option key={prog.id} value={prog.id}>
                {prog.code} — {prog.name}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Filter students by enrolment status"
            value={status}
            onChange={(e) => {
              navigateWithFilters({
                query,
                programmeId,
                status: e.target.value as '' | EnrolmentStatus,
                page: 1,
              });
            }}
            className="sm:w-44"
          >
            <option value="">All statuses</option>
            {ENROLMENT_STATUSES.map((st) => (
              <option key={st} value={st}>
                {STATUS_LABELS[st]}
              </option>
            ))}
          </Select>

          <div className="flex items-center gap-2">
            <Button type="submit" variant="outline" size="sm">
              Search
            </Button>
            {hasFilters ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleClearFilters}
                aria-label="Clear filters"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </Button>
            ) : null}
          </div>
        </form>

        <div className="flex items-center justify-between gap-3 lg:justify-end">
          <span id="enrolment-table-caption" className="text-xs text-slate-500">
            {pagination.totalItems} {pagination.totalItems === 1 ? 'student' : 'students'}
          </span>
          <Button onClick={() => setDialogState({ mode: 'create' })}>
            <UserPlus className="h-4 w-4" />
            <span>Enrol Student</span>
          </Button>
        </div>
      </div>

      <TableContainer
        labelledBy="enrolment-table-caption"
        className={isPending ? 'opacity-70 transition-opacity' : undefined}
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Student ID</TableHead>
              <TableHead>Student</TableHead>
              <TableHead>Programme</TableHead>
              <TableHead>Cohort</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {students.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-sm text-slate-500">
                  {hasFilters
                    ? 'No students match the selected search or filter criteria.'
                    : 'No students enrolled yet. Select Enrol Student to add the first record.'}
                </TableCell>
              </TableRow>
            ) : (
              students.map((student) => (
                <TableRow key={student.id}>
                  <TableCell>
                    <span className="font-mono text-xs font-semibold text-slate-900">
                      {student.studentId}
                    </span>
                  </TableCell>
                  <TableCell>
                    <div className="font-medium text-slate-900">{student.fullName}</div>
                    <div className="text-xs text-slate-500">{student.email}</div>
                  </TableCell>
                  <TableCell>
                    <div className="font-medium text-slate-800">{student.programmeCode}</div>
                    <div className="text-xs text-slate-500">{student.programmeName}</div>
                  </TableCell>
                  <TableCell>
                    <div className="text-sm text-slate-800">{student.academicYear}</div>
                    <div className="text-xs text-slate-500">DOB {student.dateOfBirth}</div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={STATUS_BADGE_VARIANT[student.status]}>
                      {STATUS_LABELS[student.status]}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setDialogState({ mode: 'edit', student })}
                      aria-label={`Edit ${student.studentId}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {pagination.totalPages > 1 ? (
        <div className="flex items-center justify-between text-xs text-slate-600">
          <span>
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={pagination.page <= 1}
              onClick={() =>
                navigateWithFilters({
                  query,
                  programmeId,
                  status,
                  page: pagination.page - 1,
                })
              }
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() =>
                navigateWithFilters({
                  query,
                  programmeId,
                  status,
                  page: pagination.page + 1,
                })
              }
            >
              Next
            </Button>
          </div>
        </div>
      ) : null}

      <StudentFormDialog
        open={dialogState !== null}
        mode={dialogState?.mode ?? 'create'}
        student={dialogState?.mode === 'edit' ? dialogState.student : null}
        programmes={programmes}
        onClose={() => setDialogState(null)}
      />
    </div>
  );
}
