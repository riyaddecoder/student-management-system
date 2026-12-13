# Spec: Core Foundation (`core-foundation`) — V1.1

- **Module ID:** `core-foundation` (Phase 0 in [capability-map.md](./capability-map.md))
- **Status:** Implemented (V1.1)
- **Source Intent:** [student-registry-system.md](../docs/intent/student-registry-system.md)

## Assumptions

The following defaults are assumed for `core-foundation` — correct any before approval:

1. **Session Strategy:** Authentication uses opaque, cryptographically random session tokens (`SHA-256` hashed in PostgreSQL `Session` table) stored in an `HttpOnly`, `SameSite=Lax` cookie (`Secure` in production), enabling instant server-side revocation on logout, deactivation, or password reset.
2. **Password Hashing:** Passwords use Node's built-in `crypto.scrypt` with per-user 16-byte random salt and `crypto.timingSafeEqual` verification (zero native C++ addon build dependencies).
3. **Onboarding & Password Delivery:**
   - Invite/setup tokens (`/auth/setup?token=...`, 48h TTL) and password-reset tokens (`/auth/reset-password?token=...`, 1h TTL) are stored as `SHA-256` hashes in `AuthToken` and invalidated atomically upon use.
   - Admin may also trigger a **Generate Temporary Password** action (12+ char random password stored hashed with `mustChangePassword = true`); the temporary password is shown once to Admin and optionally emailed via `MailProvider`. Users with `mustChangePassword = true` are forced to set a new password before accessing any protected route.
4. **Email Provider Fallback:** `MAIL_PROVIDER` supports `console` (default for local dev/tests — logs structured email payloads + links cleanly without external dependencies), `smtp` (`nodemailer`), and `resend` (HTTPS API).
5. **Storage Provider Scope:** `STORAGE_PROVIDER` supports `local` (default — writes under `./storage/uploads`, outside `public/`) and `s3` (covers AWS S3 and Cloudflare R2 via `@aws-sdk/client-s3` + `S3_ENDPOINT`). All uploads are validated (max size + MIME + file magic bytes) and served solely through an authenticated Route Handler (`/api/files/[...key]` or signed URL redirect).
6. **Next.js 16 Runtime Patterns:** Because `cacheComponents: true` and `partialPrefetching: true` are active in `next.config.ts`, `src/proxy.ts` (replacing deprecated `middleware.ts`) handles only optimistic cookie-presence routing, while real DB session + role checks (`requireUser()`, `requireRole()`) run in Server Components behind `<Suspense>` (`'use cache: private'` / DAL), Server Actions, and Route Handlers.
7. **Directory Refactor:** Move root `app/` into `src/app/` and map `@/*` → `./src/*` in `tsconfig.json` so all Phase 0–4 vertical feature modules live cleanly under `src/features/<module-id>/`.

---

## 1. Objective

Establish the shared infrastructure, security boundary, provider adapters, and application shell required by all four Registry workflows (`student-enrolment`, `fees-payments`, `assessment-submission`, `marksheet-results`), so each downstream feature phase can focus purely on its domain rules without duplicating auth, storage, mail, or database boilerplate.

### User Stories & Acceptance Criteria

#### US-0.1: Per-Role Authentication & Session Lifecycle
- **As a** Registry Administrator, Staff member, or Student,
- **I want** to sign in with email and password and have my role strictly enforced on every page, Server Action, and API route,
- **So that** students cannot access Admin/Staff workflows or other students' private data.
- **Acceptance Criteria:**
  - `loginAction` verifies email + password against active `User`, creates a DB `Session`, sets an `HttpOnly` cookie, and redirects to `/` (or to `/change-password` if `mustChangePassword` is true).
  - Unauthenticated requests to `/` (`http://localhost:3000/`) and other protected routes redirect immediately to `/login` (both optimistically in `src/proxy.ts` and authoritatively in DAL); API routes return `401 UNAUTHENTICATED`.
  - Requests where the authenticated user's role is not permitted return `403 FORBIDDEN` (API) or render an access-denied boundary / redirect (UI).
  - Logout deletes the `Session` row and clears the cookie.
  - Inactive users (`isActive = false`) cannot log in and existing sessions are rejected immediately.

