import type {
  PaymentTransactionLedgerRow,
  ProgrammeFeeSummary,
} from '@/features/fees-payments/contracts';
import type { StudentLedgerRow } from '@/features/fees-payments/service';
import type {
  SerializedLedgerRow,
  SerializedProgrammeFee,
  SerializedTransactionLedgerRow,
} from './types';

export function pickSingleParam(val: string | string[] | undefined): string {
  return Array.isArray(val) ? (val[0] ?? '') : (val ?? '');
}

export function serializeLedgerRows(items: StudentLedgerRow[]): SerializedLedgerRow[] {
  return items.map((row) => ({
    studentRecordId: row.studentRecordId,
    studentId: row.studentId,
    fullName: row.fullName,
    email: row.email,
    programmeId: row.programmeId,
    programmeCode: row.programmeCode,
    programmeName: row.programmeName,
    academicYear: row.academicYear,
    enrolmentStatus: row.enrolmentStatus,
    configuredProgrammeFee: row.configuredProgrammeFee
      ? {
          id: row.configuredProgrammeFee.id,
          amountCents: row.configuredProgrammeFee.amountCents,
          dueDate: row.configuredProgrammeFee.dueDate.toISOString().slice(0, 10),
        }
      : null,
    studentFee: row.studentFee
      ? {
          studentFeeId: row.studentFee.studentFeeId,
          assignedAmountCents: row.studentFee.assignedAmountCents,
          paidCents: row.studentFee.paidCents,
          outstandingCents: row.studentFee.outstandingCents,
          dueDate: row.studentFee.dueDate.toISOString().slice(0, 10),
          daysOverdue: row.studentFee.daysOverdue,
          status: row.studentFee.status,
          payments: row.studentFee.payments.map((tx) => ({
            id: tx.id,
            amountCents: tx.amountCents,
            paymentDate: tx.paymentDate.toISOString().slice(0, 10),
            referenceNumber: tx.referenceNumber,
            notes: tx.notes,
            createdAt: tx.createdAt.toISOString(),
          })),
        }
      : null,
  }));
}

export function serializeProgrammeFees(items: ProgrammeFeeSummary[]): SerializedProgrammeFee[] {
  return items.map((pf) => ({
    ...pf,
    dueDate: pf.dueDate.toISOString().slice(0, 10),
  }));
}

export function serializeTransactionRows(
  items: PaymentTransactionLedgerRow[]
): SerializedTransactionLedgerRow[] {
  return items.map((tx) => ({
    id: tx.id,
    studentFeeId: tx.studentFeeId,
    studentRecordId: tx.studentRecordId,
    studentId: tx.studentId,
    fullName: tx.fullName,
    programmeCode: tx.programmeCode,
    academicYear: tx.academicYear,
    amountCents: tx.amountCents,
    paymentDate: tx.paymentDate.toISOString().slice(0, 10),
    referenceNumber: tx.referenceNumber,
    notes: tx.notes,
    recordedByName: tx.recordedByName,
    createdAt: tx.createdAt.toISOString(),
  }));
}
