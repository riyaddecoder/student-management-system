'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangle, CreditCard, RotateCcw, Search } from 'lucide-react';
import { assignStudentFeeAction } from '@/features/fees-payments/actions';
import type { FeeFilterStatus } from '@/features/fees-payments/schemas';
import type { FeeLedgerStats } from '@/features/fees-payments/service';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
import { RecordPaymentDialog } from './record-payment-dialog';
import {
  FEE_STATUS_BADGE_VARIANT,
  FEE_STATUS_LABELS,
  formatCentsUsd,
  type ProgrammeOption,
  type SerializedLedgerRow,
  type SerializedTransactionLedgerRow,
} from './types';

interface PaymentsWorkspaceProps {
  ledgers: SerializedLedgerRow[];
  pagination: {
    page: number;
    pageSize: number;
    totalItems: number;
    totalPages: number;
  };
  stats: FeeLedgerStats;
  transactions: SerializedTransactionLedgerRow[];
  totalCollectedCents: number;
  programmes: ProgrammeOption[];
  initialFilters: {
    query: string;
    programmeId: string;
    status: '' | FeeFilterStatus;
  };
}

export function PaymentsWorkspace({
  ledgers,
  pagination,
  stats,
  transactions,
  totalCollectedCents,
  programmes,
  initialFilters,
}: PaymentsWorkspaceProps) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();

  const [query, setQuery] = React.useState(initialFilters.query);
  const programmeId = initialFilters.programmeId;
  const status = initialFilters.status;

  const [activeLedger, setActiveLedger] = React.useState<SerializedLedgerRow | null>(null);
  const [assigningId, setAssigningId] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<{ ok: boolean; text: string } | null>(null);

  async function handleAssignFee(studentRecordId: string) {
    setAssigningId(studentRecordId);
    setFeedback(null);
    const res = await assignStudentFeeAction({ studentRecordId });
    setAssigningId(null);
    if (!res.ok) {
      setFeedback({ ok: false, text: res.error.message });
      return;
    }
    setFeedback({ ok: true, text: 'Programme fee assigned to student.' });
    router.refresh();
  }

  function navigateWithFilters(next: {
    query: string;
    programmeId: string;
    status: '' | FeeFilterStatus;
    page?: number;
  }) {
    const params = new URLSearchParams();
    if (next.query.trim()) params.set('query', next.query.trim());
    if (next.programmeId) params.set('programmeId', next.programmeId);
    if (next.status) params.set('status', next.status);
    if (next.page && next.page > 1) params.set('page', String(next.page));

    const qs = params.toString();
    startTransition(() => {
      router.replace(qs ? `/payments?${qs}` : '/payments');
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
    <div className="space-y-6">
      {/* KPI Summary Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Total Outstanding
            </span>
            <CardTitle className="text-2xl tabular-nums">
              {formatCentsUsd(stats.totalOutstandingCents)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-500">
            Real-time balance across {stats.assignedCount} assigned{' '}
            {stats.assignedCount === 1 ? 'fee' : 'fees'}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Total Collected
            </span>
            <CardTitle className="text-2xl tabular-nums text-emerald-700">
              {formatCentsUsd(totalCollectedCents)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-500">
            Cumulative posted payment transactions
          </CardContent>
        </Card>

        <Card className={stats.overdueCount > 0 ? 'border-red-200 bg-red-50/40' : undefined}>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Overdue Accounts
              </span>
              {stats.overdueCount > 0 ? (
                <AlertTriangle className="h-4 w-4 text-red-600" aria-hidden="true" />
              ) : null}
            </div>
            <CardTitle
              className={`text-2xl tabular-nums ${stats.overdueCount > 0 ? 'text-red-700' : ''}`}
            >
              {stats.overdueCount}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-600">
            Students with unpaid balance past due date
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Assigned Ledgers
            </span>
            <CardTitle className="text-2xl tabular-nums">
              {stats.assignedCount} / {stats.totalStudents}
            </CardTitle>
          </CardHeader>
            <CardContent className="text-xs text-slate-500">
            {stats.unassignedCount > 0 ? (
              <Link href="/payments?status=UNASSIGNED" className="font-medium text-slate-900 hover:underline">
                {stats.unassignedCount} awaiting fee assignment
              </Link>
            ) : (
              'All enrolled students assigned'
            )}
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

      {/* Filter Toolbar */}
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
              aria-label="Search payments by student name, Student ID, or reference"
              placeholder="Search student, SMS-ID, ref…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-9"
            />
          </div>

          <Select
            aria-label="Filter payments by programme"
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
            aria-label="Filter payments by balance status"
            value={status}
            onChange={(e) => {
              navigateWithFilters({
                query,
                programmeId,
                status: e.target.value as '' | FeeFilterStatus,
                page: 1,
              });
            }}
            className="sm:w-44"
          >
            <option value="">All statuses</option>
            <option value="OVERDUE">Overdue</option>
            <option value="UNPAID">Unpaid</option>
            <option value="PARTIAL">Partial</option>
            <option value="PAID">Paid</option>
            <option value="UNASSIGNED">Unassigned</option>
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

        <span id="payments-ledger-caption" className="text-xs text-slate-500">
          Showing {ledgers.length} of {pagination.totalItems} students
        </span>
      </div>

      {/* Student Fee Balance Ledger Table */}
      <TableContainer
        labelledBy="payments-ledger-caption"
        className={isPending ? 'opacity-70 transition-opacity' : undefined}
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Student</TableHead>
              <TableHead>Programme</TableHead>
              <TableHead className="text-right">Assigned Fee</TableHead>
              <TableHead className="text-right">Paid</TableHead>
              <TableHead className="text-right">Outstanding</TableHead>
              <TableHead>Due Date</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {ledgers.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="py-10 text-center text-sm text-slate-500">
                  No student payment ledgers match the selected filters.
                </TableCell>
              </TableRow>
            ) : (
              ledgers.map((row) => {
                const sf = row.studentFee;
                return (
                  <TableRow key={row.studentRecordId}>
                    <TableCell>
                      <div className="font-mono text-xs font-semibold text-slate-900">
                        {row.studentId}
                      </div>
                      <div className="font-medium text-slate-900">{row.fullName}</div>
                    </TableCell>
                    <TableCell>
                      <div className="font-medium text-slate-800">{row.programmeCode}</div>
                      <div className="text-xs text-slate-500">Cohort {row.academicYear}</div>
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs tabular-nums">
                      {sf ? formatCentsUsd(sf.assignedAmountCents) : '—'}
                    </TableCell>
                    <TableCell className="text-right font-mono text-xs tabular-nums text-emerald-700">
                      {sf ? formatCentsUsd(sf.paidCents) : '—'}
                    </TableCell>
                    <TableCell
                      className={`text-right font-mono text-xs font-semibold tabular-nums ${
                        sf?.status === 'OVERDUE' ? 'text-red-700' : 'text-slate-900'
                      }`}
                    >
                      {sf ? formatCentsUsd(sf.outstandingCents) : '—'}
                    </TableCell>
                    <TableCell>
                      {sf ? (
                        <div>
                          <div className="text-xs text-slate-800">{sf.dueDate}</div>
                          {sf.daysOverdue > 0 ? (
                            <div className="text-[11px] font-medium text-red-700">
                              {sf.daysOverdue}d overdue
                            </div>
                          ) : null}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Not assigned</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {sf ? (
                        <Badge variant={FEE_STATUS_BADGE_VARIANT[sf.status]}>
                          {FEE_STATUS_LABELS[sf.status]}
                        </Badge>
                      ) : (
                        <Badge variant="outline">Unassigned</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {sf ? (
                        <Button
                          type="button"
                          variant={sf.outstandingCents > 0 ? 'default' : 'outline'}
                          size="sm"
                          onClick={() => setActiveLedger(row)}
                          aria-label={`Manage payments for ${row.studentId}`}
                        >
                          <CreditCard className="h-3.5 w-3.5" />
                          <span>
                            {sf.outstandingCents > 0
                              ? 'Record Payment'
                              : `Payments (${sf.payments.length})`}
                          </span>
                        </Button>
                      ) : row.configuredProgrammeFee ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={assigningId === row.studentRecordId}
                          onClick={() => handleAssignFee(row.studentRecordId)}
                        >
                          <span>
                            {assigningId === row.studentRecordId
                              ? 'Assigning…'
                              : `Assign Fee (${formatCentsUsd(row.configuredProgrammeFee.amountCents)})`}
                          </span>
                        </Button>
                      ) : (
                        <Link
                          href="/fees"
                          className="inline-flex h-8 items-center rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900 hover:bg-slate-50"
                        >
                          Set Programme Fee
                        </Link>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })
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
              type="button"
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

      {/* Recent Payment Transactions Ledger */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Recent Payment Transactions</CardTitle>
          <CardDescription>
            Posted tuition payment transactions with reference numbers and recording officer.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {transactions.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-500">
              No payment transactions recorded matching current filters.
            </p>
          ) : (
            <TableContainer label="Recent payment transactions">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Reference</TableHead>
                    <TableHead>Payment Date</TableHead>
                    <TableHead>Student</TableHead>
                    <TableHead>Programme</TableHead>
                    <TableHead>Notes</TableHead>
                    <TableHead>Recorded By</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {transactions.map((tx) => (
                    <TableRow key={tx.id}>
                      <TableCell className="font-mono text-xs font-semibold text-slate-900">
                        {tx.referenceNumber}
                      </TableCell>
                      <TableCell className="text-xs text-slate-700">{tx.paymentDate}</TableCell>
                      <TableCell>
                        <div className="font-mono text-xs font-semibold text-slate-900">
                          {tx.studentId}
                        </div>
                        <div className="text-xs text-slate-700">{tx.fullName}</div>
                      </TableCell>
                      <TableCell>
                        <span className="text-xs font-medium text-slate-800">
                          {tx.programmeCode}
                        </span>
                      </TableCell>
                      <TableCell className="max-w-xs truncate text-xs text-slate-600">
                        {tx.notes ?? '—'}
                      </TableCell>
                      <TableCell className="text-xs text-slate-600">
                        {tx.recordedByName ?? 'System'}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs font-semibold tabular-nums text-emerald-700">
                        {formatCentsUsd(tx.amountCents)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </CardContent>
      </Card>

      <RecordPaymentDialog
        open={activeLedger !== null}
        ledger={activeLedger}
        onClose={() => setActiveLedger(null)}
      />
    </div>
  );
}