#### US-0.2: Admin User Provisioning, Temporary Links, Reset & Email Delivery
- **As a** Registry Administrator,
- **I want** to create Staff/Admin accounts and manage onboarding/recovery (send temporary setup link, send password reset link, or generate/email a temporary password),
- **So that** users can securely activate or recover accounts without manual database edits.
- **Acceptance Criteria:**
  - Only `ADMIN` can access `/admin/users` and user-management actions.
  - Admin can create `ADMIN` or `STAFF` user accounts (Student accounts are provisioned via `UserProvisioningContract` called by `student-enrolment` in Phase 1).
  - Admin can trigger:
    1. **Invite / Setup Link:** creates single-use hashed `AuthToken` (`PURPOSE=INVITE`), sends email via `MailProvider`, and returns the one-time setup URL once for copying if needed.
    2. **Password Reset Link:** creates single-use hashed `AuthToken` (`PURPOSE=RESET`), revokes older unused reset tokens, and emails the link via `MailProvider` (also available via self-service "Forgot password" on `/forgot-password` without leaking whether an email exists).
    3. **Temporary Password:** generates a random one-time password, hashes it with `mustChangePassword = true`, revokes active sessions, optionally emails it via `MailProvider`, and shows it once in the Admin response.
  - Completing `/setup`, `/reset-password`, or `/change-password` enforces minimum password policy (min 8 chars, at least 1 letter & 1 number), clears `mustChangePassword`, marks the token `usedAt`, and revokes prior sessions.

#### US-0.3: Pluggable Common File Handler (`StorageProvider`)
- **As a** developer building Phase 3 (`assessment-submission`) or future upload workflows,
- **I want** a single typed file-handler module enforcing limits, MIME/magic-byte verification, and `.env`-switchable storage backends,
- **So that** saving files locally works out of the box and switching to S3 or Cloudflare R2 requires only `.env` changes.
- **Acceptance Criteria:**
  - `StorageProvider` exposes `upload()`, `getDownload()`, and `remove()` behind one module contract (`src/features/core-foundation/storage/`).
  - Upload validation enforces configurable max size (`MAX_FILE_SIZE_MB`, default `10`), extension/MIME allowlist, and magic-byte inspection (`%PDF-` for PDF, `PK\x03\x04` ZIP container signature for DOCX).
  - `STORAGE_PROVIDER=local` writes files under `STORAGE_LOCAL_DIR` using sanitized UUID-prefixed object keys (preventing path traversal and overwriting) — never inside `public/`.
  - `STORAGE_PROVIDER=s3` uses `@aws-sdk/client-s3` configured by `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, and `S3_SECRET_ACCESS_KEY` (compatible with both AWS S3 and Cloudflare R2).
  - `/api/files/[...key]` verifies session + authorization policy callback before streaming local files or issuing a short-lived signed S3/R2 download.

#### US-0.4: Shared App Shell, Database Baseline & Audit Log
- **As a** user or evaluator running the project,
- **I want** a clean PostgreSQL/Prisma schema, Docker Compose Postgres setup, `.env.example`, idempotent demo seed, and a role-aware Shadcn UI shell,
- **So that** the app builds, starts, and runs against a real database immediately.
- **Acceptance Criteria:**
  - `.env.example` documents every required & optional env var without real secrets; `.gitignore` ignores `.env*` while keeping `!.env.example`.
  - `docker-compose.yml` spins up PostgreSQL 16 cleanly for local dev and integration testing.
  - `prisma/seed.ts` idempotently seeds one `ADMIN`, one `STAFF`, and one `STUDENT` user (development/demo credentials documented in `README.md` / seed output).
  - Authenticated shell provides a persistent left sidebar on desktop and a native `<dialog>` slide-over navigation drawer on mobile (`modern-web-guidance` `navigation-drawer`), displaying role-scoped navigation items dynamically alongside the signed-in user summary and sign-out action.
  - Auth forms follow `modern-web-guidance` patterns (`autofill-sign-in-form` with `autocomplete="username"` / `current-password` / `new-password` and password visibility toggle, plus `:user-invalid` interaction-deferred feedback from `validate-input-after-interaction`), and typography applies `text-wrap: balance` / `pretty` (`improve-text-layout-and-legibility`).
  - `AuditLog` captures security/lifecycle mutations (`LOGIN_FAILED`, `USER_CREATED`, `INVITE_SENT`, `RESET_SENT`, `TEMP_PASSWORD_ISSUED`, `PASSWORD_CHANGED`, `USER_DEACTIVATED`).

---

## 2. Tech Stack

- **Framework:** Next.js `16.5.1` (App Router, `cacheComponents: true`, `partialPrefetching: true`, `reactCompiler: true`)
- **UI & Language:** React `19.3.1`, TypeScript `^5.9.3` (strict mode), Tailwind CSS `4.3.5`, Shadcn UI primitives (`lucide-react`, `class-variance-authority`, `clsx`, `tailwind-merge`)
- **Database & ORM:** PostgreSQL `16` + Prisma ORM (`prisma` + `@prisma/client`)
- **Validation & Env:** `zod` for boundary DTOs and startup env schema validation
- **Mail & Storage Adapters:** `nodemailer` (SMTP), `fetch` (Resend API), `@aws-sdk/client-s3` & `@aws-sdk/s3-request-presigner` (S3 / Cloudflare R2), Node `node:fs/promises` (Local)
- **Testing:** `vitest` (v5), `@testing-library/react`, `@testing-library/dom`, `jsdom`, `@playwright/test`
- **Package Manager:** `pnpm@12.29.0` on Node `v24.x`

---

## 3. Commands

```bash
# Database (local PostgreSQL via Docker)
docker compose up -d postgres
pnpm db:migrate          # prisma migrate dev
pnpm db:generate         # prisma generate
pnpm db:seed             # tsx prisma/seed.ts

