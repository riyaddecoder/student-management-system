import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  GraduationCap,
  Hourglass,
} from 'lucide-react';
import type { AdminDashboardData } from '@/features/dashboard/service';
import { formatCurrencyCents } from '@/features/fees-payments/domain';
import {
  FEE_STATUS_BADGE_VARIANT,
  FEE_STATUS_LABELS,
} from '@/components/fees/types';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

export function AdminDashboard({ data }: { data: AdminDashboardData }) {
  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-medium uppercase tracking-wide">Total Students</span>
              <GraduationCap className="h-4 w-4" aria-hidden="true" />
            </div>
            <CardTitle className="text-2xl tabular-nums">{data.totalStudents}</CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between text-xs text-slate-600">
            <span>
              {data.enrolledStudents} enrolled · {data.activeProgrammes} programmes
            </span>
            <Link href="/enrolment" className="font-medium text-slate-900 hover:underline">
              View
            </Link>
          </CardContent>
        </Card>

        <Card className={data.overdueCount > 0 ? 'border-red-200 bg-red-50/40' : undefined}>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Overdue Balance
              </span>
              <AlertTriangle
                className={`h-4 w-4 ${data.overdueCount > 0 ? 'text-red-600' : 'text-slate-400'}`}
                aria-hidden="true"
              />
            </div>
            <CardTitle
              className={`text-2xl tabular-nums ${data.overdueCount > 0 ? 'text-red-700' : ''}`}
            >
              {formatCurrencyCents(data.overdueBalanceCents)}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between text-xs text-slate-600">
            <span>
              {data.overdueCount} {data.overdueCount === 1 ? 'account' : 'accounts'} overdue
            </span>
            <Link
              href="/payments?status=OVERDUE"
              className="font-medium text-slate-900 hover:underline"
            >
              Review
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-medium uppercase tracking-wide">Fees Remaining</span>
              <CreditCard className="h-4 w-4" aria-hidden="true" />
            </div>
            <CardTitle className="text-2xl tabular-nums">
              {formatCurrencyCents(data.totalOutstandingCents)}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between text-xs text-slate-600">
            <span>
              {data.feesRemainingCount}{' '}
              {data.feesRemainingCount === 1 ? 'student owes' : 'students owe'} balance
            </span>
            <Link href="/payments" className="font-medium text-slate-900 hover:underline">
              Ledger
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-medium uppercase tracking-wide">Awaiting Fees</span>
              <Hourglass className="h-4 w-4" aria-hidden="true" />
            </div>
            <CardTitle className="text-2xl tabular-nums">{data.awaitingFeesCount}</CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between text-xs text-slate-600">
            <span>Without assigned fee record</span>
            <Link
              href="/payments?status=UNASSIGNED"
              className="font-medium text-slate-900 hover:underline"
            >
              Assign
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Overdue Balances Alert */}
      <section aria-labelledby="overdue-heading">
        {data.overdueStudents.length > 0 ? (
          <Card className="border-red-200 bg-red-50/40">
            <CardHeader className="pb-3">
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <div className="flex items-center gap-2 text-red-800">
                  <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <CardTitle id="overdue-heading" className="text-base">
                    Overdue Balances ({data.overdueStudents.length})
                  </CardTitle>
                </div>
                <Link
                  href="/payments?status=OVERDUE"
                  className="inline-flex items-center gap-1 text-xs font-medium text-red-800 hover:underline"
                >
                  <span>Review overdue accounts</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <CardDescription className="text-red-700/90">
                Students below have an outstanding tuition balance past their programme due date.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <TableContainer label="Overdue student fee balances">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student</TableHead>
                      <TableHead>Programme</TableHead>
                      <TableHead>Due Date</TableHead>
                      <TableHead className="text-right">Outstanding</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.overdueStudents.map((item) => (
                      <TableRow key={item.studentFeeId}>
                        <TableCell>
                          <div className="font-mono text-xs font-semibold text-slate-900">
                            {item.studentId}
                          </div>
                          <div className="font-medium text-slate-900">{item.fullName}</div>
                        </TableCell>
                        <TableCell>
                          <div className="font-medium text-slate-800">{item.programmeCode}</div>
                          <div className="text-xs text-slate-500">{item.academicYear}</div>
                        </TableCell>
                        <TableCell>
                          <div className="text-xs text-slate-800">
                            {item.dueDate.toISOString().slice(0, 10)}
                          </div>
                          <div className="text-[11px] font-medium text-red-700">
                            {item.daysOverdue}d overdue
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs font-semibold text-red-700 tabular-nums">
                          {formatCurrencyCents(item.outstandingCents)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Link
                            href={`/payments?query=${encodeURIComponent(item.studentId)}`}
                            className="inline-flex h-8 items-center rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900 hover:bg-slate-50"
                          >
                            Open Ledger
                          </Link>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </CardContent>
          </Card>
        ) : (
          <Card className="border-emerald-200 bg-emerald-50/40">
            <CardHeader className="py-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <CardTitle id="overdue-heading" className="text-sm font-medium">
                    Overdue Balances: None
                  </CardTitle>
                </div>
                <Link
                  href="/payments"
                  className="inline-flex items-center gap-1 text-xs font-medium text-emerald-900 hover:underline"
                >
                  <span>Open Payments</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </CardHeader>
          </Card>
        )}
      </section>

      {/* Two Operational Queues: Fees Remaining (Last 5) & Awaiting Fee Assignment */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">Fees Remaining (Last 5)</CardTitle>
                <CardDescription>
                  Most recent students with an open tuition balance.
                </CardDescription>
              </div>
              <Link
                href="/payments"
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-900 hover:underline"
              >
                <span>All ledgers</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {data.feesRemainingLast5.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-500">
                No students currently have a remaining balance.
              </p>
            ) : (
              <TableContainer label="Last 5 students with remaining fees">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Remaining</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.feesRemainingLast5.map((row) => (
                      <TableRow key={row.studentRecordId}>
                        <TableCell>
                          <div className="font-mono text-xs font-semibold text-slate-900">
                            {row.studentId}
                          </div>
                          <div className="font-medium text-slate-900">{row.fullName}</div>
                          <div className="text-xs text-slate-500">{row.programmeCode}</div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={FEE_STATUS_BADGE_VARIANT[row.status]}>
                            {FEE_STATUS_LABELS[row.status]}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right font-mono text-xs font-semibold tabular-nums text-slate-900">
                          {formatCurrencyCents(row.outstandingCents)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Link
                            href={`/payments?query=${encodeURIComponent(row.studentId)}`}
                            className="inline-flex h-8 items-center rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-900 hover:bg-slate-50"
                          >
                            Pay
                          </Link>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">Awaiting Fee Assignment</CardTitle>
                <CardDescription>
                  Enrolled students not yet linked to a fee schedule.
                </CardDescription>
              </div>
              <Link
                href="/payments?status=UNASSIGNED"
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-900 hover:underline"
              >
                <span>Assign fees</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {data.awaitingFeesStudents.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-500">
                All students have a fee obligation assigned.
              </p>
            ) : (
              <TableContainer label="Students awaiting fee assignment">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student</TableHead>
                      <TableHead>Programme</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.awaitingFeesStudents.map((row) => (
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
                        <TableCell className="text-right">
                          <Link
                            href={
                              row.hasProgrammeFeeConfigured
                                ? `/payments?query=${encodeURIComponent(row.studentId)}`
                                : '/fees'
                            }
                            className="inline-flex h-8 items-center rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-900 hover:bg-slate-50"
                          >
                            {row.hasProgrammeFeeConfigured ? 'Assign' : 'Set Fee'}
                          </Link>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
