# Tasks: Core Foundation (`core-foundation` — Phase 0)

**Plan:** [plan.md](./plan.md)  
**Spec:** [SPEC-core-foundation.md](../../../spec/SPEC-core-foundation.md)  
**Standing Quality Gate:** Every task must satisfy both its task-level acceptance criteria and the project [Definition of Done](../../../.agents/skills/planning-and-task-breakdown/references/shared/definition-of-done.md).

---

## Task 1: Refactor Next.js entry into `src/app/` and configure `.gitignore` / `.env.example`

**Description:** Move the existing starter `app/` directory into `src/app/`, update TypeScript path mapping (`@/*` → `./src/*`) so all Phase 0–4 vertical modules live cleanly under `src/`, allow `.env.example` in `.gitignore` while ignoring `.env*` and `./storage/`, and commit `.env.example` documenting all Phase 0 environment variables without secrets.

**Acceptance criteria:**
- [x] `app/` is moved cleanly to `src/app/` and `tsconfig.json` resolves `@/*` to `./src/*`.
- [x] `.gitignore` keeps `!.env.example`, ignores `.env*`, and ignores `/storage`.
- [x] `.env.example` documents `DATABASE_URL`, `AUTH_SECRET`, `APP_URL`, `MAIL_PROVIDER`, `SMTP_*`, `RESEND_API_KEY`, `MAIL_FROM`, `STORAGE_PROVIDER`, `STORAGE_LOCAL_DIR`, `MAX_FILE_SIZE_MB`, and `S3_*` with safe placeholder values only.

**Verification:**
- [x] Build succeeds: `pnpm build`
- [x] Lint passes: `pnpm lint`
- [x] Manual check: `git status` shows `.env.example` tracked and zero root `app/` files remaining.

**Dependencies:** None

**Files likely touched:**
- `src/app/{layout.tsx,globals.css,page.tsx,favicon.ico}`
- `tsconfig.json`
- `.gitignore`
- `.env.example`

**Estimated scope:** Medium (4–5 files)

---

## Task 2: Install Phase 0 dependencies, configure Vitest, and add `env.ts` & `errors.ts`

**Description:** Install Phase 0 runtime and test packages (`prisma`, `@prisma/client`, `zod`, `server-only`, `nodemailer`, `@types/nodemailer`, `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`, `lucide-react`, `clsx`, `tailwind-merge`, `class-variance-authority`, `vitest`, `@vitejs/plugin-react`, `jsdom`, `@testing-library/react`, `@testing-library/dom`, `vite-tsconfig-paths`, `tsx`), configure `vitest.config.mts` and `package.json` scripts, and implement Zod-validated env parsing (`src/lib/env.ts`) and unified error envelopes (`src/lib/errors.ts`).

**Acceptance criteria:**
- [x] `src/lib/env.ts` parses env vars once, defaults `MAIL_PROVIDER=console` and `STORAGE_PROVIDER=local`, and throws descriptive errors if `smtp`/`resend`/`s3` is selected without required credentials.
- [x] `src/lib/errors.ts` defines `AppError`, `ErrorCode`, `APIError`, `ActionResult<T>`, and `toActionError()` mapping domain errors to HTTP statuses cleanly.
- [x] Unit tests cover default env parsing, invalid/missing conditional env vars, and `toActionError` mapping.

**Verification:**
- [x] Tests pass: `pnpm test -- tests/unit/core-foundation/env.test.ts`
- [x] Typecheck passes: `pnpm typecheck`

**Dependencies:** Task 1

**Files likely touched:**
- `package.json`
- `vitest.config.mts`
- `src/lib/env.ts`
- `src/lib/errors.ts`
- `tests/unit/core-foundation/env.test.ts`

**Estimated scope:** Medium (5 files)

---

## Task 3: Set up Docker PostgreSQL, Prisma Phase 0 schema, `src/lib/db.ts`, and seed script