# Development & Production Build
pnpm dev                 # next dev
pnpm build               # next build
pnpm start               # next start

# Quality Checks
pnpm typecheck           # tsc --noEmit
pnpm lint                # eslint .
pnpm test                # vitest run
pnpm test:watch          # vitest
pnpm test:coverage       # vitest run --coverage
pnpm test:e2e            # playwright test
```

---

## 4. Project Structure

```text
.
├── .env.example                          # Documented env vars (committed; no secrets)
├── docker-compose.yml                    # Local PostgreSQL 16 service
├── next.config.ts                        # Next 16 config (cacheComponents, reactCompiler)
├── prisma/
│   ├── schema.prisma                     # Single schema grouped by phase comments
│   ├── migrations/                       # Committed Prisma migrations
│   └── seed.ts                           # Idempotent base seed (Admin, Staff, Student)
├── storage/                              # Git-ignored local upload root (./storage/uploads)
├── spec/
│   ├── capability-map.md
│   └── SPEC-core-foundation.md
├── src/
│   ├── proxy.ts                          # Next 16 optimistic session-cookie route filter
│   ├── app/
│   │   ├── layout.tsx                    # Root layout, theme, fonts
│   │   ├── (auth)/
│   │   │   ├── login/page.tsx
│   │   │   ├── forgot-password/page.tsx
│   │   │   ├── setup/page.tsx
│   │   │   ├── reset-password/page.tsx
│   │   │   └── change-password/page.tsx
│   │   ├── (app)/
│   │   │   ├── layout.tsx                # Authenticated left-sidebar shell + Suspense user context
│   │   │   ├── page.tsx                  # Authenticated home `/` (redirects unauthenticated to /login)
│   │   │   └── admin/users/page.tsx      # Admin user & onboarding management
│   │   └── api/
│   │       ├── health/route.ts           # DB + storage readiness probe
│   │       ├── auth/logout/route.ts
│   │       └── files/[...key]/route.ts   # Authenticated file download/stream route
│   ├── components/
│   │   ├── ui/                           # Shadcn UI primitives (native dialog, responsive table)
│   │   ├── auth/                         # AuthShell, LoginForm, PasswordActionForm
│   │   ├── admin/                        # UsersTable, CreateUserDialog, UserOnboardingActions
│   │   └── layout/                       # AppShell (left sidebar), MobileNavDrawer
│   ├── lib/
│   │   ├── env.ts                        # Zod-validated environment configuration
│   │   ├── db.ts                         # Singleton PrismaClient
│   │   ├── errors.ts                     # AppError, APIError, ActionResult<T>
│   │   └── utils.ts                      # cn() and shared formatting helpers
│   └── features/
│       └── core-foundation/
│           ├── contracts.ts              # Public interfaces exported to Phases 1-4
│           ├── auth/                     # Password hashing, sessions, DAL guards, tokens
│           ├── users/                    # Admin user CRUD, onboarding actions, Zod schemas
│           ├── mail/                     # MailProvider interface + console/smtp/resend
│           ├── storage/                  # StorageProvider interface + local/s3-r2 + validation
│           └── audit/                    # AuditLog writer
├── tests/
│   ├── unit/core-foundation/             # Password, token, env, file validation, adapters
│   └── integration/core-foundation/      # Session lifecycle, RBAC, token single-use DB tests
└── e2e/
    └── core-foundation.spec.ts           # Login, role guard, setup/reset, forced password change
