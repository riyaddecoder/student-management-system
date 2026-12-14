import { z } from 'zod';
import { roundScore } from './domain';

const ScoreSchema = z
  .union([z.string(), z.number()])
  .transform((val, ctx) => {
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (!trimmed || !/^-?\d+(\.\d+)?$/.test(trimmed)) {
        ctx.addIssue({
          code: 'custom',
          message: 'Enter a valid numeric grade between 0 and 100.',
        });
        return z.NEVER;
      }
      val = Number(trimmed);
    }

    if (!Number.isFinite(val) || val < 0 || val > 100) {
      ctx.addIssue({
        code: 'custom',
        message: 'Grade must be between 0 and 100.',
      });
      return z.NEVER;
    }

    return roundScore(val);
  });

export const UpsertGradeSchema = z.object({
  assessmentId: z.string().trim().min(1, 'Assessment identifier is required.'),
  studentRecordId: z.string().trim().min(1, 'Student identifier is required.'),
  score: ScoreSchema,
});

export const SetStudentPublishSchema = z.object({
  studentRecordId: z.string().trim().min(1, 'Student identifier is required.'),
  isPublished: z.boolean(),
});

export type UpsertGradeInput = z.infer<typeof UpsertGradeSchema>;
export type SetStudentPublishInput = z.infer<typeof SetStudentPublishSchema>;
