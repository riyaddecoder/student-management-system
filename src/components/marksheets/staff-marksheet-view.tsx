'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Eye, EyeOff, Save, Send } from 'lucide-react';
import { isStudentEligibleForAssessment } from '@/features/assessment-submission/domain';
import { classifyScore } from '@/features/marksheet-results/domain';
import {
  publishAllResultsAction,
  setStudentPublishStatusAction,
  upsertGradeAction,
} from '@/features/marksheet-results/actions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label, Select } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  CLASSIFICATION_BADGE_VARIANT,
  CLASSIFICATION_LABELS,
  type SerializedStaffMarksheetWorkbench,
} from './types';

export function StaffMarksheetView({
  workbench,
}: {
  workbench: SerializedStaffMarksheetWorkbench;
}) {
  const router = useRouter();
  const [selectedAssessmentId, setSelectedAssessmentId] = React.useState(
    workbench.assessments[0]?.id ?? ''
  );
  const [scoreDrafts, setScoreDrafts] = React.useState<Record<string, string>>({});
  const [busyKey, setBusyKey] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<{ ok: boolean; text: string } | null>(null);

  const gradeByPair = new Map(
    workbench.grades.map((g) => [`${g.assessmentId}:${g.studentRecordId}`, g])
  );
  const submissionByPair = new Map(
    workbench.submissions.map((s) => [`${s.assessmentId}:${s.studentRecordId}`, s])
  );

  const selectedAssessment =
    workbench.assessments.find((a) => a.id === selectedAssessmentId) ??
    workbench.assessments[0] ??
    null;

  const eligibleStudents = selectedAssessment
    ? workbench.students.filter((student) =>
        isStudentEligibleForAssessment(student, selectedAssessment)
      )
    : [];

  async function handleSaveGrade(assessmentId: string, studentRecordId: string) {
    const key = `${assessmentId}:${studentRecordId}`;
    const existingGrade = gradeByPair.get(key);
    const rawValue = scoreDrafts[key] ?? (existingGrade ? String(existingGrade.score) : '');

    setBusyKey(`grade-${key}`);
    setFeedback(null);
    const res = await upsertGradeAction({
      assessmentId,
      studentRecordId,
      score: rawValue,
    });
    setBusyKey(null);

    if (!res.ok) {
      setFeedback({ ok: false, text: res.error.message });
      return;
    }

    setFeedback({
      ok: true,
      text: `Saved grade ${res.data.score} (${CLASSIFICATION_LABELS[res.data.classification as keyof typeof CLASSIFICATION_LABELS] ?? res.data.classification}).`,
    });
    router.refresh();
  }

  async function handlePublishAll() {
    setBusyKey('publish-all');
    setFeedback(null);
    const res = await publishAllResultsAction();
    setBusyKey(null);

    if (!res.ok) {
      setFeedback({ ok: false, text: res.error.message });
      return;
    }

    setFeedback({
      ok: true,
      text: `Published marksheets for all ${res.data.publishedCount} students.`,
    });
    router.refresh();
  }

  async function handleToggleStudentPublish(studentRecordId: string, nextPublished: boolean) {
    setBusyKey(`pub-${studentRecordId}`);
    setFeedback(null);
    const res = await setStudentPublishStatusAction({
      studentRecordId,
      isPublished: nextPublished,
    });
    setBusyKey(null);

    if (!res.ok) {
      setFeedback({ ok: false, text: res.error.message });
      return;
    }

    setFeedback({
      ok: true,
      text: nextPublished
        ? 'Student marksheet published.'
        : 'Student marksheet withheld from student portal.',
    });
    router.refresh();
  }

  const publishedCount = workbench.students.filter((s) => s.isPublished).length;

  return (
    <div className="space-y-6">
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

      {/* Section 1: Assessment Grading */}
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <CardTitle>Assessment Grading Sheet</CardTitle>
              <CardDescription>
                Enter numeric grades (0–100). Classifications apply automatically: Pass ≥ 40, Merit
                ≥ 60, Distinction ≥ 70.
              </CardDescription>
            </div>
            {workbench.assessments.length > 0 ? (
              <div className="w-full space-y-1 sm:w-80">
                <Label htmlFor="marksheet-assessment-select">Selected assessment</Label>
                <Select
                  id="marksheet-assessment-select"
                  value={selectedAssessment?.id ?? ''}
                  onChange={(e) => setSelectedAssessmentId(e.target.value)}
                >
                  {workbench.assessments.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.moduleCode} — {a.title} ({a.programmeCode} · {a.academicYear}
                      {a.targetStudentStudentId ? ` · ${a.targetStudentStudentId}` : ''})
                    </option>
                  ))}
                </Select>
              </div>
            ) : null}
          </div>
        </CardHeader>
        <CardContent>
          {!selectedAssessment || eligibleStudents.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500">
              {!selectedAssessment
                ? 'No assessments found yet. Create assessments in the Assessments module first.'
                : `No student records enrolled in ${selectedAssessment.programmeCode} (${selectedAssessment.academicYear}) match this assessment.`}
            </p>
          ) : (
            <TableContainer label={`Grades for ${selectedAssessment.title}`}>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Submission</TableHead>
                    <TableHead>Numeric Grade (0–100)</TableHead>
                    <TableHead>Classification</TableHead>
                    <TableHead className="text-right">Save</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {eligibleStudents.map((student) => {
                    const pairKey = `${selectedAssessment.id}:${student.id}`;
                    const savedGrade = gradeByPair.get(pairKey);
                    const sub = submissionByPair.get(pairKey);
                    const draft =
                      scoreDrafts[pairKey] ?? (savedGrade ? String(savedGrade.score) : '');

                    const parsedNum = Number(draft);
                    const hasValidPreview =
                      draft.trim() !== '' &&
                      Number.isFinite(parsedNum) &&
                      parsedNum >= 0 &&
                      parsedNum <= 100;
                    const previewClass = hasValidPreview
                      ? classifyScore(parsedNum)
                      : savedGrade?.classification ?? null;

                    return (
                      <TableRow key={student.id}>
                        <TableCell>
                          <div className="font-mono text-xs font-semibold text-slate-900">
                            {student.studentId}
                          </div>
                          <div className="font-medium text-slate-900">{student.fullName}</div>
                          <div className="text-xs text-slate-500">{student.programmeCode}</div>
                        </TableCell>
                        <TableCell>
                          {sub ? (
                            sub.isLate ? (
                              <Badge variant="warning">Submitted (Late)</Badge>
                            ) : (
                              <Badge variant="success">Submitted (On Time)</Badge>
                            )
                          ) : (
                            <span className="text-xs text-slate-400">No file uploaded</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            min={0}
                            max={100}
                            step="0.01"
                            aria-label={`Grade for ${student.studentId}`}
                            value={draft}
                            onChange={(e) =>
                              setScoreDrafts((prev) => ({
                                ...prev,
                                [pairKey]: e.target.value,
                              }))
                            }
                            placeholder="0–100"
                            className="w-28 font-mono"
                          />
                        </TableCell>
                        <TableCell>
                          {previewClass ? (
                            <Badge variant={CLASSIFICATION_BADGE_VARIANT[previewClass]}>
                              {CLASSIFICATION_LABELS[previewClass]}
                            </Badge>
                          ) : (
                            <span className="text-xs text-slate-400">Ungraded</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={busyKey === `grade-${pairKey}`}
                            aria-label={`Save grade for ${student.studentId}`}
                            onClick={() => handleSaveGrade(selectedAssessment.id, student.id)}
                          >
                            <Save className="h-3.5 w-3.5" />
                            <span>{busyKey === `grade-${pairKey}` ? 'Saving…' : 'Save Grade'}</span>
                          </Button>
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

      {/* Section 2: Publish All / Per-Student Publish & Withhold */}
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Results Publication Controls</CardTitle>
              <CardDescription>
                {publishedCount} of {workbench.students.length} student marksheets currently
                visible to students.
              </CardDescription>
            </div>
            <Button
              type="button"
              disabled={busyKey === 'publish-all' || workbench.students.length === 0}
              onClick={handlePublishAll}
            >
              <Send className="h-4 w-4" />
              <span>{busyKey === 'publish-all' ? 'Publishing…' : 'Publish All Results'}</span>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <TableContainer label="Student result release controls">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Graded Items</TableHead>
                  <TableHead>Average &amp; Standing</TableHead>
                  <TableHead>Visibility</TableHead>
                  <TableHead className="text-right">Publish / Withhold</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {workbench.students.map((student) => (
                  <TableRow key={student.id}>
                    <TableCell>
                      <div className="font-mono text-xs font-semibold text-slate-900">
                        {student.studentId}
                      </div>
                      <div className="font-medium text-slate-900">{student.fullName}</div>
                    </TableCell>
                    <TableCell className="text-sm text-slate-700">
                      {student.gradedCount} /{' '}
                      {
                        workbench.assessments.filter((a) =>
                          isStudentEligibleForAssessment(student, a)
                        ).length
                      }
                    </TableCell>
                    <TableCell>
                      {student.averageScore !== null && student.overallClassification ? (
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-semibold text-slate-900">
                            {student.averageScore.toFixed(1)}%
                          </span>
                          <Badge
                            variant={
                              CLASSIFICATION_BADGE_VARIANT[student.overallClassification]
                            }
                          >
                            {CLASSIFICATION_LABELS[student.overallClassification]}
                          </Badge>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">No grades entered</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {student.isPublished ? (
                        <Badge variant="success">
                          <CheckCircle2 className="mr-1 h-3 w-3" aria-hidden="true" />
                          Published
                        </Badge>
                      ) : (
                        <Badge variant="outline">Withheld</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        size="sm"
                        variant={student.isPublished ? 'outline' : 'default'}
                        disabled={busyKey === `pub-${student.id}`}
                        aria-label={`${student.isPublished ? 'Withhold' : 'Publish'} results for ${student.studentId}`}
                        onClick={() => handleToggleStudentPublish(student.id, !student.isPublished)}
                      >
                        {student.isPublished ? (
                          <>
                            <EyeOff className="h-3.5 w-3.5" />
                            <span>Withhold</span>
                          </>
                        ) : (
                          <>
                            <Eye className="h-3.5 w-3.5" />
                            <span>Publish</span>
                          </>
                        )}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </CardContent>
      </Card>
    </div>
  );
}