```

---

## 5. Boundary Contracts & Data Model

### Public Interfaces (`src/features/core-foundation/contracts.ts`)

1. **Auth & RBAC Contract:**
   - `Role = 'ADMIN' | 'STAFF' | 'STUDENT'`
   - `AuthUser = { id: string; email: string; name: string; role: Role; mustChangePassword: boolean }`
   - `getCurrentUser(): Promise<AuthUser | null>` (reads request session cookie behind `<Suspense>` and verifies active DB session)
   - `requireUser(): Promise<AuthUser>` (redirects to `/login` in Server Components or throws `UNAUTHENTICATED`)
   - `requireRole(allowed: readonly Role[]): Promise<AuthUser>` (checks `user.role` and `mustChangePassword`; throws `FORBIDDEN` / redirects cleanly)
   - `UserProvisioningContract`:
     - `provisionUserWithInvite(input: { email: string; name: string; role: Role; sendEmail: boolean }): Promise<{ userId: string; setupUrl: string }>`
     - `issueTemporaryPassword(userId: string, options: { sendEmail: boolean }): Promise<{ tempPassword: string }>`

2. **Consistent Error & Action Envelope:**
   ```typescript
   export type ErrorCode =
     | 'VALIDATION_ERROR'
     | 'UNAUTHENTICATED'
     | 'FORBIDDEN'
     | 'NOT_FOUND'
     | 'CONFLICT'
     | 'RATE_LIMITED'
     | 'PAYLOAD_TOO_LARGE'
     | 'UNSUPPORTED_MEDIA_TYPE'
     | 'INTERNAL_ERROR';

   export interface APIError {
     error: {
       code: ErrorCode;
       message: string;
       details?: Record<string, string[]>;
     };
   }

   export type ActionResult<T> =
     | { ok: true; data: T }
     | { ok: false; error: APIError['error'] };
   ```

3. **MailProvider Contract:**
   ```typescript
   export interface MailMessage {
     to: string;
     subject: string;
     text: string;
     html: string;
   }

   export interface MailProvider {
     send(message: MailMessage): Promise<{ messageId: string; provider: 'console' | 'smtp' | 'resend' }>;
   }
   ```

4. **StorageProvider Contract (File Handler):**
   ```typescript
   export interface UploadPolicy {
     folder: string;                    // e.g., "submissions"
     maxBytes: number;                  // defaults from MAX_FILE_SIZE_MB
     allowedMimeTypes: readonly string[]; // e.g., PDF & DOCX
   }

   export interface StoredFileMeta {
     storageKey: string;
     originalName: string;
     mimeType: string;
     sizeBytes: number;
     provider: 'local' | 's3';
   }

   export interface StorageProvider {
     upload(file: File, policy: UploadPolicy): Promise<StoredFileMeta>;
     getDownload(storageKey: string): Promise<
       | { kind: 'stream'; stream: ReadableStream<Uint8Array>; contentType?: string }
       | { kind: 'redirect'; signedUrl: string }
     >;
     remove(storageKey: string): Promise<void>;
   }
   ```

### Prisma Schema Section (`// === Phase 0: Core Foundation ===`)

