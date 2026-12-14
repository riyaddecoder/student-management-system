'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { CalendarClock, Plus, RefreshCw } from 'lucide-react';
import { syncMissingProgrammeFeesAction } from '@/features/fees-payments/actions';
import type { FeeLedgerStats } from '@/features/fees-payments/service';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ProgrammeFeeDialog, type ProgrammeFeePrefill } from './programme-fee-dialog';
import {
  formatCentsUsd,
  type ProgrammeOption,
  type SerializedProgrammeFee,
} from './types';

interface FeesWorkspaceProps {
  stats: FeeLedgerStats;
  programmeFees: SerializedProgrammeFee[];
  programmes: ProgrammeOption[];
}

export function FeesWorkspace({ stats, programmeFees, programmes }: FeesWorkspaceProps) {
  const router = useRouter();

  const [feeDialogOpen, setFeeDialogOpen] = React.useState(false);
  const [feePrefill, setFeePrefill] = React.useState<ProgrammeFeePrefill | null>(null);
  const [syncing, setSyncing] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ ok: boolean; text: string } | null>(null);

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
            <CardTitle className="text-2xl tabular-nums">{programmeFees.length}</CardTitle>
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

      {/* Programme Fee Schedules */}
      <section aria-labelledby="programme-fees-heading" className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 id="programme-fees-heading" className="text-base font-semibold text-slate-900">
              Programme Fee Schedules
            </h2>
            <p className="text-xs text-slate-500">
              Configure fee amounts and payment due dates per programme and academic year.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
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
            <Button type="button" size="sm" onClick={() => openProgrammeFeeDialog(null)}>
              <Plus className="h-3.5 w-3.5" />
              <span>Configure Programme Fee</span>
            </Button>
          </div>
        </div>

        {programmeFees.length === 0 ? (
          <Card>
            <CardContent className="py-6 text-center text-sm text-slate-500">
              No programme fees configured yet.
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {programmeFees.map((pf) => (
              <div
                key={pf.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary">{pf.programmeCode}</Badge>
                    <span className="text-xs font-medium text-slate-500">{pf.academicYear}</span>
                  </div>
                  <p className="truncate text-sm font-medium text-slate-900">{pf.programmeName}</p>
                  <div className="flex items-center gap-3 text-xs text-slate-600">
                    <span className="font-semibold text-slate-900">
                      {formatCentsUsd(pf.amountCents)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <CalendarClock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                      Due {pf.dueDate}
                    </span>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    openProgrammeFeeDialog({
                      programmeId: pf.programmeId,
                      academicYear: pf.academicYear,
                      amountCents: pf.amountCents,
                      dueDate: pf.dueDate,
                    })
                  }
                >
                  Edit
                </Button>
              </div>
            ))}
          </div>
        )}
      </section>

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
