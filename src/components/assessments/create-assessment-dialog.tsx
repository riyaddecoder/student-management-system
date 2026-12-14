'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { createAssessmentAction } from '@/features/assessment-submission/actions';
import { Button } from '@/components/ui/button';
import { ModalDialog } from '@/components/ui/dialog';
import { Input, Label, Select } from '@/components/ui/input';
import type { AssessmentProgrammeOption, AssessmentStudentOption } from './types';

interface CreateAssessmentDialogProps {
  open: boolean;
  programmes: AssessmentProgrammeOption[];
  onClose: () => void;
}

function CreateAssessmentBody({
  programmes,
  onClose,
}: {
  programmes: AssessmentProgrammeOption[];
  onClose: () => void;
}) {
  const router = useRouter();
  const [moduleCode, setModuleCode] = React.useState('');
  const [moduleName, setModuleName] = React.useState('');
  const [title, setTitle] = React.useState('');
  const [programmeId, setProgrammeId] = React.useState(programmes[0]?.id ?? '');
  const [academicYear, setAcademicYear] = React.useState('2025');
  const [studentQuery, setStudentQuery] = React.useState('');
  const [targetStudentId, setTargetStudentId] = React.useState('');
  const [selectedStudent, setSelectedStudent] = React.useState<AssessmentStudentOption | null>(
    null
  );
  const [lookupTotalCount, setLookupTotalCount] = React.useState<number | null>(null);
  const [lookupStudents, setLookupStudents] = React.useState<AssessmentStudentOption[]>([]);
  const [lookupLoading, setLookupLoading] = React.useState(false);
  const [lookupError, setLookupError] = React.useState<string | null>(null);
  const [deadlineLocal, setDeadlineLocal] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const parsedYear = Number(academicYear);
  const hasValidCohort =
    Boolean(programmeId) &&
    Number.isInteger(parsedYear) &&
    parsedYear >= 2000 &&
    parsedYear <= 2100;

  React.useEffect(() => {
    if (!hasValidCohort) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLookupLoading(true);
      setLookupError(null);
      try {
        const params = new URLSearchParams({
          programmeId,
          academicYear: String(parsedYear),
          q: studentQuery.trim(),
          limit: '20',
        });
        const response = await fetch(`/api/students/lookup?${params.toString()}`, {
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error('Could not load enrolled cohort students.');
        }
        const payload = (await response.json()) as {
          totalCount: number;
          students: AssessmentStudentOption[];
        };
        setLookupTotalCount(payload.totalCount);
        setLookupStudents(payload.students);
      } catch (fetchErr) {
        if (controller.signal.aborted) {
          return;
        }
        setLookupError(
          fetchErr instanceof Error ? fetchErr.message : 'Could not load cohort students.'
        );
      } finally {
        if (!controller.signal.aborted) {
          setLookupLoading(false);
        }
      }
    }, 200);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [programmeId, parsedYear, hasValidCohort, studentQuery]);

  const effectiveTotalCount = hasValidCohort ? lookupTotalCount : 0;
  const effectiveLoading = hasValidCohort ? lookupLoading : false;
  const effectiveError = hasValidCohort ? lookupError : null;
  const effectiveLookupStudents = React.useMemo(
    () => (hasValidCohort ? lookupStudents : []),
    [hasValidCohort, lookupStudents]
  );

  function handleCohortChange(nextProgrammeId: string, nextYear: string) {
    setProgrammeId(nextProgrammeId);
    setAcademicYear(nextYear);
    setTargetStudentId('');
    setSelectedStudent(null);
    setStudentQuery('');
  }

  function handleTargetSelect(nextId: string) {
    setTargetStudentId(nextId);
    if (!nextId) {
      setSelectedStudent(null);
      return;
    }
    const found =
      effectiveLookupStudents.find((item) => item.id === nextId) ??
      (selectedStudent?.id === nextId ? selectedStudent : null);
    setSelectedStudent(found);
  }

  const displayedStudents = React.useMemo(() => {
    if (!selectedStudent || effectiveLookupStudents.some((item) => item.id === selectedStudent.id)) {
      return effectiveLookupStudents;
    }
    return [selectedStudent, ...effectiveLookupStudents];
  }, [effectiveLookupStudents, selectedStudent]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    const parsedDeadline = new Date(deadlineLocal);
    if (Number.isNaN(parsedDeadline.getTime())) {
      setSubmitting(false);
      setError('Please enter a valid submission deadline.');
      return;
    }

    const res = await createAssessmentAction({
      moduleCode,
      moduleName,
      title,
      programmeId,
      academicYear: Number(academicYear),
      targetStudentId: targetStudentId || null,
      deadline: parsedDeadline.toISOString(),
      isOpen: true,
    });

    setSubmitting(false);

    if (!res.ok) {
      setError(res.error.message);
      return;
    }

    router.refresh();
    onClose();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error ? (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="field-group space-y-1.5">
          <Label htmlFor="assess-programme">Programme</Label>
          <Select
            id="assess-programme"
            required
            value={programmeId}
            onChange={(e) => handleCohortChange(e.target.value, academicYear)}
          >
            {programmes.length === 0 ? <option value="">No programmes available</option> : null}
            {programmes.map((prog) => (
              <option key={prog.id} value={prog.id}>
                {prog.code} — {prog.name}
              </option>
            ))}
          </Select>
        </div>

        <div className="field-group space-y-1.5">
          <Label htmlFor="assess-academic-year">Academic year</Label>
          <Input
            id="assess-academic-year"
            type="number"
            required
            min={2000}
            max={2100}
            value={academicYear}
            onChange={(e) => handleCohortChange(programmeId, e.target.value)}
            placeholder="2025"
          />
        </div>
      </div>

      <div className="field-group space-y-2">
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="assess-target-student">Target student (optional)</Label>
          <span className="text-xs text-slate-500">
            {effectiveLoading
              ? 'Checking cohort…'
              : `${effectiveTotalCount ?? 0} enrolled in cohort`}
          </span>
        </div>
        <Input
          id="assess-target-student-search"
          type="search"
          value={studentQuery}
          onChange={(e) => setStudentQuery(e.target.value)}
          placeholder="Search student by name or ID (up to 20 matches)…"
          disabled={!hasValidCohort}
        />
        <Select
          id="assess-target-student"
          value={targetStudentId}
          onChange={(e) => handleTargetSelect(e.target.value)}
          disabled={!hasValidCohort}
        >
          <option value="">
            All enrolled students in selected programme &amp; year ({effectiveTotalCount ?? 0})
          </option>
          {displayedStudents.map((s) => (
            <option key={s.id} value={s.id}>
              {s.studentId} — {s.fullName}
            </option>
          ))}
        </Select>
        {effectiveError ? (
          <span className="text-xs text-red-600">{effectiveError}</span>
        ) : (
          <span className="field-hint">
            Leave as all students for cohort coursework, or search and pick one student (showing{' '}
            {displayedStudents.length} of {effectiveTotalCount ?? 0}).
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="field-group space-y-1.5">
          <Label htmlFor="assess-module-code">Module code</Label>
          <Input
            id="assess-module-code"
            required
            minLength={2}
            maxLength={20}
            value={moduleCode}
            onChange={(e) => setModuleCode(e.target.value)}
            placeholder="CS305"
          />
          <span className="error-msg">Enter a module code (2–20 chars).</span>
        </div>

        <div className="field-group space-y-1.5">
          <Label htmlFor="assess-module-name">Module name</Label>
          <Input
            id="assess-module-name"
            required
            minLength={2}
            maxLength={120}
            value={moduleName}
            onChange={(e) => setModuleName(e.target.value)}
            placeholder="Operating Systems"
          />
          <span className="error-msg">Enter the module name.</span>
        </div>
      </div>

      <div className="field-group space-y-1.5">
        <Label htmlFor="assess-title">Assessment title</Label>
        <Input
          id="assess-title"
          required
          minLength={3}
          maxLength={140}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Coursework 2: Process Scheduler"
        />
        <span className="error-msg">Enter at least 3 characters for the title.</span>
      </div>

      <div className="field-group space-y-1.5">
        <Label htmlFor="assess-deadline">Submission deadline</Label>
        <Input
          id="assess-deadline"
          type="datetime-local"
          required
          value={deadlineLocal}
          onChange={(e) => setDeadlineLocal(e.target.value)}
        />
        <span className="field-hint">
          Pre-deadline resubmissions are allowed; first uploads after deadline are flagged late.
        </span>
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={submitting || programmes.length === 0}>
          {submitting ? 'Creating…' : 'Create Assessment'}
        </Button>
      </div>
    </form>
  );
}

export function CreateAssessmentDialog({
  open,
  programmes,
  onClose,
}: CreateAssessmentDialogProps) {
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Create Assessment"
      description="Assign coursework to a specific programme and academic year cohort (or an individual student)."
    >
      {open ? (
        <CreateAssessmentBody
          key="create-assessment"
          programmes={programmes}
          onClose={onClose}
        />
      ) : null}
    </ModalDialog>
  );
}
