import { z } from 'zod';

export const CreateAssessmentSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, 'Assessment title must be at least 3 characters.')
    .max(140, 'Assessment title cannot exceed 140 characters.'),
  moduleCode: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, 'Module code must be at least 2 characters.')
    .max(20, 'Module code cannot exceed 20 characters.'),
  moduleName: z
    .string()
    .trim()
    .min(2, 'Module name must be at least 2 characters.')
    .max(120, 'Module name cannot exceed 120 characters.'),
  programmeId: z.string().trim().min(1, 'Please select a programme.'),
  academicYear: z.coerce
    .number()
    .int('Academic year must be a whole number.')
    .min(2000, 'Academic year must be 2000 or later.')
    .max(2100, 'Academic year must be 2100 or earlier.'),
  targetStudentId: z
    .string()
    .trim()
    .nullish()
    .transform((val) => (val && val.length > 0 ? val : null)),
  deadline: z
    .string()
    .trim()
    .min(1, 'Submission deadline is required.')
    .transform((val, ctx) => {
      const parsed = new Date(val);
      if (Number.isNaN(parsed.getTime())) {
        ctx.addIssue({
          code: 'custom',
          message: 'Please provide a valid submission deadline.',
        });
        return z.NEVER;
      }
      return parsed;
    }),
  isOpen: z.boolean().default(true),
});

export const ToggleAssessmentOpenSchema = z.object({
  assessmentId: z.string().trim().min(1, 'Invalid assessment identifier.'),
  isOpen: z.boolean(),
});

export type CreateAssessmentInput = z.infer<typeof CreateAssessmentSchema>;
export type ToggleAssessmentOpenInput = z.infer<typeof ToggleAssessmentOpenSchema>;
