'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Upload } from 'lucide-react';
import { formatFileSize } from '@/features/assessment-submission/domain';
import { Button } from '@/components/ui/button';
import { ModalDialog } from '@/components/ui/dialog';
import { Input, Label } from '@/components/ui/input';
import { formatUtcDateTime, type SerializedStudentAssessmentItem } from './types';

interface SubmitAssessmentDialogProps {
  open: boolean;
  item: SerializedStudentAssessmentItem | null;
  maxFileSizeMb: number;
  onClose: () => void;
}

function SubmitAssessmentBody({
  item,
  maxFileSizeMb,
  onClose,
}: {
  item: SerializedStudentAssessmentItem;
  maxFileSizeMb: number;
  onClose: () => void;
}) {
  const router = useRouter();
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const isResubmit = item.submission !== null;
  const isLateUpload = item.eligibility.allowed && item.eligibility.isLate;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFile) {
      setError('Please select a PDF or DOCX file before submitting.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);

      const response = await fetch(`/api/assessments/${item.assessment.id}/submit`, {
        method: 'POST',
        body: formData,
      });

      const payload = (await response.json().catch(() => null)) as
        | { error?: { message?: string } }
        | null;

      if (!response.ok) {
        setSubmitting(false);
        setError(payload?.error?.message ?? 'Upload failed. Please check the file and try again.');
        return;
      }

      setSubmitting(false);
      router.refresh();
      onClose();
    } catch {
      setSubmitting(false);
      setError('Network error while uploading submission.');
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
        <div className="font-semibold text-slate-900">
          {item.assessment.moduleCode} — {item.assessment.title}
        </div>
        <div className="mt-1">Deadline: {formatUtcDateTime(item.assessment.deadline)}</div>
        {item.submission ? (
          <div className="mt-1 text-slate-600">
            Current file: <span className="font-medium">{item.submission.originalName}</span> (
            {formatFileSize(item.submission.sizeBytes)})
          </div>
        ) : null}
      </div>

      {isLateUpload ? (
        <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <span>
            The deadline has passed. Your submission will be accepted and visually flagged as a{' '}
            <strong>late submission</strong>.
          </span>
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </div>
      ) : null}

      <div className="field-group space-y-1.5">
        <Label htmlFor="submission-file">Coursework file (PDF or DOCX)</Label>
        <Input
          id="submission-file"
          type="file"
          required
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          onChange={(e) => {
            const file = e.target.files?.[0] ?? null;
            setSelectedFile(file);
            setError(null);
          }}
        />
        <span className="field-hint">
          Accepted formats: PDF or DOCX · Max size {maxFileSizeMb} MB
          {isResubmit ? ' · Replaces your previous submission before the deadline.' : '.'}
        </span>
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={submitting || !selectedFile}>
          <Upload className="h-4 w-4" />
          <span>
            {submitting
              ? 'Uploading…'
              : isResubmit
                ? 'Replace Submission'
                : isLateUpload
                  ? 'Submit Late Work'
                  : 'Submit Work'}
          </span>
        </Button>
      </div>
    </form>
  );
}

export function SubmitAssessmentDialog({
  open,
  item,
  maxFileSizeMb,
  onClose,
}: SubmitAssessmentDialogProps) {
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={item?.submission ? 'Resubmit Coursework' : 'Submit Coursework'}
      description="Upload a verified PDF or DOCX document against this assessment."
    >
      {open && item ? (
        <SubmitAssessmentBody
          key={`${item.assessment.id}-${item.submission?.id ?? 'new'}`}
          item={item}
          maxFileSizeMb={maxFileSizeMb}
          onClose={onClose}
        />
      ) : null}
    </ModalDialog>
  );
}
