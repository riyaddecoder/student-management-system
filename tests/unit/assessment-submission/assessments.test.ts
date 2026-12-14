import { describe, expect, it, vi } from 'vitest';
import type { AuthUser } from '@/features/core-foundation/contracts';
import {
  evaluateSubmissionEligibility,
  formatFileSize,
  isDeadlinePassed,
  isStudentEligibleForAssessment,
} from '@/features/assessment-submission/domain';
import {
  CreateAssessmentSchema,
  ToggleAssessmentOpenSchema,
} from '@/features/assessment-submission/schemas';
import { authorizeSubmissionFileAccess } from '@/features/assessment-submission/file-policy';

describe('Assessment submission domain rules', () => {
  const deadline = new Date('2026-12-20T23:59:00.000Z');

  it('distinguishes on-time and past-deadline timestamps accurately', () => {
    expect(isDeadlinePassed(deadline, new Date('2026-12-20T23:58:59.999Z'))).toBe(false);
    expect(isDeadlinePassed(deadline, deadline)).toBe(false);
    expect(isDeadlinePassed(deadline, new Date('2026-12-20T23:59:00.001Z'))).toBe(true);
  });

  it('evaluates upload eligibility across open, late, resubmission, and closed states', () => {
    const before = new Date('2026-12-20T20:00:00.000Z');
    const after = new Date('2026-12-21T00:05:00.000Z');

    // First-time on-time upload
    expect(
      evaluateSubmissionEligibility({
        now: before,
        deadline,
        isOpen: true,
        hasExistingSubmission: false,
      })
    ).toEqual({
      allowed: true,
      isLate: false,
      isResubmission: false,
    });

    // Pre-deadline resubmission
    expect(
      evaluateSubmissionEligibility({
        now: deadline,
        deadline,
        isOpen: true,
        hasExistingSubmission: true,
      })
    ).toEqual({
      allowed: true,
      isLate: false,
      isResubmission: true,
    });

    // First-time late submission accepted and flagged
    expect(
      evaluateSubmissionEligibility({
        now: after,
        deadline,
        isOpen: true,
        hasExistingSubmission: false,
      })
    ).toEqual({
      allowed: true,
      isLate: true,
      isResubmission: false,
    });

    // Post-deadline resubmission blocked
    expect(
      evaluateSubmissionEligibility({
        now: after,
        deadline,
        isOpen: true,
        hasExistingSubmission: true,
      })
    ).toMatchObject({
      allowed: false,
      reason: 'RESUBMISSION_PAST_DEADLINE',
    });

    // Closed assessment always blocked
    expect(
      evaluateSubmissionEligibility({
        now: before,
        deadline,
        isOpen: false,
        hasExistingSubmission: false,
      })
    ).toMatchObject({
      allowed: false,
      reason: 'CLOSED',
    });
  });

  it('evaluates cohort and optional specific student eligibility strictly', () => {
    const baseStudent = { id: 'stu-1', programmeId: 'prog-cs', academicYear: 2025 };

    expect(
      isStudentEligibleForAssessment(baseStudent, {
        programmeId: 'prog-cs',
        academicYear: 2025,
        targetStudentId: null,
      })
    ).toBe(true);

    expect(
      isStudentEligibleForAssessment(baseStudent, {
        programmeId: 'prog-bba',
        academicYear: 2025,
        targetStudentId: null,
      })
    ).toBe(false);

    expect(
      isStudentEligibleForAssessment(baseStudent, {
        programmeId: 'prog-cs',
        academicYear: 2026,
        targetStudentId: null,
      })
    ).toBe(false);

    expect(
      isStudentEligibleForAssessment(baseStudent, {
        programmeId: 'prog-cs',
        academicYear: 2025,
        targetStudentId: 'stu-1',
      })
    ).toBe(true);

    expect(
      isStudentEligibleForAssessment(baseStudent, {
        programmeId: 'prog-cs',
        academicYear: 2025,
        targetStudentId: 'stu-2',
      })
    ).toBe(false);
  });

  it('formats byte sizes cleanly', () => {
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(2048)).toBe('2.0 KB');
    expect(formatFileSize(1_572_864)).toBe('1.5 MB');
  });
});

