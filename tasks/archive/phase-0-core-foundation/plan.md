# Implementation Plan: Core Foundation (`core-foundation` — Phase 0)

**Source spec:** [SPEC-core-foundation.md](../../../spec/SPEC-core-foundation.md)  
**Capability map:** [capability-map.md](../../../spec/capability-map.md)  
**Task tracker:** [todo.md](./todo.md)

## Overview

Implement Phase 0 (`core-foundation`) of the Student Management Registry application in Next.js 16.5.1 (App Router with `cacheComponents: true`), PostgreSQL 16 + Prisma, and Tailwind CSS v4 + Shadcn UI. The work delivers strict per-role authentication (`ADMIN`, `STAFF`, `STUDENT`), Admin user onboarding and password lifecycle (invite/setup links, password-reset links, forced-change temporary passwords), an `.env`-switchable `MailProvider` (`console` / `smtp` / `resend`), an `.env`-switchable `StorageProvider` (`local` / `s3` for S3 & Cloudflare R2) with file validation and authenticated downloads, `AuditLog`, and a shared role-aware application shell.

## Architecture Decisions

- **`src/` Layout with Next.js 16 Patterns:** Move `app/` into `src/app/` (`@/*` → `./src/*` in `tsconfig.json`) so all five capability modules sit cleanly under `src/features/<module-id>/`. Use `src/proxy.ts` solely for optimistic cookie-presence routing while keeping real DB session and role validation in `src/features/core-foundation/auth/dal.ts` behind `<Suspense>` / `'use cache: private'` boundaries.
- **Revocable Opaque DB Sessions + `scrypt` Hashing:** Store `SHA-256` hashes of 32-byte opaque session tokens in `Session` and set an `HttpOnly`, `SameSite=Lax` cookie (`Secure` in production), enabling instant invalidation when Admin resets passwords, issues temporary passwords, or deactivates users. Hash passwords with Node's built-in `crypto.scrypt` + per-user random salt (`crypto.timingSafeEqual`).
- **Single-Use Hashed Onboarding Tokens:** `AuthToken` stores `SHA-256` hashes with explicit `purpose` (`INVITE` 48h TTL, `RESET` 1h TTL) and `usedAt` atomic consumption inside a Prisma transaction.
- **Clean Auth Route URLs:** Route group `src/app/(auth)/` serves `/login`, `/setup`, `/forgot-password`, `/reset-password`, and `/change-password` directly at clean paths matching `SPEC-core-foundation.md` Section 4.
- **Adapter Boundaries:** `MailProvider` (`console` default, `smtp`, `resend`) and `StorageProvider` (`local` outside `public/` default, `s3` via `@aws-sdk/client-s3` for S3/R2) resolve strictly from Zod-validated `src/lib/env.ts` so downstream phases never depend on transport details.

## Dependency Graph

```text
1. src/ refactor & .env.example ──▶ 2. Deps, Vitest, env.ts & errors.ts ──▶ 3. Docker Postgres, Prisma Phase 0, seed.ts
                                                                                    │
        ┌───────────────────────────────────────────────────────────────────────────┼────────────────────────────────────────┐
        ▼                                                                           ▼                                        ▼
4. Password, Session & AuditLog ──▶ 5. DAL guards & proxy.ts ──▶ 6. Login, Logout & Health      7. MailProvider & AuthTokens         10. StorageProvider (local + S3/R2)
                                                                                                         │                                   │
                                                                                                         ▼                                   ▼
                                                                                            8. UserProvisioning & Admin Actions   11. Authenticated /api/files/[...key]
                                                                                                         │
                                                                                                         ▼
                                                                                            9. Self-service Auth UI Pages
        └────────────────────────────────────────────────────────────────────────────────────────────────┴────────────────────────────────────────┘
                                                                                                         │
                                                                                                         ▼
                                                                             12. Shadcn UI primitives ──▶ 13. AppShell & Dashboard ──▶ 14. Admin Users UI ──▶ 15. Playwright E2E & README
```

## Task List

### Slice 1: Project Baseline & Database
- [x] Task 1: Refactor Next.js entry into `src/app/` and update `.gitignore` / `.env.example`
- [x] Task 2: Install Phase 0 dependencies, configure Vitest, and create `src/lib/env.ts` & `src/lib/errors.ts`
- [x] Task 3: Configure Docker PostgreSQL, Phase 0 `prisma/schema.prisma`, `src/lib/db.ts`, and `prisma/seed.ts`

### Checkpoint: Baseline & Database
- [x] `docker compose up -d postgres`, `pnpm db:migrate`, and `pnpm db:seed` succeed cleanly
- [x] `pnpm typecheck`, `pnpm lint`, `pnpm test`, and `pnpm build` pass

