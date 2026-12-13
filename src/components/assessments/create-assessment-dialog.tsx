'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { createAssessmentAction } from '@/features/assessment-submission/actions';
import { Button } from '@/components/ui/button';
import { ModalDialog } from '@/components/ui/dialog';
import { Input, Label } from '@/components/ui/input';

interface CreateAssessmentDialogProps {
  open: boolean;
  onClose: () => void;
}

function CreateAssessmentBody({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [moduleCode, setModuleCode] = React.useState('');
  const [moduleName, setModuleName] = React.useState('');
  const [title, setTitle] = React.useState('');
  const [deadlineLocal, setDeadlineLocal] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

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
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Creating…' : 'Create Assessment'}
        </Button>
      </div>
    </form>
  );
}

export function CreateAssessmentDialog({ open, onClose }: CreateAssessmentDialogProps) {
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Create Assessment"
      description="Publish a new coursework assessment with module details and submission deadline."
    >
      {open ? <CreateAssessmentBody key="create-assessment" onClose={onClose} /> : null}
    </ModalDialog>
  );
}
