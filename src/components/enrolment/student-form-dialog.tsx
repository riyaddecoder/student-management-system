'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Check, Copy } from 'lucide-react';
import type { EnrolmentStatus } from '@/features/student-enrolment/contracts';
import { ENROLMENT_STATUSES } from '@/features/student-enrolment/schemas';
import {
  createStudentAction,
  updateStudentAction,
} from '@/features/student-enrolment/actions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ModalDialog } from '@/components/ui/dialog';
import { Input, Label, Select } from '@/components/ui/input';
import {
  STATUS_LABELS,
  type ProgrammeOption,
  type SerializedStudentRow,
} from './types';

interface StudentFormDialogProps {
  open: boolean;
  mode: 'create' | 'edit';
  student: SerializedStudentRow | null;
  programmes: ProgrammeOption[];
  onClose: () => void;
}

interface EnrolledResultState {
  studentId: string;
  label: string;
  value: string;
  emailed: boolean;
}

function StudentFormBody({
  mode,
  student,
  programmes,
  onClose,
  onEnrolled,
}: {
  mode: 'create' | 'edit';
  student: SerializedStudentRow | null;
  programmes: ProgrammeOption[];
  onClose: () => void;
  onEnrolled: (res: EnrolledResultState) => void;
}) {
  const router = useRouter();
  const isEdit = mode === 'edit' && student !== null;
  const maxDob = new Date().toISOString().slice(0, 10);

  const [fullName, setFullName] = React.useState(isEdit ? student.fullName : '');
  const [email, setEmail] = React.useState(isEdit ? student.email : '');
  const [dateOfBirth, setDateOfBirth] = React.useState(isEdit ? student.dateOfBirth : '');
  const [programmeId, setProgrammeId] = React.useState(
    isEdit ? student.programmeId : (programmes[0]?.id ?? '')
  );
  const [academicYear, setAcademicYear] = React.useState(
    isEdit ? String(student.academicYear) : '2025'
  );
  const [status, setStatus] = React.useState<EnrolmentStatus>(
    isEdit ? student.status : 'ENROLLED'
  );
  const [onboardingMode, setOnboardingMode] = React.useState<'invite' | 'temp_password'>('invite');
  const [sendEmail, setSendEmail] = React.useState(true);

  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    if (!isEdit) {
      const res = await createStudentAction({
        fullName,
        email,
        dateOfBirth,
        programmeId,
        academicYear: Number(academicYear),
        status,
        onboardingMode,
        sendEmail,
      });

      setSubmitting(false);

      if (!res.ok) {
        setError(res.error.message);
        return;
      }

      if (res.data.setupUrl) {
        onEnrolled({
          studentId: res.data.studentId,
          label: 'Student portal setup link',
          value: res.data.setupUrl,
          emailed: res.data.emailed,
        });
      } else if (res.data.tempPassword) {
        onEnrolled({
          studentId: res.data.studentId,
          label: 'Temporary password (shown once)',
          value: res.data.tempPassword,
          emailed: res.data.emailed,
        });
      }

      router.refresh();
      return;
    }

    const res = await updateStudentAction({
      id: student.id,
      fullName,
      email,
      dateOfBirth,
      programmeId,
      academicYear: Number(academicYear),
      status,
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
        <div className="field-group space-y-1.5 sm:col-span-2">
          <Label htmlFor="student-full-name">Full name</Label>
          <Input
            id="student-full-name"
            required
            minLength={2}
            maxLength={120}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Ada Lovelace"
          />
          <span className="error-msg">Enter at least 2 characters for the full name.</span>
        </div>

        <div className="field-group space-y-1.5 sm:col-span-2">
          <Label htmlFor="student-email">Email address</Label>
          <Input
            id="student-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="ada.lovelace@registry.local"
          />
          <span className="error-msg">Enter a valid student email address.</span>
        </div>

        <div className="field-group space-y-1.5">
          <Label htmlFor="student-dob">Date of birth</Label>
          <Input
            id="student-dob"
            type="date"
            required
            min="1900-01-01"
            max={maxDob}
            value={dateOfBirth}
            onChange={(e) => setDateOfBirth(e.target.value)}
          />
          <span className="error-msg">Enter a valid past date of birth.</span>
        </div>

        <div className="field-group space-y-1.5">
          <Label htmlFor="student-year">Academic year</Label>
          <Input
            id="student-year"
            type="number"
            required
            min={2000}
            max={2100}
            value={academicYear}
            onChange={(e) => setAcademicYear(e.target.value)}
          />
          <span className="error-msg">Academic year must be between 2000 and 2100.</span>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="student-programme">Programme</Label>
          <Select
            id="student-programme"
            required
            value={programmeId}
            onChange={(e) => setProgrammeId(e.target.value)}
          >
            {programmes.map((prog) => (
              <option key={prog.id} value={prog.id}>
                {prog.code} — {prog.name}
              </option>
            ))}
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="student-status">Enrolment status</Label>
          <Select
            id="student-status"
            value={status}
            onChange={(e) => setStatus(e.target.value as EnrolmentStatus)}
          >
            {ENROLMENT_STATUSES.map((st) => (
              <option key={st} value={st}>
                {STATUS_LABELS[st]}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {!isEdit ? (
        <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
          <div className="space-y-1.5">
            <Label htmlFor="student-onboarding">Portal onboarding</Label>
            <Select
              id="student-onboarding"
              value={onboardingMode}
              onChange={(e) => setOnboardingMode(e.target.value as 'invite' | 'temp_password')}
            >
              <option value="invite">Temporary setup link (24h)</option>
              <option value="temp_password">Temporary password (forced change)</option>
            </Select>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={sendEmail}
              onChange={(e) => setSendEmail(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300"
            />
            Send onboarding email to student
          </label>
        </div>
      ) : null}

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={submitting || programmes.length === 0}>
          {submitting
            ? isEdit
              ? 'Saving…'
              : 'Enrolling…'
            : isEdit
              ? 'Save Changes'
              : 'Enrol Student'}
        </Button>
      </div>
    </form>
  );
}

export function StudentFormDialog({
  open,
  mode,
  student,
  programmes,
  onClose,
}: StudentFormDialogProps) {
  const [result, setResult] = React.useState<EnrolledResultState | null>(null);
  const [copied, setCopied] = React.useState(false);

  function handleClose() {
    setResult(null);
    setCopied(false);
    onClose();
  }

  async function handleCopy() {
    if (!result) return;
    await navigator.clipboard.writeText(result.value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  const dialogTitle = result
    ? 'Student Enrolled'
    : mode === 'edit'
      ? `Edit Student${student ? ` (${student.studentId})` : ''}`
      : 'Enrol New Student';

  const dialogDescription = result
    ? 'Student record and portal account created. Share the one-time credential below if needed.'
    : mode === 'edit'
      ? 'Update student personal details, programme, academic year, or enrolment status.'
      : 'Generates a unique SMS-YYYY-NNNN Student ID and links a STUDENT portal account.';

  return (
    <ModalDialog
      open={open}
      onClose={handleClose}
      title={dialogTitle}
      description={dialogDescription}
      className="max-w-xl"
    >
      {result ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
            <span className="text-sm font-medium text-slate-700">Assigned Student ID</span>
            <Badge variant="default" data-testid="enrolled-student-id" className="font-mono text-xs">
              {result.studentId}
            </Badge>
          </div>

          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
            {result.emailed
              ? 'Portal onboarding email queued via configured MailProvider.'
              : 'Student enrolled without sending email.'}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="enrolled-secret">{result.label}</Label>
            <div className="flex items-center gap-2">
              <Input
                id="enrolled-secret"
                readOnly
                value={result.value}
                data-testid="enrolled-secret-value"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={handleCopy}
                aria-label="Copy credential"
              >
                {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
              </Button>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <Button type="button" onClick={handleClose}>
              Done
            </Button>
          </div>
        </div>
      ) : open ? (
        <StudentFormBody
          key={mode === 'edit' && student ? `edit-${student.id}` : 'create'}
          mode={mode}
          student={student}
          programmes={programmes}
          onClose={handleClose}
          onEnrolled={setResult}
        />
      ) : null}
    </ModalDialog>
  );
}
