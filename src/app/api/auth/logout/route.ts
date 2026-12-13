import {
  clearSessionCookie,
  readSessionCookieToken,
  revokeSessionByToken,
} from '@/features/core-foundation/auth/session';
import { toErrorResponse } from '@/lib/errors';

export async function POST(): Promise<Response> {
  try {
    const rawToken = await readSessionCookieToken();
    if (rawToken) {
      await revokeSessionByToken(rawToken);
    }
    await clearSessionCookie();
    return Response.json({ ok: true });
  } catch (err) {
    return toErrorResponse(err);
  }
}
