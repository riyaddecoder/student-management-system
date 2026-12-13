import { getEnv, type AppEnv } from '@/lib/env';
import type { StorageProvider } from '../contracts';
import { LocalStorageProvider } from './local-provider';
import { S3StorageProvider } from './s3-provider';

/**
 * Instantiates the configured StorageProvider strictly from validated environment settings.
 */
export function createStorageProvider(env: AppEnv): StorageProvider {
  if (env.STORAGE_PROVIDER === 's3') {
    return new S3StorageProvider(env);
  }
  return new LocalStorageProvider(env.STORAGE_LOCAL_DIR);
}

export function getStorageProvider(): StorageProvider {
  return createStorageProvider(getEnv());
}
