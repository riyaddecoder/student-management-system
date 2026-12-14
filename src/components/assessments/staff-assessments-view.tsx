'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Download,
  FileText,
  Lock,
  Plus,
  Unlock,
} from 'lucide-react';
import { toggleAssessmentOpenAction } from '@/features/assessment-submission/actions';
import { formatFileSize } from '@/features/assessment-submission/domain';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
import { CreateAssessmentDialog } from './create-assessment-dialog';
import {
  formatUtcDateTime,
  type AssessmentProgrammeOption,
  type AssessmentStudentOption,
  type SerializedStaffAssessment,
} from './types';

export function StaffAssessmentsView({
  assessments,
  programmes,
  students,
}: {
  assessments: SerializedStaffAssessment[];
  programmes: AssessmentProgrammeOption[];
  students: AssessmentStudentOption[];
}) {
  const router = useRouter();
  const [createOpen, setCreateOpen] = React.useState(false);
  const [togglingId, setTogglingId] = React.useState<string | null>(null);
  const [filterProgrammeId, setFilterProgrammeId] = React.useState('');
  const [filterYear, setFilterYear] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);

  async function handleToggleOpen(assessment: SerializedStaffAssessment) {
    setTogglingId(assessment.id);
    setError(null);
    const res = await toggleAssessmentOpenAction({
      assessmentId: assessment.id,
      isOpen: !assessment.isOpen,
    });
    setTogglingId(null);

    if (!res.ok) {
      setError(res.error.message);
      return;
    }

    router.refresh();
  }

  const distinctYears = Array.from(new Set(assessments.map((a) => a.academicYear))).sort(
    (a, b) => b - a
  );
  const filteredAssessments = assessments.filter((a) => {
    if (filterProgrammeId && a.programmeId !== filterProgrammeId) return false;
    if (filterYear && String(a.academicYear) !== filterYear) return false;
    return true;
  });

  const totalSubmissions = filteredAssessments.reduce((sum, a) => sum + a.submissions.length, 0);
  const totalLate = filteredAssessments.reduce(
    (sum, a) => sum + a.submissions.filter((s) => s.isLate).length,
    0
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center">
        <div className="flex flex-wrap items-center gap-3 text-sm text-slate-600">
          <span>
            <strong className="text-slate-900">{filteredAssessments.length}</strong>{' '}
            {filteredAssessments.length === 1 ? 'assessment' : 'assessments'}
          </span>
          <span className="text-slate-300">·</span>
          <span>
            <strong className="text-slate-900">{totalSubmissions}</strong> total submissions
          </span>
          {totalLate > 0 ? (
            <>
              <span className="text-slate-300">·</span>
              <span className="inline-flex items-center gap-1 font-medium text-red-700">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                {totalLate} late
              </span>
            </>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            aria-label="Filter assessments by programme"
            value={filterProgrammeId}
            onChange={(e) => setFilterProgrammeId(e.target.value)}
            className="w-44"
          >
            <option value="">All programmes</option>
            {programmes.map((p) => (
              <option key={p.id} value={p.id}>
                {p.code} — {p.name}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Filter assessments by academic year"
            value={filterYear}
            onChange={(e) => setFilterYear(e.target.value)}
            className="w-36"
          >
            <option value="">All years</option>
            {distinctYears.map((yr) => (
              <option key={yr} value={String(yr)}>
                Cohort {yr}
              </option>
            ))}
          </Select>
          <Button type="button" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            <span>Create Assessment</span>
          </Button>
        </div>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
        >
          {error}
        </div>
      ) : null}

      {filteredAssessments.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-slate-500">
            {assessments.length === 0
              ? 'No assessments created yet. Select Create Assessment to publish the first coursework brief.'
              : 'No assessments match the selected programme or academic year filter.'}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredAssessments.map((assessment) => (
            <Card key={assessment.id}>
              <CardHeader className="pb-4">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="secondary">{assessment.moduleCode}</Badge>
                      <span className="text-xs font-medium text-slate-500">
                        {assessment.moduleName}
                      </span>
                      <Badge variant="outline">
                        {assessment.programmeCode} · {assessment.academicYear}
                      </Badge>
                      {assessment.targetStudentStudentId ? (
                        <Badge variant="warning">
                          Student: {assessment.targetStudentStudentId}
                        </Badge>
                      ) : null}
                      <Badge variant={assessment.isOpen ? 'success' : 'outline'}>
                        {assessment.isOpen ? 'Open' : 'Closed'}
                      </Badge>
                    </div>
                    <CardTitle className="text-lg">{assessment.title}</CardTitle>
                    <CardDescription className="flex flex-wrap items-center gap-3">
                      <span className="inline-flex items-center gap-1">
                        <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                        Deadline: {formatUtcDateTime(assessment.deadline)}
                      </span>
                      <span>
                        · {assessment.submissions.length}{' '}
                        {assessment.submissions.length === 1 ? 'submission' : 'submissions'}
                      </span>
                    </CardDescription>
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={togglingId === assessment.id}
                    onClick={() => handleToggleOpen(assessment)}
                  >
                    {assessment.isOpen ? (
                      <>
                        <Lock className="h-3.5 w-3.5" />
                        <span>Close Submissions</span>
                      </>
                    ) : (
                      <>
                        <Unlock className="h-3.5 w-3.5" />
                        <span>Reopen Submissions</span>
                      </>
                    )}
                  </Button>
                </div>
              </CardHeader>

              <CardContent>
                {assessment.submissions.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-500">
                    No student submissions uploaded yet.
                  </p>
                ) : (
                  <TableContainer label={`Submissions for ${assessment.title}`}>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Student</TableHead>
                          <TableHead>File</TableHead>
                          <TableHead>Submitted At</TableHead>
                          <TableHead>Timeliness</TableHead>
                          <TableHead className="text-right">Download</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {assessment.submissions.map((sub) => {
                          const extLabel = sub.originalName.toLowerCase().endsWith('.docx')
                            ? 'DOCX'
                            : 'PDF';
                          return (
                            <TableRow key={sub.id}>
                              <TableCell className="whitespace-nowrap">
                                <div className="font-mono text-xs font-semibold text-slate-900">
                                  {sub.studentId}
                                </div>
                                <div className="text-sm font-medium text-slate-900">
                                  {sub.studentName}
                                </div>
                                <div className="text-xs text-slate-500">{sub.programmeCode}</div>
                              </TableCell>
                              <TableCell>
                                <div className="flex max-w-[16rem] items-center gap-2.5 sm:max-w-[20rem]">
                                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-600">
                                    <FileText className="h-4 w-4" aria-hidden="true" />
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <div
                                      title={sub.originalName}
                                      className="truncate text-sm font-medium text-slate-900"
                                    >
                                      {sub.originalName}
                                    </div>
                                    <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                                      <span className="font-mono text-[10px] font-semibold uppercase text-slate-600">
                                        {extLabel}
                                      </span>
                                      <span>·</span>
                                      <span>{formatFileSize(sub.sizeBytes)}</span>
                                    </div>
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell className="whitespace-nowrap text-xs text-slate-700">
                                {formatUtcDateTime(sub.submittedAt)}
                              </TableCell>
                              <TableCell className="whitespace-nowrap">
                                {sub.isLate ? (
                                  <Badge variant="destructive">
                                    <AlertTriangle className="mr-1 h-3 w-3" aria-hidden="true" />
                                    Late Submission
                                  </Badge>
                                ) : (
                                  <Badge variant="success">
                                    <CheckCircle2 className="mr-1 h-3 w-3" aria-hidden="true" />
                                    On Time
                                  </Badge>
                                )}
                              </TableCell>
                              <TableCell className="whitespace-nowrap text-right">
                                <a
                                  href={`/api/files/${sub.storageKey}`}
                                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900 hover:bg-slate-50"
                                >
                                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Download</span>
                                </a>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </TableContainer>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <CreateAssessmentDialog
        open={createOpen}
        programmes={programmes}
        students={students}
        onClose={() => setCreateOpen(false)}
      />
    </div>
  );
}
