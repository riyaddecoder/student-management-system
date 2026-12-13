import type { ResultClassification } from './contracts';

export const GRADE_THRESHOLDS = {
  PASS: 40,
  MERIT: 60,
  DISTINCTION: 70,
} as const;

export const CLASSIFICATION_LABELS: Record<ResultClassification, string> = {
  DISTINCTION: 'Distinction',
  MERIT: 'Merit',
  PASS: 'Pass',
  FAIL: 'Fail',
};

export function roundScore(value: number): number {
  const rounded = Math.round(value * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function classifyScore(rawScore: number): ResultClassification {
  const score = roundScore(rawScore);
  if (score >= GRADE_THRESHOLDS.DISTINCTION) {
    return 'DISTINCTION';
  }
  if (score >= GRADE_THRESHOLDS.MERIT) {
    return 'MERIT';
  }
  if (score >= GRADE_THRESHOLDS.PASS) {
    return 'PASS';
  }
  return 'FAIL';
}

export function computeOverallMarksheetStats(scores: readonly number[]): {
  averageScore: number | null;
  overallClassification: ResultClassification | null;
} {
  if (scores.length === 0) {
    return { averageScore: null, overallClassification: null };
  }

  const total = scores.reduce((sum, s) => sum + s, 0);
  const averageScore = roundScore(total / scores.length);
  return {
    averageScore,
    overallClassification: classifyScore(averageScore),
  };
}
