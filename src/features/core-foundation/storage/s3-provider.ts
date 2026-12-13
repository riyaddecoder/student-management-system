import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { AppEnv } from '@/lib/env';
import type {
  StorageDownloadResult,
  StorageProvider,
  StoredFileMeta,
  UploadPolicy,
} from '../contracts';
import { assertSafeObjectKey, buildObjectKey, validateUploadFile } from './validation';

/**
 * S3-compatible object storage adapter supporting both AWS S3 and Cloudflare R2.
 */
export class S3StorageProvider implements StorageProvider {
  private readonly client: S3Client;
  private readonly bucket: string;

  constructor(env: AppEnv) {
    this.bucket = env.S3_BUCKET!;
    this.client = new S3Client({
      region: env.S3_REGION,
      endpoint: env.S3_ENDPOINT || undefined,
      forcePathStyle: env.S3_FORCE_PATH_STYLE,
      credentials: {
        accessKeyId: env.S3_ACCESS_KEY_ID!,
        secretAccessKey: env.S3_SECRET_ACCESS_KEY!,
      },
    });
  }

  async upload(file: File, policy: UploadPolicy): Promise<StoredFileMeta> {
    const validated = await validateUploadFile(file, policy);
    const storageKey = buildObjectKey(policy.folder, validated.originalName);

    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: storageKey,
        Body: validated.buffer,
        ContentType: validated.mimeType,
        ContentLength: validated.sizeBytes,
      })
    );

    return {
      storageKey,
      originalName: validated.originalName,
      mimeType: validated.mimeType,
      sizeBytes: validated.sizeBytes,
      provider: 's3',
    };
  }

  async getDownload(storageKey: string): Promise<StorageDownloadResult> {
    const safeKey = assertSafeObjectKey(storageKey);
    const signedUrl = await getSignedUrl(
      this.client,
      new GetObjectCommand({
        Bucket: this.bucket,
        Key: safeKey,
      }),
      { expiresIn: 120 }
    );

    return {
      kind: 'redirect',
      signedUrl,
    };
  }

  async remove(storageKey: string): Promise<void> {
    const safeKey = assertSafeObjectKey(storageKey);
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: safeKey,
      })
    );
  }
}