**Description:** Add `docker-compose.yml` running PostgreSQL 16, initialize `prisma/schema.prisma` with the `// === Phase 0: Core Foundation ===` models (`Role`, `AuthTokenPurpose`, `User`, `Session`, `AuthToken`, `AuditLog`), create the initial migration, add the singleton Prisma client (`src/lib/db.ts`), and implement an idempotent `prisma/seed.ts` creating one `ADMIN`, one `STAFF`, and one `STUDENT` development user.

**Acceptance criteria:**
- [x] `docker compose up -d postgres` starts a healthy PostgreSQL 16 container matching `.env.example`.
- [x] `prisma/schema.prisma` defines `User`, `Session`, `AuthToken`, and `AuditLog` with appropriate indexes and cascade deletes, and initial migration is committed.
- [x] `pnpm db:seed` runs idempotently multiple times without duplicating seeded users.

**Verification:**
- [x] Migration & seed pass: `pnpm db:migrate && pnpm db:seed && pnpm db:seed`
- [x] Typecheck passes: `pnpm typecheck`
- [x] Manual check: Inspect seeded users in Postgres (`ADMIN`, `STAFF`, `STUDENT` present with hashed passwords).

**Dependencies:** Task 2

**Files likely touched:**
- `docker-compose.yml`
- `prisma/schema.prisma`
- `prisma/migrations/`
- `src/lib/db.ts`
- `prisma/seed.ts`

**Estimated scope:** Medium (5 files)

---

## Checkpoint: Baseline & Database (After Tasks 1–3)
- [x] `docker compose up -d postgres && pnpm db:migrate && pnpm db:seed` passes
- [x] `pnpm typecheck && pnpm lint && pnpm test && pnpm build` pass cleanly
- [x] `.env.example` contains no real secrets and `git status` ignores `.env`

---

## Task 4: Implement password hashing, opaque DB session helpers, and `AuditLog` writer

**Description:** Implement `scrypt` password hashing with per-user 16-byte random salt and `timingSafeEqual` verification, password policy validation (min 8 chars, at least 1 letter and 1 number), DB-backed opaque session lifecycle (`SHA-256` token hashing, expiry, cookie helpers, revocation), and `recordAuditEvent()` writing to `AuditLog`.

**Acceptance criteria:**
- [x] `hashPassword` / `verifyPassword` reject wrong passwords and handle malformed hashes safely without timing leaks.
- [x] `createSession`, `validateSessionToken`, `revokeSession`, and `revokeAllUserSessions` never store plaintext session tokens in PostgreSQL.
- [x] `recordAuditEvent` persists actor, action, target type/id, and structured metadata.

**Verification:**
- [x] Tests pass: `pnpm test -- tests/unit/core-foundation/password.test.ts`
- [x] Typecheck passes: `pnpm typecheck`

**Dependencies:** Task 3

**Files likely touched:**
- `src/features/core-foundation/auth/password.ts`
- `src/features/core-foundation/auth/session.ts`
- `src/features/core-foundation/audit/service.ts`
- `tests/unit/core-foundation/password.test.ts`

**Estimated scope:** Medium (4 files)

---

## Task 5: Define `contracts.ts`, DAL auth guards (`dal.ts`), and Next.js 16 `src/proxy.ts`

**Description:** Create `src/features/core-foundation/contracts.ts` exporting stable boundary interfaces (`Role`, `AuthUser`, `AuthGuard`, `UserProvisioningContract`, `MailProvider`, `StorageProvider`, `UploadPolicy`) for Phases 1–4, implement `getCurrentUser()` (`'use cache: private'`), `requireUser()`, and `requireRole()` in `auth/dal.ts`, and add `src/proxy.ts` for optimistic cookie-presence routing on protected prefixes.

