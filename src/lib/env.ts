import { z } from 'zod';

const BooleanStringSchema = z
  .enum(['true', 'false'])
  .optional()
  .transform((val) => val === 'true');

const EnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
    AUTH_SECRET: z
      .string()
      .min(32, 'AUTH_SECRET must be at least 32 characters long'),
    APP_URL: z.url('APP_URL must be a valid URL').default('http://localhost:3000'),

    MAIL_PROVIDER: z.enum(['console', 'smtp', 'resend']).default('console'),
    MAIL_FROM: z
      .string()
      .min(1)
      .default('Registry Admin <noreply@registry.local>'),
    SMTP_HOST: z.string().optional(),
    SMTP_PORT: z.coerce.number().int().positive().default(587),
    SMTP_USER: z.string().optional(),
    SMTP_PASS: z.string().optional(),
    SMTP_SECURE: BooleanStringSchema,
    RESEND_API_KEY: z.string().optional(),

    STORAGE_PROVIDER: z.enum(['local', 's3']).default('local'),
    STORAGE_LOCAL_DIR: z.string().min(1).default('./storage/uploads'),
    MAX_FILE_SIZE_MB: z.coerce.number().positive().max(100).default(10),

    S3_ENDPOINT: z.string().optional(),
    S3_REGION: z.string().min(1).default('auto'),
    S3_BUCKET: z.string().optional(),
    S3_ACCESS_KEY_ID: z.string().optional(),
    S3_SECRET_ACCESS_KEY: z.string().optional(),
    S3_FORCE_PATH_STYLE: z
      .enum(['true', 'false'])
      .optional()
      .transform((val) => val !== 'false'),
  })
  .superRefine((data, ctx) => {
    if (data.MAIL_PROVIDER === 'smtp') {
      const requiredSmtp = ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS'] as const;
      for (const field of requiredSmtp) {
        if (!data[field] || data[field].trim().length === 0) {
          ctx.addIssue({
            code: 'custom',
            path: [field],
            message: `${field} is required when MAIL_PROVIDER is "smtp"`,
          });
        }
      }
    }

    if (data.MAIL_PROVIDER === 'resend') {
      if (!data.RESEND_API_KEY || data.RESEND_API_KEY.trim().length === 0) {
        ctx.addIssue({
          code: 'custom',
          path: ['RESEND_API_KEY'],
          message: 'RESEND_API_KEY is required when MAIL_PROVIDER is "resend"',
        });
      }
    }

    if (data.STORAGE_PROVIDER === 's3') {
      const requiredS3 = ['S3_BUCKET', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY'] as const;
      for (const field of requiredS3) {
        if (!data[field] || data[field].trim().length === 0) {
          ctx.addIssue({
            code: 'custom',
            path: [field],
            message: `${field} is required when STORAGE_PROVIDER is "s3"`,
          });
        }
      }
    }
  });

export type AppEnv = z.infer<typeof EnvSchema>;

/**
 * Validates raw environment variables against the application contract.
 */
export function parseEnv(rawEnv: Record<string, string | undefined>): AppEnv {
  const normalized = Object.fromEntries(
    Object.entries(rawEnv).map(([key, value]) => [key, value === '' ? undefined : value])
  );
  const parsed = EnvSchema.safeParse(normalized);
  if (!parsed.success) {
    const messages = parsed.error.issues.map(
      (issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`
    );
    throw new Error(`Invalid environment configuration:\n${messages.join('\n')}`);
  }
  return parsed.data;
}

let cachedEnv: AppEnv | null = null;

/**
 * Returns the validated process environment configuration (cached per process).
 */
export function getEnv(): AppEnv {
  if (!cachedEnv) {
    cachedEnv = parseEnv(process.env);
  }
  return cachedEnv;
}

export function resetEnvCache(): void {
  cachedEnv = null;
}
