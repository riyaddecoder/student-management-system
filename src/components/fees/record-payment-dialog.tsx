'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { recordPaymentAction } from '@/features/fees-payments/actions';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ModalDialog } from '@/components/ui/dialog';
import { Input, Label } from '@/components/ui/input';
import {
  FEE_STATUS_BADGE_VARIANT,
  FEE_STATUS_LABELS,
  formatCentsUsd,
  type SerializedLedgerRow,
} from './types';

interface RecordPaymentDialogProps {
  open: boolean;
  ledger: SerializedLedgerRow | null;
  onClose: () => void;
}

function RecordPaymentBody({
  ledger,
  onClose,
}: {
  ledger: SerializedLedgerRow;
  onClose: () => void;
}) {
  const router = useRouter();
  const fee = ledger.studentFee!;
  const todayIso = new Date().toISOString().slice(0, 10);

  const [amount, setAmount] = React.useState('');
  const [paymentDate, setPaymentDate] = React.useState(todayIso);
  const [referenceNumber, setReferenceNumber] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    const res = await recordPaymentAction({
      studentFeeId: fee.studentFeeId,
      amount,
      paymentDate,
      referenceNumber,
      notes,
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
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm sm:grid-cols-4">
        <div>
          <span className="block text-[11px] font-medium uppercase text-slate-500">Assigned</span>
          <span className="font-semibold text-slate-900">
            {formatCentsUsd(fee.assignedAmountCents)}
          </span>
        </div>
        <div>
          <span className="block text-[11px] font-medium uppercase text-slate-500">Paid</span>
          <span className="font-semibold text-emerald-700">{formatCentsUsd(fee.paidCents)}</span>
        </div>
        <div>
          <span className="block text-[11px] font-medium uppercase text-slate-500">
            Outstanding
          </span>
          <span className="font-semibold text-slate-900">
            {formatCentsUsd(fee.outstandingCents)}
          </span>
        </div>
        <div>
          <span className="block text-[11px] font-medium uppercase text-slate-500">Status</span>
          <Badge variant={FEE_STATUS_BADGE_VARIANT[fee.status]}>
            {FEE_STATUS_LABELS[fee.status]}
          </Badge>
        </div>
      </div>

      {fee.outstandingCents > 0 ? (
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
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="pay-amount">Payment amount (USD)</Label>
                <button
                  type="button"
                  onClick={() => setAmount((fee.outstandingCents / 100).toFixed(2))}
                  className="text-xs font-medium text-slate-600 underline hover:text-slate-900"
                >
                  Fill remaining
                </button>
              </div>
              <Input
                id="pay-amount"
                required
                inputMode="decimal"
                pattern="^\$?[0-9,]+(\.[0-9]{1,2})?$"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={(fee.outstandingCents / 100).toFixed(2)}
              />
              <span className="error-msg">Enter a valid positive amount up to remaining balance.</span>
            </div>

            <div className="field-group space-y-1.5">
              <Label htmlFor="pay-date">Payment date</Label>
              <Input
                id="pay-date"
                type="date"
                required
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
              />
              <span className="error-msg">Select the payment transaction date.</span>
            </div>
          </div>

          <div className="field-group space-y-1.5">
            <Label htmlFor="pay-ref">Reference number</Label>
            <Input
              id="pay-ref"
              required
              minLength={2}
              maxLength={64}
              value={referenceNumber}
              onChange={(e) => setReferenceNumber(e.target.value)}
              placeholder="PAY-2026-1001"
            />
            <span className="error-msg">Enter a unique transaction reference (min 2 chars).</span>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="pay-notes">Notes (optional)</Label>
            <Input
              id="pay-notes"
              maxLength={240}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Bank transfer / receipt memo"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Recording…' : 'Record Payment'}
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900">
          <span>This student fee obligation is paid in full.</span>
          <Button type="button" size="sm" variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
      )}

      <div className="space-y-2 border-t border-slate-200 pt-4">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Payment History ({fee.payments.length})
        </h2>
        {fee.payments.length === 0 ? (
          <p className="text-xs text-slate-500">No payments recorded yet.</p>
        ) : (
          <ul className="max-h-44 space-y-2 overflow-y-auto pr-1 text-xs">
            {fee.payments.map((tx) => (
              <li
                key={tx.id}
                className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-white px-3 py-2"
              >
                <div className="min-w-0">
                  <div className="font-mono font-medium text-slate-900">{tx.referenceNumber}</div>
                  <div className="truncate text-slate-500">
                    {tx.paymentDate}
                    {tx.notes ? ` · ${tx.notes}` : ''}
                  </div>
                </div>
                <span className="shrink-0 font-semibold text-emerald-700">
                  {formatCentsUsd(tx.amountCents)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function RecordPaymentDialog({ open, ledger, onClose }: RecordPaymentDialogProps) {
  const title = ledger
    ? `Fee Ledger — ${ledger.studentId}`
    : 'Student Fee Ledger';
  const description = ledger
    ? `${ledger.fullName} · ${ledger.programmeCode} (${ledger.academicYear}) · Due ${ledger.studentFee?.dueDate ?? ''}`
    : undefined;

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      className="max-w-xl"
    >
      {open && ledger && ledger.studentFee ? (
        <RecordPaymentBody
          key={`${ledger.studentFee.studentFeeId}-${ledger.studentFee.payments.length}`}
          ledger={ledger}
          onClose={onClose}
        />
      ) : null}
    </ModalDialog>
  );
}