**Acceptance criteria:**
- [x] `requireUser()` and `requireRole(allowed)` reject missing/expired/inactive sessions with `UNAUTHENTICATED`/`FORBIDDEN` (or UI redirect) and enforce `mustChangePassword` redirects.
- [x] `src/proxy.ts` excludes `_next/static`, `_next/image`, `/api/health`, `/login`, `/setup`, `/forgot-password`, and `/reset-password` cleanly.
- [x] Integration tests against PostgreSQL verify active session, expired session, deactivated user rejection, and role enforcement.

**Verification:**
- [x] Tests pass: `pnpm test -- tests/integration/core-foundation/auth-session.test.ts`
- [x] Typecheck passes: `pnpm typecheck`

**Dependencies:** Task 4

**Files likely touched:**
- `src/features/core-foundation/contracts.ts`
- `src/features/core-foundation/auth/dal.ts`
- `src/proxy.ts`
- `tests/integration/core-foundation/auth-session.test.ts`

**Estimated scope:** Medium (4 files)

---

## Task 6: Build Login, Logout, and Health Check vertical slice

**Description:** Implement `loginAction` (Zod validation, `verifyPassword`, `Session` creation, `LOGIN_FAILED` audit logging, role or `/change-password` redirect), the `/login` page and client form (`useActionState`), `POST /api/auth/logout`, and `GET /api/health` checking database readiness.

**Acceptance criteria:**
- [x] Valid credentials set the `HttpOnly`, `SameSite=Lax` cookie and redirect to `/dashboard` (or `/change-password` when `mustChangePassword = true`).
- [x] Invalid email/password returns a uniform error message (`Invalid email or password`) without leaking user existence and records `LOGIN_FAILED` in `AuditLog`.
- [x] `POST /api/auth/logout` deletes the DB session row and clears the cookie; `GET /api/health` returns `200` with DB status.

**Verification:**
- [x] Build succeeds: `pnpm build`
- [x] Lint & typecheck pass: `pnpm typecheck && pnpm lint`
- [x] Manual check: Log in as seeded `ADMIN` at `/login`, hit `/api/health`, and log out.

**Dependencies:** Task 5

**Files likely touched:**
- `src/features/core-foundation/auth/actions.ts`
- `src/app/(auth)/login/page.tsx`
- `src/components/auth/login-form.tsx`
- `src/app/api/auth/logout/route.ts`
- `src/app/api/health/route.ts`

**Estimated scope:** Medium (5 files)

---

## Checkpoint: Authentication & Sessions (After Tasks 4–6)
- [x] All unit and integration auth tests pass
- [x] Application builds cleanly with `cacheComponents: true`
- [x] Sign-in, session cookie persistence, health check, and logout work end-to-end

---

## Task 7: Implement `.env`-switchable `MailProvider` and `AuthToken` service

**Description:** Implement `MailProvider` (`console` structured logger default, `smtp` via `nodemailer`, `resend` via HTTPS `fetch`) selected via `MAIL_PROVIDER`, transactional email templates for setup/reset/temp-password, and `AuthToken` create/consume logic (`SHA-256` hashed tokens, `48h` invite / `1h` reset TTL, atomic single-use `usedAt` update).

**Acceptance criteria:**
- [x] `getMailProvider()` returns `ConsoleMailProvider`, `SmtpMailProvider`, or `ResendMailProvider` solely from `.env` configuration.
- [x] `consumeAuthToken()` rejects expired, wrong-purpose, or already-used tokens atomically inside a transaction.
- [x] Unit tests verify token hashing, expiry, single-use replay rejection, and mail provider switching.

**Verification:**
- [x] Tests pass: `pnpm test -- tests/unit/core-foundation/mail-and-tokens.test.ts`
- [x] Typecheck passes: `pnpm typecheck`

**Dependencies:** Task 3

**Files likely touched:**
- `src/features/core-foundation/mail/provider.ts`
- `src/features/core-foundation/auth/tokens.ts`
- `src/features/core-foundation/auth/email-templates.ts`
- `tests/unit/core-foundation/mail-and-tokens.test.ts`

