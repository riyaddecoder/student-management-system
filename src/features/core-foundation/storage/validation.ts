import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { AppError } from '@/lib/errors';
import { getEnv } from '@/lib/env';
import type { UploadPolicy } from '../contracts';

export const PDF_MIME_TYPE = 'application/pdf';
export const DOCX_MIME_TYPE =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

const EXTENSION_TO_MIME: Record<string, string> = {
  '.pdf': PDF_MIME_TYPE,
  '.docx': DOCX_MIME_TYPE,
};

export function getAssessmentUploadPolicy(): UploadPolicy {
  return {
    folder: 'submissions',
    maxBytes: getEnv().MAX_FILE_SIZE_MB * 1024 * 1024,
    allowedMimeTypes: [PDF_MIME_TYPE, DOCX_MIME_TYPE],
  };
}

export function sanitizeFilename(rawName: string): string {
  const base = path.basename(rawName || 'upload');
  const ext = path.extname(base).toLowerCase();
  const stem = base
    .slice(0, ext ? -ext.length : undefined)
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

  return `${stem || 'file'}${ext}`;
}

export function assertSafeObjectKey(key: string): string {
  if (!key || key.startsWith('/') || key.includes('\\') || key.includes('\0')) {
    throw new AppError('VALIDATION_ERROR', 'Invalid storage object key.');
  }
  const segments = key.split('/');
  if (segments.some((seg) => !seg || seg === '.' || seg === '..')) {
    throw new AppError('VALIDATION_ERROR', 'Invalid storage object key.');
  }
  return key;
}

export function buildObjectKey(folder: string, originalFilename: string): string {
  const cleanFolder = assertSafeObjectKey(folder.replace(/^\/+|\/+$/g, ''));
  const safeName = sanitizeFilename(originalFilename);
  return `${cleanFolder}/${randomUUID()}-${safeName}`;
}

export function inferMimeFromKey(storageKey: string): string {
  const ext = path.extname(storageKey).toLowerCase();
  return EXTENSION_TO_MIME[ext] ?? 'application/octet-stream';
}

function matchesMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (mimeType === PDF_MIME_TYPE) {
    return (
      buffer.length >= 5 &&
      buffer[0] === 0x25 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x44 &&
      buffer[3] === 0x46 &&
      buffer[4] === 0x2d
    );
  }

  if (mimeType === DOCX_MIME_TYPE) {
    return (
      buffer.length >= 4 &&
      buffer[0] === 0x50 &&
      buffer[1] === 0x4b &&
      buffer[2] === 0x03 &&
      buffer[3] === 0x04
    );
  }

  return true;
}

export async function validateUploadFile(
  file: File,
  policy: UploadPolicy
): Promise<{ buffer: Buffer; mimeType: string; originalName: string; sizeBytes: number }> {
  if (!file || file.size <= 0) {
    throw new AppError('VALIDATION_ERROR', 'Uploaded file cannot be empty.');
  }

  if (file.size > policy.maxBytes) {
    const maxMb = Math.round((policy.maxBytes / (1024 * 1024)) * 10) / 10;
    throw new AppError(
      'PAYLOAD_TOO_LARGE',
      `File exceeds the maximum allowed size of ${maxMb} MB.`
    );
  }

  const ext = path.extname(file.name).toLowerCase();
  const extMime = EXTENSION_TO_MIME[ext];
  const effectiveMime = file.type && file.type !== 'application/octet-stream' ? file.type : extMime;

  if (!effectiveMime || !policy.allowedMimeTypes.includes(effectiveMime)) {
    throw new AppError(
      'UNSUPPORTED_MEDIA_TYPE',
      'Unsupported file type. Only PDF and DOCX files are allowed.'
    );
  }

  if (extMime && extMime !== effectiveMime) {
    throw new AppError(
      'UNSUPPORTED_MEDIA_TYPE',
      'File extension does not match declared MIME type.'
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (!matchesMagicBytes(buffer, effectiveMime)) {
    throw new AppError(
      'UNSUPPORTED_MEDIA_TYPE',
      'File content does not match the allowed PDF or DOCX format.'
    );
  }

  return {
    buffer,
    mimeType: effectiveMime,
    originalName: path.basename(file.name),
    sizeBytes: buffer.length,
  };
}