### Slice 2: Authentication, Sessions & `AuditLog`
- [x] Task 4: Implement `scrypt` password hashing, session token lifecycle, and `AuditLog` service
- [x] Task 5: Implement DAL auth guards (`contracts.ts`, `auth/dal.ts`) and `src/proxy.ts`
- [x] Task 6: Build login, logout, and readiness slice (`/login`, `/api/auth/logout`, `/api/health`)

### Checkpoint: Authentication & Sessions
- [x] Unit and Postgres integration tests for password, session revocation, and RBAC pass
- [x] Seeded `ADMIN`, `STAFF`, and `STUDENT` users can log in and out against real PostgreSQL

### Slice 3: Pluggable `MailProvider` & Account Onboarding
- [x] Task 7: Implement `.env`-switchable `MailProvider` (`console` / `smtp` / `resend`) and `AuthToken` service
- [x] Task 8: Implement `UserProvisioningContract` and Admin onboarding/recovery actions
- [x] Task 9: Build self-service auth UI pages (`/setup`, `/forgot-password`, `/reset-password`, `/change-password`)

### Checkpoint: Onboarding & Recovery
- [x] Integration tests verify single-use invite/reset links, session revocation on reset, and forced temp-password rotation
- [x] Full Next.js build succeeds with `<Suspense>` session boundaries

### Slice 4: Pluggable File Handler (`StorageProvider`) & Secure Downloads
- [x] Task 10: Implement file validation (size, MIME, magic bytes) and `.env`-switchable `StorageProvider` (`local` & `s3`/R2)
- [x] Task 11: Implement authenticated file download handler (`/api/files/[...key]`)

### Checkpoint: File Handler
- [x] Unit and integration tests verify max size rejection, spoofed MIME rejection, path traversal prevention, and `401` unauthenticated rejection

### Slice 5: UI Shell, Admin Users Console & E2E Verification
- [x] Task 12: Initialize Shadcn UI primitives and `src/lib/utils.ts`
- [x] Task 13: Build role-aware authenticated `AppShell`, `(app)/layout.tsx`, and `/dashboard`
- [x] Task 14: Build Admin user management UI (`/admin/users`)
- [x] Task 15: Add Playwright E2E suite, `README.md` runbook, and verify full Phase 0 Definition of Done

### Checkpoint: Phase 0 Complete
- [x] `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm build`, and `pnpm test:e2e` all pass
- [x] Ready for human review before specifying Phase 1 (`student-enrolment`)

## Parallelization Opportunities

- After **Checkpoint: Baseline & Database (Tasks 1–3)**, **Slice 2 (Tasks 4–6)**, **Task 7 (`MailProvider`)**, and **Slice 4 (Tasks 10–11)** can run in parallel if desired, provided `src/features/core-foundation/contracts.ts` is defined first.
- All Prisma migrations (`Task 3`) and `package.json` dependency installs (`Task 2`, `Task 12`) remain sequential.

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Next.js 16 `cacheComponents: true` build failure when reading `cookies()` outside `<Suspense>` | High | Wrap all `getCurrentUser()` UI reads inside `<Suspense>` and mark DAL reader with `'use cache: private'`; verify with `pnpm build` at every UI checkpoint. |
| React 19 / TypeScript 7 peer-dependency friction with Prisma or Shadcn packages | Medium | Install & verify `pnpm typecheck` + `pnpm build` early in Tasks 2–3 and Task 12 before feature slices build on top. |
| Plaintext temporary passwords exposed in logs or DB | High | Never log raw passwords (only log masked notices in `console` mail adapter or show once over TLS/Admin UI response), store only `scrypt` hashes, and enforce `mustChangePassword = true`. |
| Local uploads accidentally exposed or vulnerable to path traversal | High | Store outside `public/` (`./storage/uploads`), use UUID-prefixed sanitized keys, reject `..` segments, inspect magic bytes, and serve solely via `/api/files/[...key]` after auth checks. |
| S3/R2 provider drifting from local provider behavior | Medium | Define unit tests against shared `StorageProvider` contract and validate `S3_*` env vars strictly in `env.ts`. |

## Open Questions

1. **S3/R2 SDK now vs. deferred:** Plan assumes installing `@aws-sdk/client-s3` and `@aws-sdk/s3-request-presigner` in Task 2 so `STORAGE_PROVIDER=s3` works immediately via `.env` (per `SPEC-core-foundation.md` Open Question 1).
2. **Admin deactivation scope:** Plan assumes Admin can deactivate/reactivate any user (`ADMIN`, `STAFF`, `STUDENT`) in `/admin/users` (Open Question 2).
3. **Demo credentials on `/login`:** Plan keeps `/login` clean and documents seeded dev credentials in `README.md` (Open Question 3); easy to add a dev-only quick-fill helper in Task 6 if preferred.
