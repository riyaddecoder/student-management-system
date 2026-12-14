import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE_NAME } from '@/features/core-foundation/auth/session-constants';

const PROTECTED_PREFIXES = [
  '/admin',
  '/enrolment',
  '/fees',
  '/assessments',
  '/marksheets',
  '/change-password',
];

/**
 * Optimistic cookie-presence filter (Next.js 16 Proxy convention).
 * Authoritative session and RBAC checks still run inside the Data Access Layer.
 */
export function proxy(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;
  const hasSessionCookie = Boolean(request.cookies.get(SESSION_COOKIE_NAME)?.value);

  const isProtected =
    pathname === '/' ||
    PROTECTED_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    );

  if (isProtected && !hasSessionCookie) {
    const loginUrl = new URL('/login', request.url);
    if (pathname !== '/') {
      loginUrl.searchParams.set('next', pathname);
    }
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
};