describe('Assessment Zod schemas', () => {
  it('validates assessment creation input with required programmeId, academicYear, and optional targetStudentId', () => {
    const ok = CreateAssessmentSchema.safeParse({
      title: '  Coursework 1  ',
      moduleCode: ' cs301 ',
      moduleName: ' Distributed Systems ',
      programmeId: 'prog-cs',
      academicYear: 2025,
      deadline: '2027-01-15T23:59:00.000Z',
    });

    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.title).toBe('Coursework 1');
      expect(ok.data.moduleCode).toBe('CS301');
      expect(ok.data.programmeId).toBe('prog-cs');
      expect(ok.data.academicYear).toBe(2025);
      expect(ok.data.targetStudentId).toBeNull();
      expect(ok.data.deadline.toISOString()).toBe('2027-01-15T23:59:00.000Z');
    }

    const withTargetStudent = CreateAssessmentSchema.safeParse({
      title: 'Retake Exam',
      moduleCode: 'CS301',
      moduleName: 'Distributed Systems',
      programmeId: 'prog-cs',
      academicYear: '2025',
      targetStudentId: 'stu-1',
      deadline: '2027-01-15T23:59:00.000Z',
    });
    expect(withTargetStudent.success).toBe(true);
    if (withTargetStudent.success) {
      expect(withTargetStudent.data.targetStudentId).toBe('stu-1');
    }

    const missingCohort = CreateAssessmentSchema.safeParse({
      title: 'CW1',
      moduleCode: 'CS301',
      moduleName: 'Algorithms',
      deadline: '2027-01-15T23:59:00.000Z',
    });
    expect(missingCohort.success).toBe(false);

    const badDeadline = CreateAssessmentSchema.safeParse({
      title: 'CW1',
      moduleCode: 'CS301',
      moduleName: 'Algorithms',
      programmeId: 'prog-cs',
      academicYear: 2025,
      deadline: 'not-a-date',
    });
    expect(badDeadline.success).toBe(false);
  });

  it('validates toggle open status schema', () => {
    expect(
      ToggleAssessmentOpenSchema.safeParse({ assessmentId: 'assess-1', isOpen: false }).success
    ).toBe(true);
    expect(
      ToggleAssessmentOpenSchema.safeParse({ assessmentId: '', isOpen: true }).success
    ).toBe(false);
  });
});

describe('authorizeSubmissionFileAccess ownership policy', () => {
  const adminUser: AuthUser = {
    id: 'u-admin',
    email: 'admin@registry.local',
    name: 'Admin',
    role: 'ADMIN',
    mustChangePassword: false,
  };
  const staffUser: AuthUser = {
    id: 'u-staff',
    email: 'staff@registry.local',
    name: 'Staff',
    role: 'STAFF',
    mustChangePassword: false,
  };
  const ownerStudent: AuthUser = {
    id: 'u-student-1',
    email: 's1@registry.local',
    name: 'Student 1',
    role: 'STUDENT',
    mustChangePassword: false,
  };
  const otherStudent: AuthUser = {
    id: 'u-student-2',
    email: 's2@registry.local',
    name: 'Student 2',
    role: 'STUDENT',
    mustChangePassword: false,
  };

  it('permits ADMIN, STAFF, and owning STUDENT while denying non-owners and unknown keys', async () => {
    const findUnique = vi.fn(async ({ where }: { where: { storageKey: string } }) => {
      if (where.storageKey === 'submissions/doc-1.pdf') {
        return { student: { userId: 'u-student-1' } };
      }
      return null;
    });
    const fakePrisma = { assessmentSubmission: { findUnique } } as never;

    expect(await authorizeSubmissionFileAccess(adminUser, 'submissions/doc-1.pdf', fakePrisma)).toBe(
      true
    );
    expect(await authorizeSubmissionFileAccess(staffUser, 'submissions/doc-1.pdf', fakePrisma)).toBe(
      true
    );
    expect(
      await authorizeSubmissionFileAccess(ownerStudent, 'submissions/doc-1.pdf', fakePrisma)
    ).toBe(true);
    expect(
      await authorizeSubmissionFileAccess(otherStudent, 'submissions/doc-1.pdf', fakePrisma)
    ).toBe(false);
    expect(
      await authorizeSubmissionFileAccess(ownerStudent, 'submissions/missing.pdf', fakePrisma)
    ).toBe(false);
  });
});
