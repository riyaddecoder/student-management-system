import { createReadStream } from 'node:fs';
import { mkdir, stat, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { AppError } from '@/lib/errors';
import type {
  StorageDownloadResult,
  StorageProvider,
  StoredFileMeta,
  UploadPolicy,
} from '../contracts';
import {
  assertSafeObjectKey,
  buildObjectKey,
  inferMimeFromKey,
  validateUploadFile,
} from './validation';

/**
 * Stores uploaded files outside public/ on the local filesystem.
 */
export class LocalStorageProvider implements StorageProvider {
  private readonly rootDir: string;

  constructor(rootDir: string) {
    this.rootDir = path.resolve(rootDir);
  }

  private resolveSafePath(storageKey: string): string {
    const safeKey = assertSafeObjectKey(storageKey);
    const targetPath = path.resolve(this.rootDir, safeKey);
    if (!targetPath.startsWith(`${this.rootDir}${path.sep}`)) {
      throw new AppError('VALIDATION_ERROR', 'Invalid storage object path.');
    }
    return targetPath;
  }

  async upload(file: File, policy: UploadPolicy): Promise<StoredFileMeta> {
    const validated = await validateUploadFile(file, policy);
    const storageKey = buildObjectKey(policy.folder, validated.originalName);
    const fullPath = this.resolveSafePath(storageKey);

    await mkdir(path.dirname(fullPath), { recursive: true });
    await writeFile(fullPath, validated.buffer);

    return {
      storageKey,
      originalName: validated.originalName,
      mimeType: validated.mimeType,
      sizeBytes: validated.sizeBytes,
      provider: 'local',
    };
  }

  async getDownload(storageKey: string): Promise<StorageDownloadResult> {
    const fullPath = this.resolveSafePath(storageKey);
    try {
      const info = await stat(fullPath);
      if (!info.isFile()) {
        throw new AppError('NOT_FOUND', 'File not found.');
      }
    } catch (err) {
      if (err instanceof AppError) {
        throw err;
      }
      throw new AppError('NOT_FOUND', 'File not found.');
    }

    const nodeStream = createReadStream(fullPath);
    const stream = Readable.toWeb(nodeStream) as ReadableStream<Uint8Array>;
    return {
      kind: 'stream',
      stream,
      contentType: inferMimeFromKey(storageKey),
    };
  }

  async remove(storageKey: string): Promise<void> {
    const fullPath = this.resolveSafePath(storageKey);
    try {
      await unlink(fullPath);
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code !== 'ENOENT') {
        throw err;
      }
    }
  }
}