**Estimated scope:** Medium (4 files)

---

## Task 8: Implement `UserProvisioningContract` and Admin user onboarding actions

**Description:** Implement `users/service.ts`, Zod schemas (`users/schemas.ts`), and Admin-only Server Actions (`users/actions.ts`) covering `provisionUserWithInvite` (for Phase 1 reuse), creating `ADMIN`/`STAFF` accounts, issuing one-time setup links, issuing password-reset links, generating/emailing forced-change temporary passwords (`mustChangePassword = true`), toggling `isActive`, and writing `AuditLog` entries.

**Acceptance criteria:**
- [x] Only `ADMIN` can invoke user-management actions; `STAFF` and `STUDENT` calls fail with `FORBIDDEN`.
- [x] Issuing a reset link revokes previous unused reset tokens for that user; issuing a temporary password revokes active `Session` rows and sets `mustChangePassword = true`.
- [x] Integration tests verify invite creation, reset issuance, temp-password session revocation, and `AuditLog` persistence.

**Verification:**
- [x] Tests pass: `pnpm test -- tests/integration/core-foundation/onboarding.test.ts`
- [x] Typecheck passes: `pnpm typecheck`

**Dependencies:** Task 5, Task 7

**Files likely touched:**
- `src/features/core-foundation/users/schemas.ts`
- `src/features/core-foundation/users/service.ts`
- `src/features/core-foundation/users/actions.ts`
- `tests/integration/core-foundation/onboarding.test.ts`

**Estimated scope:** Medium (4 files)

---

## Task 9: Build self-service auth UI pages (`/setup`, `/forgot-password`, `/reset-password`, `/change-password`)

**Description:** Implement the password setup, forgot-password, reset-password, and forced change-password pages plus their shared form component and Server Actions so users can complete onboarding invites, recover passwords, and rotate temporary passwords.

**Acceptance criteria:**
- [x] `/setup?token=...` and `/reset-password?token=...` validate password policy, consume the token atomically, clear `mustChangePassword`, revoke prior sessions, and redirect to `/login`.
- [x] `/forgot-password` accepts any email and displays a uniform confirmation message regardless of whether an account exists.
- [x] `/change-password` requires an active session, updates the password hash, clears `mustChangePassword`, and redirects to `/dashboard`.

**Verification:**
- [x] Build & lint pass: `pnpm typecheck && pnpm lint && pnpm build`
- [x] Manual check: Generate an invite/reset link from tests or console mail log and complete password setup in browser.

**Dependencies:** Task 6, Task 8

**Files likely touched:**
- `src/components/auth/password-action-form.tsx`
- `src/app/(auth)/setup/page.tsx`
- `src/app/(auth)/forgot-password/page.tsx`
- `src/app/(auth)/reset-password/page.tsx`
- `src/app/(auth)/change-password/page.tsx`

**Estimated scope:** Medium (5 files)

---

## Checkpoint: Onboarding & Recovery (After Tasks 7–9)
- [x] Full onboarding & password lifecycle integration tests pass
- [x] Application builds and lints cleanly with zero errors

---

## Task 10: Implement file validation and `.env`-switchable `StorageProvider` (`local` & `s3`/R2)

**Description:** Implement the common file handler under `src/features/core-foundation/storage/`: centralized upload policy validation (max size from `MAX_FILE_SIZE_MB`, extension/MIME check, and magic-byte inspection for `%PDF-` and ZIP/DOCX `PK\x03\x04`), `LocalStorageProvider` writing sanitized UUID keys under `STORAGE_LOCAL_DIR` outside `public/`, and `S3StorageProvider` using `@aws-sdk/client-s3` + presigner (`S3_ENDPOINT`, `S3_BUCKET`, `S3_REGION`, credentials) for AWS S3 and Cloudflare R2.

