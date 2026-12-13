import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AuthUser, StorageProvider } from '@/features/core-foundation/contracts';
import { handleFileDownloadRequest } from '@/features/core-foundation/storage/access';
import { LocalStorageProvider } from '@/features/core-foundation/storage/local-provider';
import { PDF_MIME_TYPE } from '@/features/core-foundation/storage/validation';

const ADMIN_USER: AuthUser = {
  id: 'admin-1',
  email: 'admin@registry.local',
  name: 'Admin',
  role: 'ADMIN',
  mustChangePassword: false,
};

const STUDENT_USER: AuthUser = {
  id: 'student-1',
  email: 'student@registry.local',
  name: 'Student',
  role: 'STUDENT',
  mustChangePassword: false,
};

describe('authenticated file download handler', () => {
  let tempDir: string;
  let storage: LocalStorageProvider;
  let storedKey: string;

  beforeAll(async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), 'sms-file-access-'));
    storage = new LocalStorageProvider(tempDir);
    const pdf = new File([Buffer.from('%PDF-1.5\nfile-body')], 'submission.pdf', {
      type: PDF_MIME_TYPE,
    });
    const meta = await storage.upload(pdf, {
      folder: 'submissions',
      maxBytes: 1024 * 1024,
      allowedMimeTypes: [PDF_MIME_TYPE],
    });
    storedKey = meta.storageKey;
  });

  afterAll(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  it('rejects unauthenticated callers with 401 UNAUTHENTICATED', async () => {
    const res = await handleFileDownloadRequest(storedKey.split('/'), {
      user: null,
      storage,
    });

    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({
      error: { code: 'UNAUTHENTICATED' },
    });
  });

  it('rejects students under default policy with 403 FORBIDDEN unless explicitly authorized', async () => {
    const denied = await handleFileDownloadRequest(storedKey.split('/'), {
      user: STUDENT_USER,
      storage,
    });
    expect(denied.status).toBe(403);

    const allowed = await handleFileDownloadRequest(storedKey.split('/'), {
      user: STUDENT_USER,
      storage,
      authorizeFileAccess: async () => true,
    });
    expect(allowed.status).toBe(200);
  });

  it('rejects traversal keys and missing files cleanly', async () => {
    const traversal = await handleFileDownloadRequest(['submissions', '..', 'secret.pdf'], {
      user: ADMIN_USER,
      storage,
    });
    expect(traversal.status).toBe(422);

    const missing = await handleFileDownloadRequest(['submissions', 'does-not-exist.pdf'], {
      user: ADMIN_USER,
      storage,
    });
    expect(missing.status).toBe(404);
  });

  it('streams local files with attachment & nosniff headers and redirects for S3', async () => {
    const res = await handleFileDownloadRequest(storedKey.split('/'), {
      user: ADMIN_USER,
      storage,
    });

    expect(res.status).toBe(200);
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(res.headers.get('Content-Disposition')).toContain('attachment;');
    expect(await res.text()).toContain('%PDF-1.5');

    const mockS3Storage: StorageProvider = {
      upload: async () => {
        throw new Error('unused');
      },
      getDownload: async () => ({
        kind: 'redirect',
        signedUrl: 'https://r2.example.com/signed-url',
      }),
      remove: async () => {},
    };

    const redirectRes = await handleFileDownloadRequest(['submissions', 'abc.pdf'], {
      user: ADMIN_USER,
      storage: mockS3Storage,
    });
    expect(redirectRes.status).toBe(302);
    expect(redirectRes.headers.get('Location')).toBe('https://r2.example.com/signed-url');
  });
});
