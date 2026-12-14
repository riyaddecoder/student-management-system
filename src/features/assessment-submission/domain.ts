export type SubmissionEligibilityResult =
  | {
      allowed: true;
      isLate: boolean;
      isResubmission: boolean;
    }
  | {
      allowed: false;
      reason: 'CLOSED' | 'RESUBMISSION_PAST_DEADLINE';
      message: string;
    };

export function isDeadlinePassed(deadline: Date, now: Date = new Date()): boolean {
  return now.getTime() > deadline.getTime();
}

export function isStudentEligibleForAssessment(
  student: { id: string; programmeId: string; academicYear: number },
  assessment: { programmeId: string; academicYear: number; targetStudentId: string | null }
): boolean {
  if (assessment.programmeId !== student.programmeId) {
    return false;
  }
  if (assessment.academicYear !== student.academicYear) {
    return false;
  }
  if (assessment.targetStudentId && assessment.targetStudentId !== student.id) {
    return false;
  }
  return true;
}

/**
 * Evaluates whether a student can upload or replace a submission.
 * - Closed assessments always reject.
 * - Pre-deadline allows both initial upload and resubmission (isLate: false).
 * - Post-deadline accepts first-time submissions flagged late (isLate: true),
 *   and rejects replacing an existing submission.
 */
export function evaluateSubmissionEligibility(params: {
  now: Date;
  deadline: Date;
  isOpen: boolean;
  hasExistingSubmission: boolean;
}): SubmissionEligibilityResult {
  if (!params.isOpen) {
    return {
      allowed: false,
      reason: 'CLOSED',
      message: 'This assessment is closed and no longer accepts submissions.',
    };
  }

  const pastDeadline = isDeadlinePassed(params.deadline, params.now);

  if (params.hasExistingSubmission) {
    if (pastDeadline) {
      return {
        allowed: false,
        reason: 'RESUBMISSION_PAST_DEADLINE',
        message: 'Resubmission is locked after the submission deadline.',
      };
    }

    return {
      allowed: true,
      isLate: false,
      isResubmission: true,
    };
  }

  return {
    allowed: true,
    isLate: pastDeadline,
    isResubmission: false,
  };
}

export function formatFileSize(sizeBytes: number): string {
  if (sizeBytes < 1024) {
    return `${sizeBytes} B`;
  }
  if (sizeBytes < 1024 * 1024) {
    return `${(sizeBytes / 1024).toFixed(1)} KB`;
  }
  return `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`;
}