**Acceptance criteria:**
- [x] Rejects oversized files (`PAYLOAD_TOO_LARGE`), disallowed MIME types, and files whose magic bytes do not match PDF or DOCX (`UNSUPPORTED_MEDIA_TYPE`).
- [x] Sanitizes filenames and rejects path traversal (`..`, slashes) before building object keys.
- [x] `getStorageProvider()` switches cleanly between `local` and `s3` via `STORAGE_PROVIDER` in `.env`.

**Verification:**
- [x] Tests pass: `pnpm test -- tests/unit/core-foundation/storage.test.ts`
- [x] Typecheck passes: `pnpm typecheck`

**Dependencies:** Task 2

**Files likely touched:**
- `src/features/core-foundation/storage/validation.ts`
- `src/features/core-foundation/storage/local-provider.ts`
- `src/features/core-foundation/storage/s3-provider.ts`
- `src/features/core-foundation/storage/index.ts`
- `tests/unit/core-foundation/storage.test.ts`

**Estimated scope:** Medium (5 files)

---

## Task 11: Implement authenticated file download handler (`/api/files/[...key]`)

**Description:** Create an extensible file authorization policy registry (`storage/access.ts`, allowing Phase 3 to register ownership checks later while checking valid session + `ADMIN`/`STAFF` or scoped access in Phase 0) and wire `GET /api/files/[...key]` to stream local files or redirect to short-lived S3/R2 signed URLs.

**Acceptance criteria:**
- [x] Unauthenticated requests to `/api/files/...` return `401 UNAUTHENTICATED`.
- [x] Keys containing traversal patterns or nonexistent files return `400`/`404` cleanly without leaking server paths.
- [x] Local downloads return `Content-Disposition: attachment` and `X-Content-Type-Options: nosniff`; S3 downloads redirect to a short-lived signed URL.

**Verification:**
- [x] Tests pass: `pnpm test -- tests/integration/core-foundation/file-access.test.ts`
- [x] Typecheck passes: `pnpm typecheck`

**Dependencies:** Task 5, Task 10

**Files likely touched:**
- `src/features/core-foundation/storage/access.ts`
- `src/app/api/files/[...key]/route.ts`
- `tests/integration/core-foundation/file-access.test.ts`

**Estimated scope:** Medium (3 files)

---

## Checkpoint: File Handler (After Tasks 10–11)
- [x] Storage unit tests (magic bytes, size limits, local CRUD, S3 config) and `/api/files` auth tests pass
- [x] Application builds cleanly

---

## Task 12: Initialize Shadcn UI primitives and styling tokens

**Description:** Configure Shadcn UI (`components.json`), add `src/lib/utils.ts` (`cn()`), align `src/app/globals.css` theme tokens cleanly for Tailwind CSS v4, and install core Shadcn primitives (`button`, `card`, `input`, `label`, `badge`, `table`, `dialog`, `select`).

**Acceptance criteria:**
- [x] `src/components/ui/*` primitives compile cleanly under TypeScript strict mode and React 19.
- [x] `src/app/globals.css` preserves Tailwind v4 `@import "tailwindcss";` and defines clean accessible surface/foreground/border tokens.

**Verification:**
- [x] Build & typecheck pass: `pnpm typecheck && pnpm build`

**Dependencies:** Task 2

**Files likely touched:**
- `components.json`
- `src/lib/utils.ts`
- `src/app/globals.css`
- `src/components/ui/` (generated Shadcn components)

**Estimated scope:** Small (configuration + generated UI primitives)

---

## Task 13: Build role-aware `AppShell`, `(app)/layout.tsx`, and `/dashboard`

**Description:** Build the authenticated application shell (`AppShell` sidebar/topbar + `UserMenu` with sign-out), wrap session resolution cleanly behind `<Suspense>` in `src/app/(app)/layout.tsx` (`cacheComponents: true` compliant), implement `/dashboard` showing the user's role summary and ready navigation slots for Phases 1–4, and update `src/app/page.tsx` to route appropriately.

