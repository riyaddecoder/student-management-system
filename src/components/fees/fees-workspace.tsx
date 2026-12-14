'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { CalendarClock, Pencil, Plus, RefreshCw, RotateCcw } from 'lucide-react';
import { syncMissingProgrammeFeesAction } from '@/features/fees-payments/actions';
import type { FeeLedgerStats } from '@/features/fees-payments/service';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ProgrammeFeeDialog, type ProgrammeFeePrefill } from './programme-fee-dialog';
import {
  formatCentsUsd,
  type ProgrammeOption,
  type SerializedProgrammeFee,
} from './types';

interface FeesWorkspaceProps {
  stats: FeeLedgerStats;
  programmeFees: SerializedProgrammeFee[];
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
  totalConfiguredCount: number;
  distinctYears: number[];
  programmes: ProgrammeOption[];
  initialFilters: {
    programmeId: string;
    academicYear: string;
  };
}

export function FeesWorkspace({
  stats,
  programmeFees,
  pagination,
  totalConfiguredCount,
  distinctYears,
  programmes,
  initialFilters,
}: FeesWorkspaceProps) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();

  const programmeId = initialFilters.programmeId;
  const academicYear = initialFilters.academicYear;

  const [feeDialogOpen, setFeeDialogOpen] = React.useState(false);
  const [feePrefill, setFeePrefill] = React.useState<ProgrammeFeePrefill | null>(null);
  const [syncing, setSyncing] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ ok: boolean; text: string } | null>(null);

  const hasFilters = Boolean(programmeId || academicYear);

  function navigateWithFilters(next: {
    programmeId: string;
    academicYear: string;
    page?: number;
  }) {
    const params = new URLSearchParams();
    if (next.programmeId) params.set('programmeId', next.programmeId);
    if (next.academicYear) params.set('academicYear', next.academicYear);
    if (next.page && next.page > 1) params.set('page', String(next.page));

    const qs = params.toString();
    startTransition(() => {
      router.replace(qs ? `/fees?${qs}` : '/fees');
    });
  }

  async function handleSyncMissing() {
    setSyncing(true);
    setFeedback(null);
    const res = await syncMissingProgrammeFeesAction();
    setSyncing(false);
    if (!res.ok) {
      setFeedback({ ok: false, text: res.error.message });
      return;
    }
    setFeedback({
      ok: true,
      text: `Assigned ${res.data.assignedCount} missing student ${res.data.assignedCount === 1 ? 'fee' : 'fees'}${res.data.skippedCount > 0 ? ` (${res.data.skippedCount} skipped — programme fee not configured)` : ''}.`,
    });
    router.refresh();
  }

  function openProgrammeFeeDialog(prefill: ProgrammeFeePrefill | null) {
    setFeePrefill(prefill);
    setFeeDialogOpen(true);
  }

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Configured Schedules
            </span>
            <CardTitle className="text-2xl tabular-nums">{totalConfiguredCount}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-500">
            Active programme &amp; cohort fee definitions
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Assigned Fees
            </span>
            <CardTitle className="text-2xl tabular-nums">
              {stats.assignedCount} / {stats.totalStudents}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-500">
            Students linked to a programme tuition schedule
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Awaiting Fee Assignment
            </span>
            <CardTitle className="text-2xl tabular-nums">{stats.unassignedCount}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-500">
            Students without an assigned fee record
          </CardContent>
        </Card>
      </div>

      {feedback ? (
        <div
          role={feedback.ok ? 'status' : 'alert'}
          className={`rounded-lg border px-3.5 py-2.5 text-sm ${
            feedback.ok
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {feedback.text}
        </div>
      ) : null}

      {/* Filter & Action Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          <Select
            aria-label="Filter programme fees by programme"
            value={programmeId}
            onChange={(e) =>
              navigateWithFilters({ programmeId: e.target.value, academicYear, page: 1 })
            }
            className="sm:w-56"
          >
            <option value="">All programmes</option>
            {programmes.map((prog) => (
              <option key={prog.id} value={prog.id}>
                {prog.code} — {prog.name}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Filter programme fees by academic year"
            value={academicYear}
            onChange={(e) =>
              navigateWithFilters({ programmeId, academicYear: e.target.value, page: 1 })
            }
            className="sm:w-40"
          >
            <option value="">All years</option>
            {distinctYears.map((yr) => (
              <option key={yr} value={String(yr)}>
                Cohort {yr}
              </option>
            ))}
          </Select>

          {hasFilters ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => navigateWithFilters({ programmeId: '', academicYear: '', page: 1 })}
              aria-label="Clear filters"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </Button>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 lg:justify-end">
          <span id="programme-fees-caption" className="text-xs text-slate-500">
            Showing {programmeFees.length} of {pagination.totalItems}{' '}
            {pagination.totalItems === 1 ? 'schedule' : 'schedules'}
          </span>
          {stats.unassignedCount > 0 ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={syncing}
              onClick={handleSyncMissing}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{syncing ? 'Assigning…' : 'Assign Missing Programme Fees'}</span>
            </Button>
          ) : null}
          <Button type="button" onClick={() => openProgrammeFeeDialog(null)}>
            <Plus className="h-4 w-4" />
            <span>Configure Programme Fee</span>
          </Button>
        </div>
      </div>

      {/* Programme Fee Schedules Table */}
      <TableContainer
        labelledBy="programme-fees-caption"
        className={isPending ? 'opacity-70 transition-opacity' : undefined}
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Programme Code</TableHead>
              <TableHead>Programme Name</TableHead>
              <TableHead>Academic Year</TableHead>
              <TableHead className="text-right">Fee Amount</TableHead>
              <TableHead>Payment Due Date</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {programmeFees.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-sm text-slate-500">
                  {hasFilters
                    ? 'No programme fee schedules match the selected filters.'
                    : 'No programme fees configured yet. Select Configure Programme Fee to add the first schedule.'}
                </TableCell>
              </TableRow>
            ) : (
              programmeFees.map((pf) => (
                <TableRow key={pf.id}>
                  <TableCell>
                    <Badge variant="secondary" className="font-mono">
                      {pf.programmeCode}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="font-medium text-slate-900">{pf.programmeName}</div>
                  </TableCell>
                  <TableCell>
                    <span className="text-sm text-slate-800">{pf.academicYear}</span>
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm font-semibold tabular-nums text-slate-900">
                    {formatCentsUsd(pf.amountCents)}
                  </TableCell>
                  <TableCell>
                    <span className="inline-flex items-center gap-1.5 text-sm text-slate-700">
                      <CalendarClock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                      {pf.dueDate}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-label={`Edit ${pf.programmeCode} ${pf.academicYear} fee`}
                      onClick={() =>
                        openProgrammeFeeDialog({
                          programmeId: pf.programmeId,
                          academicYear: pf.academicYear,
                          amountCents: pf.amountCents,
                          dueDate: pf.dueDate,
                        })
                      }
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
              type="button"
              variant="outline"
              size="sm"
              disabled={pagination.page <= 1}
              onClick={() =>
                navigateWithFilters({
                  programmeId,
                  academicYear,
                  page: pagination.page - 1,
                })
              }
            >
              Previous
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() =>
                navigateWithFilters({
                  programmeId,
                  academicYear,
                  page: pagination.page + 1,
                })
              }
            >
              Next
            </Button>
          </div>
        </div>
      ) : null}

      <ProgrammeFeeDialog
        open={feeDialogOpen}
        programmes={programmes}
        prefill={feePrefill}
        onClose={() => {
          setFeeDialogOpen(false);
          setFeePrefill(null);
        }}
      />
    </div>
  );
}
