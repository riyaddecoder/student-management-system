import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  BookOpenCheck,
  CalendarClock,
  CheckCircle2,
  CreditCard,
} from 'lucide-react';
import type { StudentDashboardData } from '@/features/dashboard/service';
import { formatCurrencyCents } from '@/features/fees-payments/domain';
import { formatUtcDateTime } from '@/components/assessments/types';
import { FEE_STATUS_BADGE_VARIANT, FEE_STATUS_LABELS } from '@/components/fees/types';
import {
  CLASSIFICATION_BADGE_VARIANT,
  CLASSIFICATION_LABELS,
} from '@/components/marksheets/types';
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

export function StudentDashboard({ data }: { data: StudentDashboardData }) {
  const { student, dueFees, marksheetSummary } = data;

  return (
    <div className="space-y-6">
      {/* Student Profile Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="default" className="font-mono">
            {student.studentId}
          </Badge>
          <span className="font-medium text-slate-900">{student.programmeCode}</span>
          <span className="text-slate-400">·</span>
          <span className="text-slate-600">{student.programmeName}</span>
        </div>
        <span className="text-xs text-slate-500">Cohort {student.academicYear}</span>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card
          className={
            dueFees?.status === 'OVERDUE' ? 'border-red-200 bg-red-50/40' : undefined
          }
        >
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-medium uppercase tracking-wide">Due Fees</span>
              <CreditCard className="h-4 w-4" aria-hidden="true" />
            </div>
            <CardTitle
              className={`text-2xl tabular-nums ${
                dueFees?.status === 'OVERDUE' ? 'text-red-700' : ''
              }`}
            >
              {dueFees ? formatCurrencyCents(dueFees.outstandingCents) : 'Not Assigned'}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between gap-2 text-xs text-slate-600">
            {dueFees ? (
              <>
                <span>Due {dueFees.dueDate.toISOString().slice(0, 10)}</span>
                <Badge variant={FEE_STATUS_BADGE_VARIANT[dueFees.status]}>
                  {FEE_STATUS_LABELS[dueFees.status]}
                </Badge>
              </>
            ) : (
              <span>No tuition fee assigned yet</span>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-medium uppercase tracking-wide">Total Courses</span>
              <BookOpen className="h-4 w-4" aria-hidden="true" />
            </div>
            <CardTitle className="text-2xl tabular-nums">{data.totalCoursesCount}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-slate-600">
            Active modules under {student.programmeCode}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-medium uppercase tracking-wide">
                Upcoming Assessments
              </span>
              <CalendarClock className="h-4 w-4" aria-hidden="true" />
            </div>
            <CardTitle className="text-2xl tabular-nums">
              {data.upcomingAssessmentsCount}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between text-xs text-slate-600">
            <span>{data.pendingUploadsCount} awaiting submission</span>
            <Link href="/assessments" className="font-medium text-slate-900 hover:underline">
              Submit
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-medium uppercase tracking-wide">Marksheet Status</span>
              <BookOpenCheck className="h-4 w-4" aria-hidden="true" />
            </div>
            <CardTitle className="text-lg">
              {marksheetSummary.published ? 'Published' : 'Pending Release'}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between text-xs text-slate-600">
            {marksheetSummary.published && marksheetSummary.overallClassification ? (
              <Badge variant={CLASSIFICATION_BADGE_VARIANT[marksheetSummary.overallClassification]}>
                {CLASSIFICATION_LABELS[marksheetSummary.overallClassification]}
              </Badge>
            ) : (
              <span>Awaiting Staff publication</span>
            )}
            <Link href="/marksheets" className="font-medium text-slate-900 hover:underline">
              View
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Upcoming Assessments + Tuition Summary */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">Upcoming Assessments</CardTitle>
                <CardDescription>
                  Open coursework deadlines and your current submission status.
                </CardDescription>
              </div>
              <Link
                href="/assessments"
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-900 hover:underline"
              >
                <span>Open Assessments</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {data.upcomingAssessments.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-500">
                No upcoming assessments at the moment.
              </p>
            ) : (
              <TableContainer label="Upcoming assessments">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Assessment</TableHead>
                      <TableHead>Deadline</TableHead>
                      <TableHead className="text-right">Submission</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.upcomingAssessments.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Badge variant="secondary">{item.moduleCode}</Badge>
                            <span className="text-xs text-slate-500">{item.moduleName}</span>
                          </div>
                          <div className="mt-1 font-medium text-slate-900">{item.title}</div>
                        </TableCell>
                        <TableCell className="text-xs text-slate-700">
                          {formatUtcDateTime(item.deadline.toISOString())}
                        </TableCell>
                        <TableCell className="text-right">
                          {item.submitted ? (
                            <Badge variant="success">
                              <CheckCircle2 className="mr-1 h-3 w-3" aria-hidden="true" />
                              Submitted
                            </Badge>
                          ) : (
                            <Badge variant="outline">Pending Upload</Badge>
                          )}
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
            <CardTitle className="text-base">My Tuition Fee</CardTitle>
            <CardDescription>Summary for {student.programmeCode}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {dueFees ? (
              <>
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <span className="text-slate-600">Assigned Tuition</span>
                  <span className="font-mono font-medium text-slate-900">
                    {formatCurrencyCents(dueFees.assignedAmountCents)}
                  </span>
                </div>
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <span className="text-slate-600">Total Paid</span>
                  <span className="font-mono font-medium text-emerald-700">
                    {formatCurrencyCents(dueFees.paidCents)}
                  </span>
                </div>
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <span className="text-slate-600">Remaining Due</span>
                  <span
                    className={`font-mono font-semibold ${
                      dueFees.status === 'OVERDUE' ? 'text-red-700' : 'text-slate-900'
                    }`}
                  >
                    {formatCurrencyCents(dueFees.outstandingCents)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Payment Due Date</span>
                  <span>{dueFees.dueDate.toISOString().slice(0, 10)}</span>
                </div>
              </>
            ) : (
              <p className="rounded-lg border border-dashed border-slate-200 px-3 py-6 text-center text-xs text-slate-500">
                No tuition fee has been assigned to your record yet.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