**Acceptance criteria:**
- [x] Unauthenticated requests to `/dashboard` redirect to `/login`; authenticated users with `mustChangePassword = true` redirect to `/change-password`.
- [x] Navigation displays role-appropriate links (`ADMIN` sees Users & future Registry links; `STAFF`/`STUDENT` only see permitted items).
- [x] `pnpm build` completes with zero `cacheComponents` dynamic-access errors.

**Verification:**
- [x] Build & lint pass: `pnpm typecheck && pnpm lint && pnpm build`
- [x] Manual check: Sign in as `ADMIN`, `STAFF`, and `STUDENT` and verify sidebar items match each role.

**Dependencies:** Task 6, Task 12

**Files likely touched:**
- `src/components/layout/app-shell.tsx`
- `src/components/layout/user-menu.tsx`
- `src/app/(app)/layout.tsx`
- `src/app/(app)/dashboard/page.tsx`
- `src/app/page.tsx`

**Estimated scope:** Medium (5 files)

---

## Task 14: Build Admin User & Onboarding Management UI (`/admin/users`)

**Description:** Implement `/admin/users` protected by `requireRole(['ADMIN'])` with a user directory table (status, role, last setup/must-change indicator), a Create User dialog (`ADMIN`/`STAFF` with invite or temp-password option), and row actions to send/copy invite link, send reset link, generate/email temporary password (displayed once in modal), or deactivate/reactivate an account.

**Acceptance criteria:**
- [x] `STAFF` and `STUDENT` users navigating to `/admin/users` are blocked with a clear 403/Access Denied boundary.
- [x] Admin can create a Staff/Admin account, trigger and copy a setup link, trigger a reset link, issue a temp password (shown once), and toggle active status with immediate UI refresh.

**Verification:**
- [x] Build & lint pass: `pnpm typecheck && pnpm lint && pnpm build`
- [x] Manual check: Create a Staff account in `/admin/users`, copy the invite link, open it in a private window, set password, and log in.

**Dependencies:** Task 8, Task 9, Task 13

**Files likely touched:**
- `src/app/(app)/admin/users/page.tsx`
- `src/components/admin/users-table.tsx`
- `src/components/admin/create-user-dialog.tsx`
- `src/components/admin/user-onboarding-actions.tsx`

**Estimated scope:** Medium (4 files)

---

## Task 15: Add Playwright E2E suite, `README.md`, and verify Phase 0 Definition of Done

**Description:** Configure Playwright (`playwright.config.ts`), write `e2e/core-foundation.spec.ts` covering login per role, role access isolation, invite setup flow, password reset flow, forced temporary-password rotation, and `/api/files` auth protection, and write `README.md` with setup instructions, `.env` guide (local vs. S3/R2 and console vs. SMTP/Resend), and seeded dev credentials.

**Acceptance criteria:**
- [x] `e2e/core-foundation.spec.ts` passes cleanly against the running app + PostgreSQL.
- [x] `README.md` documents local Docker setup, migrations, seed accounts, and `.env` switching for mail & storage.
- [x] Every item in `SPEC-core-foundation.md` Section 9 (Success Criteria) passes.

**Verification:**
- [x] Full check passes: `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:e2e`

**Dependencies:** Task 11, Task 14

**Files likely touched:**
- `playwright.config.ts`
- `e2e/core-foundation.spec.ts`
- `README.md`

**Estimated scope:** Medium (3 files)

---

## Checkpoint: Phase 0 (`core-foundation`) Complete (After Tasks 12–15)
- [x] All unit, integration, and Playwright E2E tests pass (`pnpm test && pnpm test:e2e`)
- [x] `pnpm typecheck && pnpm lint && pnpm build` pass with zero errors or suppressed checks
- [x] All `SPEC-core-foundation.md` Success Criteria verified against live PostgreSQL
- [x] Ready for human review before moving to Phase 1 (`student-enrolment`) spec/implementation
