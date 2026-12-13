import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parseEnv } from '@/lib/env';
import { AppError } from '@/lib/errors';
import { createStorageProvider } from '@/features/core-foundation/storage';
import { LocalStorageProvider } from '@/features/core-foundation/storage/local-provider';
import {
  assertSafeObjectKey,
  DOCX_MIME_TYPE,
  PDF_MIME_TYPE,
  validateUploadFile,
} from '@/features/core-foundation/storage/validation';

function makeFile(bytes: Uint8Array, name: string, type: string): File {
  return new File([Buffer.from(bytes)], name, { type });
}

describe('storage validation & magic bytes', () => {
  const policy = {
    folder: 'submissions',
    maxBytes: 1024,
    allowedMimeTypes: [PDF_MIME_TYPE, DOCX_MIME_TYPE] as const,
  };

  it('accepts valid PDF and DOCX files with matching magic bytes', async () => {
    const pdf = makeFile(Buffer.from('%PDF-1.7\nhello'), 'essay.pdf', PDF_MIME_TYPE);
    const docx = makeFile(
      new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]),
      'report.docx',
      DOCX_MIME_TYPE
    );

    const pdfResult = await validateUploadFile(pdf, policy);
    const docxResult = await validateUploadFile(docx, policy);

    expect(pdfResult.mimeType).toBe(PDF_MIME_TYPE);
    expect(docxResult.mimeType).toBe(DOCX_MIME_TYPE);
  });

  it('rejects oversized files with PAYLOAD_TOO_LARGE', async () => {
    const oversized = makeFile(new Uint8Array(2048).fill(0x25), 'big.pdf', PDF_MIME_TYPE);

    await expect(validateUploadFile(oversized, policy)).rejects.toMatchObject({
      code: 'PAYLOAD_TOO_LARGE',
    });
  });

  it('rejects disallowed MIME types and spoofed magic bytes with UNSUPPORTED_MEDIA_TYPE', async () => {
    const exe = makeFile(Buffer.from('MZ...'), 'malware.exe', 'application/octet-stream');
    await expect(validateUploadFile(exe, policy)).rejects.toMatchObject({
      code: 'UNSUPPORTED_MEDIA_TYPE',
    });

    const spoofedPdf = makeFile(Buffer.from('NOT-A-PDF-AT-ALL'), 'fake.pdf', PDF_MIME_TYPE);
    await expect(validateUploadFile(spoofedPdf, policy)).rejects.toMatchObject({
      code: 'UNSUPPORTED_MEDIA_TYPE',
    });
  });

  it('rejects path traversal in object keys', () => {
    expect(() => assertSafeObjectKey('../etc/passwd')).toThrow(AppError);
    expect(() => assertSafeObjectKey('/abs/path.pdf')).toThrow(AppError);
    expect(() => assertSafeObjectKey('submissions/..\\secret.pdf')).toThrow(AppError);
    expect(assertSafeObjectKey('submissions/uuid-report.pdf')).toBe('submissions/uuid-report.pdf');
  });
});

describe('LocalStorageProvider & factory', () => {
  let tempDir: string;

  beforeAll(async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), 'sms-storage-test-'));
  });

  afterAll(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  it('uploads, streams back, and removes files safely in local directory', async () => {
    const provider = new LocalStorageProvider(tempDir);
    const file = makeFile(Buffer.from('%PDF-1.4\ncontent'), 'Assignment 1.pdf', PDF_MIME_TYPE);

    const meta = await provider.upload(file, {
      folder: 'submissions',
      maxBytes: 10_000,
      allowedMimeTypes: [PDF_MIME_TYPE],
    });

    expect(meta.provider).toBe('local');
    expect(meta.storageKey).toMatch(/^submissions\/.+-assignment-1\.pdf$/);

    const downloaded = await provider.getDownload(meta.storageKey);
    expect(downloaded.kind).toBe('stream');
    if (downloaded.kind === 'stream') {
      const text = await new Response(downloaded.stream).text();
      expect(text).toContain('%PDF-1.4');
    }

    await provider.remove(meta.storageKey);
    await expect(provider.getDownload(meta.storageKey)).rejects.toMatchObject({
      code: 'NOT_FOUND',
    });
  });

  it('selects local or s3 provider based purely on env configuration', () => {
    const localEnv = parseEnv({
      DATABASE_URL: 'postgresql://postgres:postgres@localhost:5435/student_registry',
      AUTH_SECRET: 'test-secret-key-with-at-least-32-characters',
      STORAGE_PROVIDER: 'local',
      STORAGE_LOCAL_DIR: tempDir,
    });
    expect(createStorageProvider(localEnv).constructor.name).toBe('LocalStorageProvider');

    const s3Env = parseEnv({
      DATABASE_URL: 'postgresql://postgres:postgres@localhost:5435/student_registry',
      AUTH_SECRET: 'test-secret-key-with-at-least-32-characters',
      STORAGE_PROVIDER: 's3',
      S3_ENDPOINT: 'https://r2.example.com',
      S3_BUCKET: 'registry-uploads',
      S3_ACCESS_KEY_ID: 'key',
      S3_SECRET_ACCESS_KEY: 'secret',
    });
    expect(createStorageProvider(s3Env).constructor.name).toBe('S3StorageProvider');
  });
});
