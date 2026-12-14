import type { EnrolmentStatus } from '@/features/student-enrolment/contracts';

export type FeeStatus = 'PAID' | 'PARTIAL' | 'UNPAID' | 'OVERDUE';

export interface ProgrammeFeeSummary {
  id: string;
  programmeId: string;
  programmeCode: string;
  programmeName: string;
  academicYear: number;
  amountCents: number;
  dueDate: Date;
}

export interface PaymentTransactionSummary {
  id: string;
  amountCents: number;
  paymentDate: Date;
  referenceNumber: string;
  notes: string | null;
  createdAt: Date;
}

export interface PaymentTransactionLedgerRow extends PaymentTransactionSummary {
  studentFeeId: string;
  studentRecordId: string;
  studentId: string;
  fullName: string;
  programmeCode: string;
  academicYear: number;
  recordedByName: string | null;
}

export interface StudentFeeSummary {
  studentFeeId: string;
  studentRecordId: string;
  studentId: string;
  fullName: string;
  email: string;
  programmeId: string;
  programmeCode: string;
  programmeName: string;
  academicYear: number;
  enrolmentStatus: EnrolmentStatus;
  assignedAmountCents: number;
  paidCents: number;
  outstandingCents: number;
  dueDate: Date;
  daysOverdue: number;
  status: FeeStatus;
  payments: PaymentTransactionSummary[];
}

export interface OverdueStudentSummary {
  studentFeeId: string;
  studentRecordId: string;
  studentId: string;
  fullName: string;
  programmeCode: string;
  programmeName: string;
  academicYear: number;
  enrolmentStatus: EnrolmentStatus;
  assignedAmountCents: number;
  paidCents: number;
  outstandingCents: number;
  dueDate: Date;
  daysOverdue: number;
}

export interface FeesLookupContract {
  getStudentFeeByStudentId(
    studentRecordId: string,
    asOfDate?: Date
  ): Promise<StudentFeeSummary | null>;
  listOverdueStudents(asOfDate?: Date): Promise<OverdueStudentSummary[]>;
}
