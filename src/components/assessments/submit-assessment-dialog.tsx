'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, FileText, Upload, X } from 'lucide-react';
import { formatFileSize } from '@/features/assessment-submission/domain';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ModalDialog } from '@/components/ui/dialog';
import { Label } from '@/components/ui/input';
import { formatUtcDateTime, type SerializedStudentAssessmentItem } from './types';

interface SubmitAssessmentDialogProps {
  open: boolean;
  item: SerializedStudentAssessmentItem | null;
  maxFileSizeMb: number;
  onClose: () => void;
}

const ACCEPTED_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

function getFileTypeLabel(file: File): 'PDF' | 'DOCX' | 'FILE' {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.pdf') || file.type === 'application/pdf') return 'PDF';
  if (
    lower.endsWith('.docx') ||
    file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    return 'DOCX';
  }
  return 'FILE';
}

function validatePickedFile(file: File, maxFileSizeMb: number): string | null {
  const lower = file.name.toLowerCase();
  const hasAllowedExt = lower.endsWith('.pdf') || lower.endsWith('.docx');
  const hasAllowedMime = file.type === '' || ACCEPTED_MIME_TYPES.has(file.type);

  if (!hasAllowedExt || !hasAllowedMime) {
    return 'Only PDF (.pdf) or Word (.docx) files are accepted.';
  }
  if (file.size === 0) {
    return 'The selected file is empty.';
  }
  if (file.size > maxFileSizeMb * 1024 * 1024) {
    return `File exceeds the ${maxFileSizeMb} MB upload limit.`;
  }
  return null;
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
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [isDragging, setIsDragging] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const isResubmit = item.submission !== null;
  const isLateUpload = item.eligibility.allowed && item.eligibility.isLate;
  const hintId = 'submission-file-hint';

  function handleSelectFile(file: File | null) {
    if (!file) {
      setSelectedFile(null);
      return;
    }

    const validationError = validatePickedFile(file, maxFileSizeMb);
    if (validationError) {
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setError(validationError);
      return;
    }

    setSelectedFile(file);
    setError(null);
  }

  function handleClearFile() {
    setSelectedFile(null);
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.focus();
    }
  }

  function handleDragOver(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    if (!isDragging) setIsDragging(true);
  }

  function handleDragLeave(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setIsDragging(false);
  }

  function handleDrop(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    const droppedFile = e.dataTransfer.files?.[0] ?? null;
    handleSelectFile(droppedFile);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFile) {
      setError('Please select a PDF or DOCX file before submitting.');
      fileInputRef.current?.focus();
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
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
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

      <div className="space-y-2">
        <Label htmlFor="submission-file">Coursework file (PDF or DOCX)</Label>
        <p id={hintId} className="text-xs text-slate-500">
          PDF or DOCX up to {maxFileSizeMb} MB
          {isResubmit ? ' · Replaces your previous submission before the deadline.' : '.'}
        </p>

        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className="relative"
        >
          <input
            ref={fileInputRef}
            id="submission-file"
            name="file"
            type="file"
            required
            aria-describedby={hintId}
            aria-invalid={error ? 'true' : undefined}
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className={
              selectedFile
                ? 'peer sr-only'
                : 'peer absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0'
            }
            onChange={(e) => handleSelectFile(e.target.files?.[0] ?? null)}
          />

          {selectedFile ? (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-300 bg-slate-50/70 p-3.5 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-slate-900">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700">
                  <FileText className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium text-slate-900">
                      {selectedFile.name}
                    </span>
                    <Badge variant="secondary" className="shrink-0 font-mono text-[10px]">
                      {getFileTypeLabel(selectedFile)}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-500">
                    {formatFileSize(selectedFile.size)} · Ready to submit
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                >
                  Change
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleClearFile}
                  aria-label="Remove selected file"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          ) : (
            <div
              className={`flex min-h-36 flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-slate-900 ${
                isDragging
                  ? 'border-slate-900 bg-slate-100/80'
                  : 'border-slate-300 bg-slate-50/50 hover:border-slate-400 hover:bg-slate-50'
              }`}
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 shadow-2xs">
                <Upload className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium text-slate-900">
                  <span className="underline underline-offset-2">Choose a file</span> or drag and
                  drop
                </p>
                <p className="text-xs text-slate-500">
                  Verified .PDF or .DOCX document (max {maxFileSizeMb} MB)
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={submitting}>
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
