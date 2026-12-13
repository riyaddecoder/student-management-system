import '@/features/assessment-submission/file-policy';
import { getCurrentUser } from '@/features/core-foundation/auth/dal';
import { getStorageProvider } from '@/features/core-foundation/storage';
import { handleFileDownloadRequest } from '@/features/core-foundation/storage/access';

export async function GET(
  _request: Request,
  context: { params: Promise<{ key: string[] }> }
): Promise<Response> {
  const [user, { key }] = await Promise.all([getCurrentUser(), context.params]);
  return handleFileDownloadRequest(key, {
    user,
    storage: getStorageProvider(),
  });
}
