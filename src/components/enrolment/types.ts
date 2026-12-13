import type { EnrolmentStatus, ProgrammeSummary } from '@/features/student-enrolment/contracts';

export interface SerializedStudentRow {
  id: string;
  studentId: string;
  userId: string;
  fullName: string;
  email: string;
  dateOfBirth: string;
  programmeId: string;
  programmeCode: string;
  programmeName: string;
  academicYear: number;
  status: EnrolmentStatus;
}

export type ProgrammeOption = ProgrammeSummary;

export const STATUS_BADGE_VARIANT: Record<
  EnrolmentStatus,
  'success' | 'warning' | 'destructive' | 'secondary'
> = {
  ENROLLED: 'success',
  DEFERRED: 'warning',
  WITHDRAWN: 'destructive',
  COMPLETED: 'secondary',
};

export const STATUS_LABELS: Record<EnrolmentStatus, string> = {
  ENROLLED: 'Enrolled',
  DEFERRED: 'Deferred',
  WITHDRAWN: 'Withdrawn',
  COMPLETED: 'Completed',
};
