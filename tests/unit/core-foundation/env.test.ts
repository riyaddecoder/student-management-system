import { describe, expect, it } from 'vitest';
import { parseEnv } from '@/lib/env';
import { AppError, ERROR_HTTP_STATUS, toActionError, toErrorResponse } from '@/lib/errors';

const BASE_ENV = {
  DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/student_registry',
  AUTH_SECRET: 'a-very-long-random-secret-key-at-least-32-chars',
};

describe('parseEnv', () => {
  it('applies safe local defaults when optional provider settings are omitted', () => {
    const env = parseEnv(BASE_ENV);

    expect(env.MAIL_PROVIDER).toBe('console');
    expect(env.STORAGE_PROVIDER).toBe('local');
    expect(env.STORAGE_LOCAL_DIR).toBe('./storage/uploads');
    expect(env.MAX_FILE_SIZE_MB).toBe(10);
    expect(env.APP_URL).toBe('http://localhost:3000');
  });

  it('rejects missing DATABASE_URL or short AUTH_SECRET', () => {
    expect(() => parseEnv({ ...BASE_ENV, DATABASE_URL: '' })).toThrow(/DATABASE_URL/);
    expect(() => parseEnv({ ...BASE_ENV, AUTH_SECRET: 'too-short' })).toThrow(/AUTH_SECRET/);
  });

  it('requires SMTP credentials when MAIL_PROVIDER is smtp', () => {
    expect(() => parseEnv({ ...BASE_ENV, MAIL_PROVIDER: 'smtp' })).toThrow(/SMTP_HOST/);

    const valid = parseEnv({
      ...BASE_ENV,
      MAIL_PROVIDER: 'smtp',
      SMTP_HOST: 'smtp.example.com',
      SMTP_PORT: '465',
      SMTP_USER: 'user',
      SMTP_PASS: 'pass',
      SMTP_SECURE: 'true',
    });
    expect(valid.SMTP_PORT).toBe(465);
    expect(valid.SMTP_SECURE).toBe(true);
  });

  it('requires RESEND_API_KEY when MAIL_PROVIDER is resend', () => {
    expect(() => parseEnv({ ...BASE_ENV, MAIL_PROVIDER: 'resend' })).toThrow(/RESEND_API_KEY/);

    const valid = parseEnv({
      ...BASE_ENV,
      MAIL_PROVIDER: 'resend',
      RESEND_API_KEY: 're_test_123',
    });
    expect(valid.RESEND_API_KEY).toBe('re_test_123');
  });

  it('requires S3 credentials when STORAGE_PROVIDER is s3', () => {
    expect(() => parseEnv({ ...BASE_ENV, STORAGE_PROVIDER: 's3' })).toThrow(/S3_BUCKET/);

    const valid = parseEnv({
      ...BASE_ENV,
      STORAGE_PROVIDER: 's3',
      S3_ENDPOINT: 'https://account.r2.cloudflarestorage.com',
      S3_BUCKET: 'registry-files',
      S3_ACCESS_KEY_ID: 'key',
      S3_SECRET_ACCESS_KEY: 'secret',
    });
    expect(valid.STORAGE_PROVIDER).toBe('s3');
    expect(valid.S3_BUCKET).toBe('registry-files');
    expect(valid.S3_FORCE_PATH_STYLE).toBe(true);
  });
});

describe('errors', () => {
  it('maps AppError to ActionResult and JSON HTTP Response cleanly', async () => {
    const err = new AppError('FORBIDDEN', 'Admin access required', { role: ['Requires ADMIN'] });

    expect(ERROR_HTTP_STATUS.FORBIDDEN).toBe(403);
    expect(toActionError(err)).toEqual({
      ok: false,
      error: {
        code: 'FORBIDDEN',
        message: 'Admin access required',
        details: { role: ['Requires ADMIN'] },
      },
    });

    const response = toErrorResponse(err);
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      error: {
        code: 'FORBIDDEN',
        message: 'Admin access required',
        details: { role: ['Requires ADMIN'] },
      },
    });
  });

  it('masks unknown errors as INTERNAL_ERROR without leaking stack details', async () => {
    const result = toActionError(new Error('Sensitive DB connection string leak'));

    expect(result).toEqual({
      ok: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred.',
      },
    });

    const response = toErrorResponse(new Error('secret'));
    expect(response.status).toBe(500);
  });
});
