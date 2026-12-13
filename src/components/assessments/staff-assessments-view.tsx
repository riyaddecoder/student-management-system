'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Download,
  Lock,
  Plus,
  Unlock,
} from 'lucide-react';
import { toggleAssessmentOpenAction } from '@/features/assessment-submission/actions';
import { formatFileSize } from '@/features/assessment-submission/domain';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
import { CreateAssessmentDialog } from './create-assessment-dialog';
import { formatUtcDateTime, type SerializedStaffAssessment } from './types';

export function StaffAssessmentsView({
  assessments,
}: {
  assessments: SerializedStaffAssessment[];
}) {
  const router = useRouter();
  const [createOpen, setCreateOpen] = React.useState(false);
  const [togglingId, setTogglingId] = React.useState<string | null>(null);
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

  const totalSubmissions = assessments.reduce((sum, a) => sum + a.submissions.length, 0);
  const totalLate = assessments.reduce(
    (sum, a) => sum + a.submissions.filter((s) => s.isLate).length,
    0
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-3 text-sm text-slate-600">
          <span>
            <strong className="text-slate-900">{assessments.length}</strong>{' '}
            {assessments.length === 1 ? 'assessment' : 'assessments'}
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
        <Button type="button" onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          <span>Create Assessment</span>
        </Button>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
        >
          {error}
        </div>
      ) : null}

      {assessments.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-slate-500">
            No assessments created yet. Select Create Assessment to publish the first coursework
            brief.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {assessments.map((assessment) => (
            <Card key={assessment.id}>
              <CardHeader className="pb-4">
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="secondary">{assessment.moduleCode}</Badge>
                      <span className="text-xs font-medium text-slate-500">
                        {assessment.moduleName}
                      </span>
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
                        {assessment.submissions.map((sub) => (
                          <TableRow key={sub.id}>
                            <TableCell>
                              <div className="font-mono text-xs font-semibold text-slate-900">
                                {sub.studentId}
                              </div>
                              <div className="text-sm font-medium text-slate-900">
                                {sub.studentName}
                              </div>
                              <div className="text-xs text-slate-500">{sub.programmeCode}</div>
                            </TableCell>
                            <TableCell>
                              <div className="font-medium text-slate-900">{sub.originalName}</div>
                              <div className="text-xs text-slate-500">
                                {formatFileSize(sub.sizeBytes)}
                              </div>
                            </TableCell>
                            <TableCell className="text-xs text-slate-700">
                              {formatUtcDateTime(sub.submittedAt)}
                            </TableCell>
                            <TableCell>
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
                            <TableCell className="text-right">
                              <a
                                href={`/api/files/${sub.storageKey}`}
                                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900 hover:bg-slate-50"
                              >
                                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Download</span>
                              </a>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <CreateAssessmentDialog open={createOpen} onClose={() => setCreateOpen(false)} />
    </div>
  );
}
