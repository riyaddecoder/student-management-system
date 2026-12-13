'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { upsertProgrammeFeeAction } from '@/features/fees-payments/actions';
import { Button } from '@/components/ui/button';
import { ModalDialog } from '@/components/ui/dialog';
import { Input, Label, Select } from '@/components/ui/input';
import type { ProgrammeOption } from './types';

export interface ProgrammeFeePrefill {
  programmeId: string;
  academicYear: number;
  amountCents?: number;
  dueDate?: string;
}

interface ProgrammeFeeDialogProps {
  open: boolean;
  programmes: ProgrammeOption[];
  prefill: ProgrammeFeePrefill | null;
  onClose: () => void;
}

function ProgrammeFeeFormBody({
  programmes,
  prefill,
  onClose,
}: {
  programmes: ProgrammeOption[];
  prefill: ProgrammeFeePrefill | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const [programmeId, setProgrammeId] = React.useState(
    prefill?.programmeId || programmes[0]?.id || ''
  );
  const [academicYear, setAcademicYear] = React.useState(
    prefill?.academicYear ? String(prefill.academicYear) : '2025'
  );
  const [amount, setAmount] = React.useState(
    prefill?.amountCents ? (prefill.amountCents / 100).toFixed(2) : ''
  );
  const [dueDate, setDueDate] = React.useState(prefill?.dueDate ?? '');

  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    const res = await upsertProgrammeFeeAction({
      programmeId,
      academicYear: Number(academicYear),
      amount,
      dueDate,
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

      <div className="space-y-1.5">
        <Label htmlFor="pf-programme">Programme</Label>
        <Select
          id="pf-programme"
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

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="field-group space-y-1.5">
          <Label htmlFor="pf-year">Academic year</Label>
          <Input
            id="pf-year"
            type="number"
            required
            min={2000}
            max={2100}
            value={academicYear}
            onChange={(e) => setAcademicYear(e.target.value)}
          />
          <span className="error-msg">Enter a valid year (2000–2100).</span>
        </div>

        <div className="field-group space-y-1.5">
          <Label htmlFor="pf-amount">Fee amount (USD)</Label>
          <Input
            id="pf-amount"
            required
            inputMode="decimal"
            pattern="^\$?[0-9,]+(\.[0-9]{1,2})?$"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="4500.00"
          />
          <span className="error-msg">Enter a positive fee amount (e.g. 4500.00).</span>
        </div>
      </div>

      <div className="field-group space-y-1.5">
        <Label htmlFor="pf-due-date">Payment due date</Label>
        <Input
          id="pf-due-date"
          type="date"
          required
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
        />
        <span className="error-msg">Select a valid payment due date.</span>
      </div>

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={submitting || programmes.length === 0}>
          {submitting ? 'Saving…' : 'Save Programme Fee'}
        </Button>
      </div>
    </form>
  );
}

export function ProgrammeFeeDialog({
  open,
  programmes,
  prefill,
  onClose,
}: ProgrammeFeeDialogProps) {
  const formKey = prefill
    ? `${prefill.programmeId}-${prefill.academicYear}-${prefill.amountCents ?? 'new'}`
    : 'new';

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Configure Programme Fee"
      description="Set the tuition fee amount and due date for a programme and academic year."
    >
      {open ? (
        <ProgrammeFeeFormBody
          key={formKey}
          programmes={programmes}
          prefill={prefill}
          onClose={onClose}
        />
      ) : null}
    </ModalDialog>
  );
}
