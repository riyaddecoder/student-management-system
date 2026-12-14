import { z } from 'zod';
import { parseCurrencyToCents } from './domain';

export const FEE_STATUSES = ['PAID', 'PARTIAL', 'UNPAID', 'OVERDUE'] as const;
export const FEE_FILTER_STATUSES = [...FEE_STATUSES, 'UNASSIGNED'] as const;

const IsoCalendarDateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format.')
  .refine((val) => {
    const parsed = new Date(`${val}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === val;
  }, 'Please enter a valid calendar date.');

const CurrencyInputSchema = z
  .union([z.string(), z.number()])
  .transform((val, ctx) => {
    const cents = parseCurrencyToCents(val);
    if (cents === null) {
      ctx.addIssue({
        code: 'custom',
        message: 'Enter a valid positive amount (up to 2 decimal places).',
      });
      return z.NEVER;
    }
    return cents;
  });

export const UpsertProgrammeFeeSchema = z
  .object({
    programmeId: z.string().trim().min(1, 'Please select a programme.'),
    academicYear: z.coerce
      .number()
      .int('Academic year must be a whole number.')
      .min(2000, 'Academic year must be 2000 or later.')
      .max(2100, 'Academic year must be 2100 or earlier.'),
    amount: CurrencyInputSchema,
    dueDate: IsoCalendarDateSchema,
  })
  .transform(({ amount, ...rest }) => ({
    ...rest,
    amountCents: amount,
  }));

export const AssignStudentFeeSchema = z.object({
  studentRecordId: z.string().trim().min(1, 'Invalid student identifier.'),
});

export const RecordPaymentSchema = z
  .object({
    studentFeeId: z.string().trim().min(1, 'Invalid student fee identifier.'),
    amount: CurrencyInputSchema,
    paymentDate: IsoCalendarDateSchema,
    referenceNumber: z
      .string()
      .trim()
      .min(2, 'Reference number must be at least 2 characters.')
      .max(64, 'Reference number cannot exceed 64 characters.'),
    notes: z
      .string()
      .trim()
      .max(240, 'Notes cannot exceed 240 characters.')
      .optional()
      .transform((val) => (val && val.length > 0 ? val : null)),
  })
  .transform(({ amount, ...rest }) => ({
    ...rest,
    amountCents: amount,
  }));

export const FeeFilterSchema = z.object({
  query: z.string().trim().default(''),
  programmeId: z.string().trim().default(''),
  status: z.union([z.enum(FEE_FILTER_STATUSES), z.literal('')]).default(''),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const PaymentTransactionFilterSchema = z.object({
  query: z.string().trim().default(''),
  programmeId: z.string().trim().default(''),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const ProgrammeFeeFilterSchema = z.object({
  programmeId: z.string().trim().default(''),
  academicYear: z
    .union([z.coerce.number().int().min(2000).max(2100), z.literal('')])
    .default(''),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export type UpsertProgrammeFeeInput = z.infer<typeof UpsertProgrammeFeeSchema>;
export type AssignStudentFeeInput = z.infer<typeof AssignStudentFeeSchema>;
export type RecordPaymentInput = z.infer<typeof RecordPaymentSchema>;
export type FeeFilterInput = z.infer<typeof FeeFilterSchema>;
export type PaymentTransactionFilterInput = z.infer<typeof PaymentTransactionFilterSchema>;
export type ProgrammeFeeFilterInput = z.infer<typeof ProgrammeFeeFilterSchema>;
export type FeeFilterStatus = (typeof FEE_FILTER_STATUSES)[number];
