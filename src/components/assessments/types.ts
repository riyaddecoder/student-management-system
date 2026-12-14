import type { SubmissionEligibilityResult } from '@/features/assessment-submission/domain';

export interface AssessmentProgrammeOption {
  id: string;
  code: string;
  name: string;
}

export interface AssessmentStudentOption {
  id: string;
  studentId: string;
  fullName: string;
  programmeId: string;
  academicYear: number;
}

export interface SerializedAssessment {
  id: string;
  title: string;
  moduleCode: string;
  moduleName: string;
  deadline: string; // ISO
  isOpen: boolean;
  programmeId: string;
  programmeCode: string;
  programmeName: string;
  academicYear: number;
  targetStudentId: string | null;
  targetStudentStudentId: string | null;
  targetStudentName: string | null;
  createdByName: string;
  createdAt: string;
}

export interface SerializedSubmission {
  id: string;
  assessmentId: string;
  studentId: string;
  studentName: string;
  programmeCode: string;
  storageKey: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  submittedAt: string; // ISO
  isLate: boolean;
}

export interface SerializedStaffAssessment extends SerializedAssessment {
  submissions: SerializedSubmission[];
}

export interface SerializedStudentAssessmentItem {
  assessment: SerializedAssessment;
  submission: SerializedSubmission | null;
  eligibility: SubmissionEligibilityResult;
}

/**
 * Hydration-safe UTC timestamp label (e.g. "2027-05-15 23:59 UTC").
 */
export function formatUtcDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return `${date.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
}
