import { describe, expect, it } from 'vitest';
import {
  calculateDaysOverdue,
  computeFeeSummary,
  formatCurrencyCents,
  isBalanceOverdue,
  parseCurrencyToCents,
} from '@/features/fees-payments/domain';
import {
  FeeFilterSchema,
  RecordPaymentSchema,
  UpsertProgrammeFeeSchema,
} from '@/features/fees-payments/schemas';

describe('Fees & Payments domain math', () => {
  it('parses decimal currency strings to integer cents without floating-point drift', () => {
    expect(parseCurrencyToCents('4500')).toBe(450000);
    expect(parseCurrencyToCents('4500.5')).toBe(450050);
    expect(parseCurrencyToCents('19.99')).toBe(1999);
    expect(parseCurrencyToCents('1,250.00')).toBe(125000);
    expect(parseCurrencyToCents('$99.95')).toBe(9995);
    expect(parseCurrencyToCents('0')).toBeNull();
    expect(parseCurrencyToCents('-10.00')).toBeNull();
    expect(parseCurrencyToCents('10.999')).toBeNull();
    expect(parseCurrencyToCents('abc')).toBeNull();
  });

  it('formats integer cents consistently as USD', () => {
    expect(formatCurrencyCents(0)).toBe('$0.00');
    expect(formatCurrencyCents(1999)).toBe('$19.99');
    expect(formatCurrencyCents(450000)).toBe('$4,500.00');
  });

  it('evaluates UTC due-date boundaries accurately (not overdue on dueDate itself)', () => {
    const dueDate = new Date('2026-10-15T00:00:00.000Z');
    const dayBefore = new Date('2026-10-14T23:59:59.000Z');
    const onDueDate = new Date('2026-10-15T23:00:00.000Z');
    const dayAfter = new Date('2026-10-16T00:01:00.000Z');

    expect(isBalanceOverdue(10000, dueDate, dayBefore)).toBe(false);
    expect(isBalanceOverdue(10000, dueDate, onDueDate)).toBe(false);
    expect(isBalanceOverdue(10000, dueDate, dayAfter)).toBe(true);
    expect(isBalanceOverdue(0, dueDate, dayAfter)).toBe(false);

    expect(calculateDaysOverdue(10000, dueDate, onDueDate)).toBe(0);
    expect(calculateDaysOverdue(10000, dueDate, dayAfter)).toBe(1);
    expect(calculateDaysOverdue(0, dueDate, dayAfter)).toBe(0);
  });

  it('computes real-time outstandingCents, FeeStatus, and clears OVERDUE on full payoff', () => {
    const dueDate = new Date('2026-10-15T00:00:00.000Z');
    const beforeDue = new Date('2026-10-10T12:00:00.000Z');
    const afterDue = new Date('2026-10-20T12:00:00.000Z');

    expect(computeFeeSummary(450000, [], dueDate, beforeDue)).toEqual({
      assignedAmountCents: 450000,
      paidCents: 0,
      outstandingCents: 450000,
      daysOverdue: 0,
      status: 'UNPAID',
    });

    expect(computeFeeSummary(450000, [150000], dueDate, beforeDue)).toEqual({
      assignedAmountCents: 450000,
      paidCents: 150000,
      outstandingCents: 300000,
      daysOverdue: 0,
      status: 'PARTIAL',
    });

    expect(computeFeeSummary(450000, [150000], dueDate, afterDue)).toEqual({
      assignedAmountCents: 450000,
      paidCents: 150000,
      outstandingCents: 300000,
      daysOverdue: 5,
      status: 'OVERDUE',
    });

    expect(computeFeeSummary(450000, [150000, 300000], dueDate, afterDue)).toEqual({
      assignedAmountCents: 450000,
      paidCents: 450000,
      outstandingCents: 0,
      daysOverdue: 0,
      status: 'PAID',
    });
  });
});

describe('Fees & Payments Zod schemas', () => {
  it('validates programme fee input and converts positive dollar amount to cents', () => {
    const ok = UpsertProgrammeFeeSchema.safeParse({
      programmeId: 'prog-1',
      academicYear: '2026',
      amount: '4500.50',
      dueDate: '2026-11-30',
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.amountCents).toBe(450050);
    }

    const badAmount = UpsertProgrammeFeeSchema.safeParse({
      programmeId: 'prog-1',
      academicYear: '2026',
      amount: '-50',
      dueDate: '2026-11-30',
    });
    expect(badAmount.success).toBe(false);
  });

  it('validates payment transactions and trims reference numbers', () => {
    const ok = RecordPaymentSchema.safeParse({
      studentFeeId: 'fee-1',
      amount: '250.25',
      paymentDate: '2026-10-12',
      referenceNumber: '  TXN-1002  ',
      notes: '  Wire transfer ',
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.amountCents).toBe(25025);
      expect(ok.data.referenceNumber).toBe('TXN-1002');
      expect(ok.data.notes).toBe('Wire transfer');
    }

    const emptyRef = RecordPaymentSchema.safeParse({
      studentFeeId: 'fee-1',
      amount: '100',
      paymentDate: '2026-10-12',
      referenceNumber: '   ',
    });
    expect(emptyRef.success).toBe(false);
  });

  it('validates ledger filter values including UNASSIGNED and OVERDUE', () => {
    const parsed = FeeFilterSchema.parse({
      query: '  SMS-2025 ',
      status: 'OVERDUE',
    });
    expect(parsed).toEqual({
      query: 'SMS-2025',
      programmeId: '',
      status: 'OVERDUE',
      page: 1,
      pageSize: 20,
    });
  });
});
