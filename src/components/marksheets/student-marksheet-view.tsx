import { Lock, Award } from 'lucide-react';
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
import {
  CLASSIFICATION_BADGE_VARIANT,
  CLASSIFICATION_LABELS,
  type SerializedStudentMarksheet,
} from './types';

export function StudentMarksheetView({
  marksheet,
}: {
  marksheet: SerializedStudentMarksheet;
}) {
  const { student } = marksheet;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="default" className="font-mono">
            {student.studentId}
          </Badge>
          <span className="font-medium text-slate-900">{student.fullName}</span>
          <span className="text-slate-400">·</span>
          <Badge variant="secondary">{student.programmeCode}</Badge>
          <span className="text-xs text-slate-500">Cohort {student.academicYear}</span>
        </div>
        <Badge variant={marksheet.published ? 'success' : 'outline'}>
          {marksheet.published ? 'Published' : 'Unpublished'}
        </Badge>
      </div>

      {!marksheet.published ? (
        <Card className="border-slate-200">
          <CardHeader>
            <div className="flex items-center gap-2 text-slate-800">
              <Lock className="h-5 w-5 text-slate-500" aria-hidden="true" />
              <CardTitle>Results Not Yet Published</CardTitle>
            </div>
            <CardDescription>
              Your marksheet is currently withheld or awaiting publication by Academic Staff. Once
              released, your assessment scores and classifications will appear here automatically.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Graded Assessments
                </span>
                <CardTitle className="text-2xl tabular-nums">
                  {marksheet.entries.length}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-slate-500">
                Released academic assessment records
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Average Grade
                </span>
                <CardTitle className="text-2xl tabular-nums">
                  {marksheet.averageScore !== null
                    ? `${marksheet.averageScore.toFixed(1)}%`
                    : '—'}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-slate-500">
                Mean score across published assessments
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Overall Classification
                  </span>
                  <Award className="h-4 w-4 text-slate-500" aria-hidden="true" />
                </div>
                <div className="pt-1">
                  {marksheet.overallClassification ? (
                    <Badge
                      variant={CLASSIFICATION_BADGE_VARIANT[marksheet.overallClassification]}
                      className="text-sm"
                    >
                      {CLASSIFICATION_LABELS[marksheet.overallClassification]}
                    </Badge>
                  ) : (
                    <span className="text-sm text-slate-500">Pending grades</span>
                  )}
                </div>
              </CardHeader>
              <CardContent className="text-xs text-slate-500">
                Pass ≥ 40 · Merit ≥ 60 · Distinction ≥ 70
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Published Marksheet</CardTitle>
              <CardDescription>
                {marksheet.publishedAt
                  ? `Published ${marksheet.publishedAt.slice(0, 10)}`
                  : 'Official published grades'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {marksheet.entries.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-500">
                  Results are published, but no assessment grades have been entered for your account
                  yet.
                </p>
              ) : (
                <TableContainer label="Published assessment grades">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Module</TableHead>
                        <TableHead>Assessment</TableHead>
                        <TableHead className="text-right">Score (0–100)</TableHead>
                        <TableHead>Classification</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {marksheet.entries.map((entry) => (
                        <TableRow key={entry.gradeId}>
                          <TableCell>
                            <div className="font-semibold text-slate-900">{entry.moduleCode}</div>
                            <div className="text-xs text-slate-500">{entry.moduleName}</div>
                          </TableCell>
                          <TableCell className="font-medium text-slate-900">
                            {entry.assessmentTitle}
                          </TableCell>
                          <TableCell className="text-right font-mono text-sm font-semibold tabular-nums text-slate-900">
                            {entry.score}
                          </TableCell>
                          <TableCell>
                            <Badge variant={CLASSIFICATION_BADGE_VARIANT[entry.classification]}>
                              {CLASSIFICATION_LABELS[entry.classification]}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