- `enum Role { ADMIN STAFF STUDENT }`
- `enum AuthTokenPurpose { INVITE RESET }`
- `model User`: `id (cuid)`, `email (unique)`, `name`, `passwordHash (nullable until setup)`, `role`, `isActive (default true)`, `mustChangePassword (default false)`, `createdAt`, `updatedAt`
- `model Session`: `id (cuid)`, `tokenHash (unique)`, `userId (FK User, cascade)`, `expiresAt`, `createdAt`
- `model AuthToken`: `id (cuid)`, `tokenHash (unique)`, `purpose`, `userId (FK User, cascade)`, `expiresAt`, `usedAt (nullable)`, `createdAt`
- `model AuditLog`: `id (cuid)`, `actorId (nullable FK User)`, `action`, `targetType`, `targetId (nullable)`, `metadata (Json?)`, `createdAt`

---

## 6. Code Style

Validate at boundaries with Zod, delegate to typed server services, and return uniform `ActionResult<T>` / `APIError` shapes:

```typescript
// src/features/core-foundation/users/actions.ts
'use server';

import { z } from 'zod';
import { requireRole } from '@/features/core-foundation/auth/dal';
import { toActionError, type ActionResult } from '@/lib/errors';
import { issueResetLinkForUser } from './service';

const IssueResetSchema = z.object({
  userId: z.string().cuid(),
  sendEmail: z.boolean().default(true),
});

export async function issueResetLinkAction(
  input: z.infer<typeof IssueResetSchema>
): Promise<ActionResult<{ resetUrl: string; emailed: boolean }>> {
  try {
    const actor = await requireRole(['ADMIN']);
    const parsed = IssueResetSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid reset request.',
          details: parsed.error.flatten().fieldErrors,
        },
      };
    }

    const result = await issueResetLinkForUser({
      actorId: actor.id,
      targetUserId: parsed.data.userId,
      sendEmail: parsed.data.sendEmail,
    });

    return { ok: true, data: result };
  } catch (err) {
    return toActionError(err);
  }
}
```

Conventions:
- Named exports preferred (`export function ...`); `server-only` imported at top of DB/auth/storage/mail modules.
- Strict TypeScript (`noImplicitAny`, no `any`, no `@ts-ignore` / `eslint-disable`).
- All dynamic session/cookie reads wrapped in `<Suspense>` boundaries (`cacheComponents: true`).

---

## 7. Testing Strategy

- **Unit Tests (`tests/unit/core-foundation/*.test.ts` via Vitest):**
  - Password hashing/verification (`scrypt` + timing-safe compare) & password strength rules
  - Token generation/hashing, expiry checks, single-use behavior
  - `env.ts` validation (valid defaults vs. missing `S3_*` / `SMTP_*` when enabled)
  - `StorageProvider` upload validation (max size cutoff, MIME spoofing caught by magic-byte check, path traversal sanitization, local write/read/delete in temp dir)
  - `MailProvider` console adapter formatting & provider selection
  - Target: ≥ 90% branch coverage on auth, token, validation, and storage security logic.
- **Integration Tests (`tests/integration/core-foundation/*.test.ts` against PostgreSQL):**
  - Full user invite → setup password → login → session check → password reset → old session invalidation
  - Temp password (`mustChangePassword`) enforcement
  - Role guard rejections (`401`/`403`)
