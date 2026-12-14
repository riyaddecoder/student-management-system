import type { EnrolmentStatus, ProgrammeSummary } from '@/features/student-enrolment/contracts';
import type { FeeStatus } from '@/features/fees-payments/contracts';

export type ProgrammeOption = ProgrammeSummary;

export interface SerializedProgrammeFee {
  id: string;
  programmeId: string;
  programmeCode: string;
  programmeName: string;
  academicYear: number;
  amountCents: number;
  dueDate: string; // YYYY-MM-DD
}

export interface SerializedPaymentTransaction {
  id: string;
  amountCents: number;
  paymentDate: string; // YYYY-MM-DD
  referenceNumber: string;
  notes: string | null;
  createdAt: string;
}

export interface SerializedTransactionLedgerRow extends SerializedPaymentTransaction {
  studentFeeId: string;
  studentRecordId: string;
  studentId: string;
  fullName: string;
  programmeCode: string;
  academicYear: number;
  recordedByName: string | null;
}

export interface SerializedStudentFee {
  studentFeeId: string;
  assignedAmountCents: number;
  paidCents: number;
  outstandingCents: number;
  dueDate: string; // YYYY-MM-DD
  daysOverdue: number;
  status: FeeStatus;
  payments: SerializedPaymentTransaction[];
}

export interface SerializedLedgerRow {
  studentRecordId: string;
  studentId: string;
  fullName: string;
  email: string;
  programmeId: string;
  programmeCode: string;
  programmeName: string;
  academicYear: number;
  enrolmentStatus: EnrolmentStatus;
  configuredProgrammeFee: {
    id: string;
    amountCents: number;
    dueDate: string; // YYYY-MM-DD
  } | null;
  studentFee: SerializedStudentFee | null;
}

export const FEE_STATUS_BADGE_VARIANT: Record<
  FeeStatus,
  'success' | 'warning' | 'secondary' | 'destructive'
> = {
  PAID: 'success',
  PARTIAL: 'warning',
  UNPAID: 'secondary',
  OVERDUE: 'destructive',
};

export const FEE_STATUS_LABELS: Record<FeeStatus, string> = {
  PAID: 'Paid',
  PARTIAL: 'Partial',
  UNPAID: 'Unpaid',
  OVERDUE: 'Overdue',
};

export function formatCentsUsd(cents: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}
