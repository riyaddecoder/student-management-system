import { db } from '@/lib/db';
import { getEnv } from '@/lib/env';

export async function GET(): Promise<Response> {
  try {
    const env = getEnv();
    await db.$queryRaw`SELECT 1`;
    return Response.json({
      status: 'ok',
      db: 'connected',
      mailProvider: env.MAIL_PROVIDER,
      storageProvider: env.STORAGE_PROVIDER,
    });
  } catch (err) {
    console.error('[Health] Database check failed:', err);
    return Response.json(
      {
        status: 'error',
        db: 'disconnected',
      },
      { status: 503 }
    );
  }
}
