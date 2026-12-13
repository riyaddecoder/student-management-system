import { describe, expect, it } from 'vitest';
import { formatStudentId } from '@/features/student-enrolment/id-generator';
import {
  CreateStudentSchema,
  StudentFilterSchema,
  UpdateStudentSchema,
} from '@/features/student-enrolment/schemas';

describe('formatStudentId', () => {
  it('formats zero-padded 4-digit IDs and handles sequences >= 10000 without truncation', () => {
    expect(formatStudentId(2025, 1)).toBe('SMS-2025-0001');
    expect(formatStudentId(2025, 42)).toBe('SMS-2025-0042');
    expect(formatStudentId(2026, 9999)).toBe('SMS-2026-9999');
    expect(formatStudentId(2026, 10000)).toBe('SMS-2026-10000');
  });

  it('rejects non-positive sequences or out-of-range years', () => {
    expect(() => formatStudentId(2025, 0)).toThrow();
    expect(() => formatStudentId(2025, -3)).toThrow();
    expect(() => formatStudentId(1999, 1)).toThrow();
  });
});

describe('student enrolment schemas', () => {
  it('validates valid create input and normalizes email', () => {
    const parsed = CreateStudentSchema.safeParse({
      fullName: '  Ada Lovelace  ',
      email: '  Ada.Lovelace@Registry.Local ',
      dateOfBirth: '2004-02-15',
      programmeId: 'cltestprogramme123456789',
      academicYear: 2025,
      status: 'ENROLLED',
      onboardingMode: 'invite',
      sendEmail: true,
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.fullName).toBe('Ada Lovelace');
      expect(parsed.data.email).toBe('ada.lovelace@registry.local');
      expect(parsed.data.academicYear).toBe(2025);
    }
  });

  it('rejects future date of birth, out-of-range academic year, and invalid status', () => {
    const futureDob = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);

    expect(
      CreateStudentSchema.safeParse({
        fullName: 'Future Student',
        email: 'future@registry.local',
        dateOfBirth: futureDob,
        programmeId: 'cltestprogramme123456789',
        academicYear: 2025,
      }).success
    ).toBe(false);

    expect(
      CreateStudentSchema.safeParse({
        fullName: 'Bad Year',
        email: 'bad@registry.local',
        dateOfBirth: '2003-01-01',
        programmeId: 'cltestprogramme123456789',
        academicYear: 1995,
      }).success
    ).toBe(false);

    expect(
      UpdateStudentSchema.safeParse({
        id: 'clteststudent12345678901',
        fullName: 'Valid Name',
        email: 'valid@registry.local',
        dateOfBirth: '2003-01-01',
        programmeId: 'cltestprogramme123456789',
        academicYear: 2025,
        status: 'SUSPENDED',
      }).success
    ).toBe(false);
  });

  it('applies pagination defaults on StudentFilterSchema', () => {
    const parsed = StudentFilterSchema.parse({});
    expect(parsed.page).toBe(1);
    expect(parsed.pageSize).toBe(20);
    expect(parsed.query).toBe('');
  });
});
