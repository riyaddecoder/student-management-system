import type { FeeStatus } from './contracts';

const MS_PER_DAY = 86_400_000;
const MAX_SAFE_FEE_CENTS = 2_000_000_000; // Fits PostgreSQL 32-bit Int

const usdFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Extracts a canonical UTC YYYY-MM-DD calendar date key.
 */
export function toUtcDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Parses positive USD dollar strings (e.g. "4500.50", "$1,250.00") to integer cents
 * without floating-point arithmetic drift. Returns null if invalid or non-positive.
 */
export function parseCurrencyToCents(raw: string | number): number | null {
  const normalized = String(raw).trim().replace(/[$,\s]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    return null;
  }

  const [wholePart, fracPart = ''] = normalized.split('.');
  const cents = Number(wholePart) * 100 + Number(fracPart.padEnd(2, '0'));

  if (!Number.isSafeInteger(cents) || cents <= 0 || cents > MAX_SAFE_FEE_CENTS) {
    return null;
  }

  return cents;
}

export function formatCurrencyCents(amountCents: number): string {
  return usdFormatter.format(amountCents / 100);
}

export function isBalanceOverdue(
  outstandingCents: number,
  dueDate: Date,
  asOfDate: Date = new Date()
): boolean {
  if (outstandingCents <= 0) {
    return false;
  }
  return toUtcDateKey(asOfDate) > toUtcDateKey(dueDate);
}

export function calculateDaysOverdue(
  outstandingCents: number,
  dueDate: Date,
  asOfDate: Date = new Date()
): number {
  if (!isBalanceOverdue(outstandingCents, dueDate, asOfDate)) {
    return 0;
  }

  const dueMs = Date.parse(`${toUtcDateKey(dueDate)}T00:00:00.000Z`);
  const asOfMs = Date.parse(`${toUtcDateKey(asOfDate)}T00:00:00.000Z`);
  return Math.max(0, Math.round((asOfMs - dueMs) / MS_PER_DAY));
}

export interface ComputedFeeSummary {
  assignedAmountCents: number;
  paidCents: number;
  outstandingCents: number;
  daysOverdue: number;
  status: FeeStatus;
}

export function computeFeeSummary(
  assignedAmountCents: number,
  paymentAmountsCents: readonly number[],
  dueDate: Date,
  asOfDate: Date = new Date()
): ComputedFeeSummary {
  const paidCents = paymentAmountsCents.reduce((sum, amt) => sum + amt, 0);
  const outstandingCents = Math.max(0, assignedAmountCents - paidCents);
  const daysOverdue = calculateDaysOverdue(outstandingCents, dueDate, asOfDate);

  let status: FeeStatus;
  if (outstandingCents === 0) {
    status = 'PAID';
  } else if (daysOverdue > 0) {
    status = 'OVERDUE';
  } else if (paidCents > 0) {
    status = 'PARTIAL';
  } else {
    status = 'UNPAID';
  }

  return {
    assignedAmountCents,
    paidCents,
    outstandingCents,
    daysOverdue,
    status,
  };
}
