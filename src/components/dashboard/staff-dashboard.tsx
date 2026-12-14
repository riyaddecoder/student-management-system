import Link from 'next/link';
import { ArrowRight, BookOpenCheck, CalendarClock, CheckCircle2, ClipboardCheck } from 'lucide-react';
import type { StaffDashboardData } from '@/features/dashboard/service';
import { formatUtcDateTime } from '@/components/assessments/types';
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

export function StaffDashboard({ data }: { data: StaffDashboardData }) {
  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-medium uppercase tracking-wide">
                Assessments Remaining
              </span>
              <CalendarClock className="h-4 w-4" aria-hidden="true" />
            </div>
            <CardTitle className="text-2xl tabular-nums">
              {data.assessmentsRemainingCount}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between text-xs text-slate-600">
            <span>{data.totalOpenAssessmentsCount} total open assessments</span>
            <Link href="/assessments" className="font-medium text-slate-900 hover:underline">
              Manage
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-medium uppercase tracking-wide">Pending Grading</span>
              <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
            </div>
            <CardTitle className="text-2xl tabular-nums">{data.pendingGradingCount}</CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between text-xs text-slate-600">
            <span>Submitted files awaiting marks</span>
            <Link href="/marksheets" className="font-medium text-slate-900 hover:underline">
              Grade
            </Link>
          </CardContent>
        </Card>

        <Card
          className={
            data.unpublishedMarksheetsCount > 0 ? 'border-amber-200 bg-amber-50/30' : undefined
          }
        >
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-medium uppercase tracking-wide">
                Unpublished Marksheets
              </span>
              <BookOpenCheck className="h-4 w-4 text-amber-700" aria-hidden="true" />
            </div>
            <CardTitle className="text-2xl tabular-nums">
              {data.unpublishedMarksheetsCount}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between text-xs text-slate-600">
            <span>Students awaiting publication</span>
            <Link href="/marksheets" className="font-medium text-slate-900 hover:underline">
              Publish
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-medium uppercase tracking-wide">
                Published Marksheets
              </span>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            </div>
            <CardTitle className="text-2xl tabular-nums">
              {data.publishedMarksheetsCount} / {data.totalStudentsCount}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between text-xs text-slate-600">
            <span>Visible to students</span>
            <Link href="/marksheets" className="font-medium text-slate-900 hover:underline">
              View
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Staff Queues */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">Remaining Open Assessments</CardTitle>
                <CardDescription>
                  Upcoming deadlines currently accepting student submissions.
                </CardDescription>
              </div>
              <Link
                href="/assessments"
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-900 hover:underline"
              >
                <span>All assessments</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {data.upcomingAssessments.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-500">
                No upcoming open assessments remaining.
              </p>
            ) : (
              <TableContainer label="Upcoming open assessments">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Assessment</TableHead>
                      <TableHead>Deadline</TableHead>
                      <TableHead className="text-right">Progress</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.upcomingAssessments.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant="secondary">{item.moduleCode}</Badge>
                            <Badge variant="outline">
                              {item.programmeCode} · {item.academicYear}
                            </Badge>
                            {item.targetStudentLabel ? (
                              <Badge variant="warning">{item.targetStudentLabel}</Badge>
                            ) : null}
                          </div>
                          <div className="mt-1 font-medium text-slate-900">{item.title}</div>
                        </TableCell>
                        <TableCell className="text-xs text-slate-700">
                          {formatUtcDateTime(item.deadline.toISOString())}
                        </TableCell>
                        <TableCell className="text-right text-xs text-slate-700">
                          <div>{item.submissionsCount} submitted</div>
                          <div className="text-slate-500">{item.gradedCount} graded</div>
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
                <CardTitle className="text-base">Unpublished Marksheets</CardTitle>
                <CardDescription>
                  Students whose marksheets are currently withheld or pending release.
                </CardDescription>
              </div>
              <Link
                href="/marksheets"
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-900 hover:underline"
              >
                <span>Release marksheets</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {data.unpublishedStudents.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-500">
                All student marksheets are currently published.
              </p>
            ) : (
              <TableContainer label="Students with unpublished marksheets">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student</TableHead>
                      <TableHead>Programme</TableHead>
                      <TableHead className="text-right">Graded</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.unpublishedStudents.map((student) => (
                      <TableRow key={student.id}>
                        <TableCell>
                          <div className="font-mono text-xs font-semibold text-slate-900">
                            {student.studentId}
                          </div>
                          <div className="font-medium text-slate-900">{student.fullName}</div>
                        </TableCell>
                        <TableCell className="text-xs font-medium text-slate-700">
                          {student.programmeCode}
                        </TableCell>
                        <TableCell className="text-right text-xs text-slate-700">
                          {student.gradedCount} graded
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
