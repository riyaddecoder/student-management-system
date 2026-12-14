import { z } from 'zod';

export const ENROLMENT_STATUSES = ['ENROLLED', 'DEFERRED', 'WITHDRAWN', 'COMPLETED'] as const;

export const EnrolmentStatusSchema = z.enum(ENROLMENT_STATUSES);

const DateOfBirthSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date of birth must be in YYYY-MM-DD format.')
  .refine((val) => {
    const parsed = new Date(`${val}T00:00:00.000Z`);
    if (Number.isNaN(parsed.getTime())) return false;
    const todayUtc = new Date().toISOString().slice(0, 10);
    return val < todayUtc && val >= '1900-01-01';
  }, 'Date of birth must be a valid past date.');

const BaseStudentFields = {
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(120),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .pipe(z.email('Please enter a valid email address.')),
  dateOfBirth: DateOfBirthSchema,
  programmeId: z.string().trim().min(1, 'Please select a valid programme.'),
  academicYear: z.coerce
    .number()
    .int('Academic year must be a whole number.')
    .min(2000, 'Academic year must be 2000 or later.')
    .max(2100, 'Academic year must be 2100 or earlier.'),
  status: EnrolmentStatusSchema.default('ENROLLED'),
};

export const CreateStudentSchema = z.object({
  ...BaseStudentFields,
  onboardingMode: z.enum(['invite', 'temp_password']).default('invite'),
  sendEmail: z.boolean().default(true),
});

export const UpdateStudentSchema = z.object({
  id: z.string().trim().min(1, 'Invalid student identifier.'),
  ...BaseStudentFields,
  status: EnrolmentStatusSchema,
});

export const StudentFilterSchema = z.object({
  query: z.string().trim().default(''),
  programmeId: z.string().trim().default(''),
  status: z.union([EnrolmentStatusSchema, z.literal('')]).default(''),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const CohortStudentLookupSchema = z.object({
  programmeId: z.string().trim().min(1, 'Please select a programme.'),
  academicYear: z.coerce
    .number()
    .int('Academic year must be a whole number.')
    .min(2000, 'Academic year must be 2000 or later.')
    .max(2100, 'Academic year must be 2100 or earlier.'),
  query: z.string().trim().max(120).default(''),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .default(20)
    .transform((value) => Math.min(value, 20)),
});

export type CreateStudentInput = z.infer<typeof CreateStudentSchema>;
export type UpdateStudentInput = z.infer<typeof UpdateStudentSchema>;
export type StudentFilterInput = z.infer<typeof StudentFilterSchema>;
export type CohortStudentLookupInput = z.infer<typeof CohortStudentLookupSchema>;