- **E2E Tests (`e2e/core-foundation.spec.ts` via Playwright):**
  - Sign-in flows per role (`ADMIN`, `STAFF`, `STUDENT`), forbidden access check (`/admin/users` blocked for `STAFF`/`STUDENT`), Admin issuing invite/reset link + temp password and completing forced password change.

---

## 8. Boundaries

- **Always do:**
  - Validate every incoming body/form payload with Zod at the Server Action or Route Handler boundary.
  - Enforce `requireUser()` / `requireRole()` in the Data Access Layer regardless of `src/proxy.ts`.
  - Keep `core-foundation` free of imports from Phases 1–4.
  - Run `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm build` before concluding any implementation slice.
- **Ask first:**
  - Changing session duration, password complexity thresholds, or adding new OAuth/external auth dependencies.
  - Modifying `.env.example` keys once downstream phases depend on them.
  - Changing `StorageProvider` or `MailProvider` interface signatures after approval.
- **Never do:**
  - Commit `.env`, credentials, private keys, or uploaded files (`storage/` must be git-ignored).
  - Store uploaded user files inside `public/` or serve them without session + authorization checks.
  - Store plaintext passwords or plaintext invite/reset/session tokens in PostgreSQL.
  - Mock database records in React `useState`.

---

## 9. Success Criteria

Phase 0 (`core-foundation`) is complete when ALL of the following are verified:

1. Fresh clone + `cp .env.example .env` + `docker compose up -d postgres` + `pnpm db:migrate` + `pnpm db:seed` + `pnpm dev` boots cleanly with zero errors.
2. Unauthenticated `GET /` redirects to `/login`; `ADMIN`, `STAFF`, and `STUDENT` seeded users can sign in and land on `/` with role-scoped left-sidebar navigation; non-Admin access to `/admin/users` fails with `403` / access denied.
3. Admin can create a user, send a one-time setup link, send a password-reset link, and generate/email a temporary password (`mustChangePassword = true` blocks navigation until password is changed).
4. `MailProvider` sends via console in default `.env` and switches cleanly to `smtp` or `resend` via `MAIL_PROVIDER` without code changes.
5. `StorageProvider` uploads, validates size + magic bytes, stores locally outside `public/`, serves via authenticated `/api/files/[...key]`, and switches to `s3` (S3/R2) purely via `.env` config (`STORAGE_PROVIDER=s3`).
6. `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`, and `e2e/core-foundation.spec.ts` all pass.

---

## 10. Out of Scope (Deferred)

- **Phases 1–4 domain models & UIs** (`student-enrolment`, `fees-payments`, `assessment-submission`, `marksheet-results`) — specified in their own `spec/SPEC-<module-id>.md` documents.
- **Third-party OAuth / SSO (Google, Microsoft Entra)** — V2 backlog; email+password + tokenized onboarding meets V1 requirements.
- **Async background job queue for email retries** — V2 backlog; synchronous `MailProvider.send()` with explicit error reporting is sufficient for V1 Registry scale.
- **Antivirus / ClamAV upload scanning** — V2 backlog; strict magic-byte, MIME, and size limits handle V1 security.
- **Account self-registration** — Registry controls student/staff provisioning; self-signup is out of scope.

---

## 11. Resolved Decisions

1. **S3/R2 SDK included in Phase 0:** `@aws-sdk/client-s3` and `@aws-sdk/s3-request-presigner` are installed so `STORAGE_PROVIDER=s3` works immediately via `.env`.
2. **Admin user management scope:** `/admin/users` allows Admin to deactivate/reactivate any account (`ADMIN`, `STAFF`, `STUDENT`), while Student profile fields remain strictly in Phase 1 (`student-enrolment`).
3. **Clean `/login` & `/` root home:** `/login` stays clean without embedded demo passwords (seeded credentials live in `README.md`), and `/` serves as the authenticated home route while redirecting unauthenticated visitors to `/login`.
