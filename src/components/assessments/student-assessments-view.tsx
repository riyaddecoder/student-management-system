'use client';

import * as React from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Download,
  FileText,
  Lock,
  Upload,
} from 'lucide-react';
import { formatFileSize } from '@/features/assessment-submission/domain';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { SubmitAssessmentDialog } from './submit-assessment-dialog';
import { formatUtcDateTime, type SerializedStudentAssessmentItem } from './types';

interface StudentAssessmentsViewProps {
  studentId: string;
  studentName: string;
  programmeCode: string;
  maxFileSizeMb: number;
  items: SerializedStudentAssessmentItem[];
}

export function StudentAssessmentsView({
  studentId,
  studentName,
  programmeCode,
  maxFileSizeMb,
  items,
}: StudentAssessmentsViewProps) {
  const [activeItem, setActiveItem] = React.useState<SerializedStudentAssessmentItem | null>(null);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="default" className="font-mono">
            {studentId}
          </Badge>
          <span className="font-medium text-slate-900">{studentName}</span>
          <span className="text-slate-400">·</span>
          <Badge variant="secondary">{programmeCode}</Badge>
        </div>
        <span className="text-xs text-slate-500">
          Accepted uploads: PDF or DOCX (max {maxFileSizeMb} MB)
        </span>
      </div>

      {items.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-slate-500">
            No coursework assessments have been published yet.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((item) => {
            const { assessment, submission, eligibility } = item;
            const isPastDueOpenFirst = eligibility.allowed && eligibility.isLate;

            return (
              <Card
                key={assessment.id}
                className={
                  submission?.isLate
                    ? 'border-red-200 bg-red-50/20'
                    : isPastDueOpenFirst
                      ? 'border-amber-200 bg-amber-50/20'
                      : undefined
                }
              >
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="secondary">{assessment.moduleCode}</Badge>
                      <span className="text-xs font-medium text-slate-500">
                        {assessment.moduleName}
                      </span>
                      <Badge variant="outline">
                        {assessment.programmeCode} · {assessment.academicYear}
                      </Badge>
                      {assessment.targetStudentId ? (
                        <Badge variant="warning">Individual Assignment</Badge>
                      ) : null}
                    </div>

                    {submission ? (
                      submission.isLate ? (
                        <Badge variant="destructive">
                          <AlertTriangle className="mr-1 h-3 w-3" aria-hidden="true" />
                          Submitted (Late)
                        </Badge>
                      ) : (
                        <Badge variant="success">
                          <CheckCircle2 className="mr-1 h-3 w-3" aria-hidden="true" />
                          Submitted (On Time)
                        </Badge>
                      )
                    ) : !assessment.isOpen ? (
                      <Badge variant="outline">Closed</Badge>
                    ) : isPastDueOpenFirst ? (
                      <Badge variant="warning">Past Due · Late Upload Accepted</Badge>
                    ) : (
                      <Badge variant="outline">Not Submitted</Badge>
                    )}
                  </div>

                  <CardTitle className="pt-1 text-base">{assessment.title}</CardTitle>
                  <CardDescription className="flex items-center gap-1.5">
                    <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Due {formatUtcDateTime(assessment.deadline)}</span>
                  </CardDescription>
                </CardHeader>

                <CardContent className="space-y-4">
                  {submission ? (
                    <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs">
                      <div className="flex min-w-0 flex-1 items-center gap-2">
                        <FileText className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                        <div className="min-w-0 flex-1">
                          <div
                            title={submission.originalName}
                            className="truncate font-medium text-slate-900"
                          >
                            {submission.originalName}
                          </div>
                          <div className="text-slate-500">
                            {formatFileSize(submission.sizeBytes)} · Uploaded{' '}
                            {formatUtcDateTime(submission.submittedAt)}
                          </div>
                        </div>
                      </div>
                      <a
                        href={`/api/files/${submission.storageKey}`}
                        className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 font-medium text-slate-900 hover:bg-slate-50"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Download</span>
                      </a>
                    </div>
                  ) : null}

                  <div className="flex items-center justify-between gap-3">
                    {eligibility.allowed ? (
                      <Button
                        type="button"
                        variant={submission ? 'outline' : 'default'}
                        size="sm"
                        onClick={() => setActiveItem(item)}
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>
                          {submission
                            ? 'Resubmit File'
                            : isPastDueOpenFirst
                              ? 'Upload Late Submission'
                              : 'Upload Submission'}
                        </span>
                      </Button>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
                        <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{eligibility.message}</span>
                      </span>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <SubmitAssessmentDialog
        open={activeItem !== null}
        item={activeItem}
        maxFileSizeMb={maxFileSizeMb}
        onClose={() => setActiveItem(null)}
      />
    </div>
  );
}
