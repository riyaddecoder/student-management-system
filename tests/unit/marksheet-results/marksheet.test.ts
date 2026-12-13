import { describe, expect, it } from 'vitest';
import {
  classifyScore,
  computeOverallMarksheetStats,
  roundScore,
} from '@/features/marksheet-results/domain';
import {
  SetStudentPublishSchema,
  UpsertGradeSchema,
} from '@/features/marksheet-results/schemas';

describe('Marksheet classification domain rules', () => {
  it('classifies boundary numeric grades accurately (Fail < 40, Pass >= 40, Merit >= 60, Distinction >= 70)', () => {
    expect(classifyScore(0)).toBe('FAIL');
    expect(classifyScore(39)).toBe('FAIL');
    expect(classifyScore(39.99)).toBe('FAIL');
    expect(classifyScore(40)).toBe('PASS');
    expect(classifyScore(59)).toBe('PASS');
    expect(classifyScore(59.99)).toBe('PASS');
    expect(classifyScore(60)).toBe('MERIT');
    expect(classifyScore(69)).toBe('MERIT');
    expect(classifyScore(69.99)).toBe('MERIT');
    expect(classifyScore(70)).toBe('DISTINCTION');
    expect(classifyScore(100)).toBe('DISTINCTION');
  });

  it('rounds scores cleanly and calculates overall average classification', () => {
    expect(roundScore(68.456)).toBe(68.46);
    expect(roundScore(-0)).toBe(0);

    expect(computeOverallMarksheetStats([])).toEqual({
      averageScore: null,
      overallClassification: null,
    });

    expect(computeOverallMarksheetStats([80, 60])).toEqual({
      averageScore: 70,
      overallClassification: 'DISTINCTION',
    });

    expect(computeOverallMarksheetStats([50, 75, 62])).toEqual({
      averageScore: 62.33,
      overallClassification: 'MERIT',
    });
  });
});

describe('Marksheet Zod schemas', () => {
  it('validates numeric grades in [0, 100] and rejects out-of-range or invalid values', () => {
    const ok = UpsertGradeSchema.safeParse({
      assessmentId: 'assess-1',
      studentRecordId: 'stu-1',
      score: '72.5',
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.score).toBe(72.5);
    }

    const zeroOk = UpsertGradeSchema.safeParse({
      assessmentId: 'assess-1',
      studentRecordId: 'stu-1',
      score: 0,
    });
    expect(zeroOk.success).toBe(true);

    expect(
      UpsertGradeSchema.safeParse({
        assessmentId: 'assess-1',
        studentRecordId: 'stu-1',
        score: -1,
      }).success
    ).toBe(false);

    expect(
      UpsertGradeSchema.safeParse({
        assessmentId: 'assess-1',
        studentRecordId: 'stu-1',
        score: 100.1,
      }).success
    ).toBe(false);

    expect(
      UpsertGradeSchema.safeParse({
        assessmentId: 'assess-1',
        studentRecordId: 'stu-1',
        score: 'not-a-number',
      }).success
    ).toBe(false);

    expect(
      UpsertGradeSchema.safeParse({
        assessmentId: 'assess-1',
        studentRecordId: 'stu-1',
        score: '   ',
      }).success
    ).toBe(false);
  });

  it('validates per-student publish status input', () => {
    expect(
      SetStudentPublishSchema.safeParse({ studentRecordId: 'stu-1', isPublished: true }).success
    ).toBe(true);
    expect(
      SetStudentPublishSchema.safeParse({ studentRecordId: ' ', isPublished: false }).success
    ).toBe(false);
  });
});
