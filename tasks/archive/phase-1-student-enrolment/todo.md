# Archived Tasks: Phase 1 — Student Enrolment (`student-enrolment`)

**Plan:** [plan.md](./plan.md)  
**Merged PR:** [PR #1](https://github.com/riyaddecoder/student-management-system/pull/1) (`9a35618`)

---

## Task 1: Add Phase 1 Prisma models, contracts, and programme seed

**Description:** Extend `prisma/schema.prisma` under a `// === Phase 1: Student Enrolment ===` section with `EnrolmentStatus`, `Programme`, `StudentSequence`, and `Student` (linked 1:1 to Phase 0 `User`), generate and commit the Prisma migration, define `src/features/student-enrolment/contracts.ts` for downstream Phases 2–4, and extend `prisma/seed.ts` idempotently with starter programmes and a student record linked to `student@registry.local`.

**Acceptance criteria:**
- [x] `Programme`, `StudentSequence`, and `Student` models exist with unique constraints on `Programme.code`, `Student.studentId`, `Student.email`, and `Student.userId`.
- [x] `src/features/student-enrolment/contracts.ts` exports read-only lookup interfaces (`StudentSummary`, `getStudentByUserId`, `getStudentById`, `listActiveProgrammes`) for Phases 2–4.
- [x] `pnpm db:migrate && pnpm db:seed && pnpm db:seed` runs idempotently without duplicating programmes or `SMS-2025-0001`.

**Verification:**
- [x] Migration & seed pass: `pnpm db:migrate && pnpm db:seed && pnpm db:seed`
- [x] Typecheck passes: `pnpm typecheck`

**Files touched:**
- `prisma/schema.prisma`
- `prisma/migrations/20261213160657_add_student_enrolment/migration.sql`
- `prisma/seed.ts`
- `src/features/student-enrolment/contracts.ts`

---

## Task 2: Implement `SMS-YYYY-NNNN` ID formatter, Zod schemas, and unit tests

**Description:** Implement pure Student ID formatting (`formatStudentId(academicYear, sequenceNumber)`), atomic sequence increment helper (`allocateNextStudentId`), and Zod validation schemas for creating, updating, and filtering student records, driven by unit tests first.

**Acceptance criteria:**
- [x] `formatStudentId(2025, 1)` returns `SMS-2025-0001` and handles `>= 10000` sequences without truncation.
- [x] Zod schemas validate `fullName`, `email`, `dateOfBirth` (valid past date), `programmeId`, `academicYear` (`2000–2100`), and `EnrolmentStatus` (`ENROLLED`, `DEFERRED`, `WITHDRAWN`, `COMPLETED`).
- [x] Unit tests cover ID formatting, invalid DOB/year rejection, and status enum validation.

**Verification:**
- [x] Tests pass: `pnpm test tests/unit/student-enrolment/enrolment.test.ts`
- [x] Typecheck passes: `pnpm typecheck`

**Files touched:**
- `src/features/student-enrolment/id-generator.ts`
- `src/features/student-enrolment/schemas.ts`
- `tests/unit/student-enrolment/enrolment.test.ts`

---

## Task 3: Implement student enrolment service, Admin actions, and DB integration tests

**Description:** Build `service.ts` and `actions.ts` enforcing `requireRole(['ADMIN'])` for creating students (auto-generating `SMS-YYYY-NNNN` transactionally, provisioning a linked `STUDENT` user via `UserProvisioningContract`, and writing `AuditLog`), updating student details/status, and paginated search/filtering by name, student ID, programme, or status.

**Acceptance criteria:**
- [x] Creating a student generates a collision-safe `SMS-YYYY-NNNN` ID, links a `STUDENT` account (returning invite URL or temp password), and rejects duplicate email with `CONFLICT`.
- [x] `searchStudents` filters accurately by partial `fullName` / `studentId` / `email`, `programmeId`, and `status` against PostgreSQL.
- [x] Integration tests verify transactional ID increments across academic years, status transitions, duplicate conflict, and `FORBIDDEN` for non-Admins.

**Verification:**
- [x] Tests pass: `pnpm test tests/integration/student-enrolment/enrolment.test.ts`
- [x] Typecheck & lint pass: `pnpm typecheck && pnpm lint`

**Files touched:**
- `src/features/student-enrolment/service.ts`
- `src/features/student-enrolment/actions.ts`
- `tests/integration/student-enrolment/enrolment.test.ts`

---

## Task 4: Build `/enrolment` Registry UI and wire left-sidebar / proxy guard

**Description:** Implement `/enrolment` behind `<Suspense>` and `requirePageUser()` (`ADMIN` only; `STAFF`/`STUDENT` get a clean 403 card), featuring search + programme/status filter controls, semantic student directory table, Create/Edit Student modal dialog (displaying generated `SMS-YYYY-NNNN` and onboarding link), and register `/enrolment` in `AppShell` and `src/proxy.ts`.

**Acceptance criteria:**
- [x] `ADMIN` sees `Student Enrolment` in the left sidebar and can search, filter, create, and edit student records with immediate persistence across page reloads.
- [x] `STAFF` and `STUDENT` do not see the `/enrolment` nav link and receive `403 — Access Denied` if navigating directly.
- [x] Validation follows interaction-deferred `:user-invalid` rules and tables use accessible `<TableContainer>` semantics.

**Verification:**
- [x] Build & lint pass: `pnpm typecheck && pnpm lint && pnpm build`
- [x] Manual check: Create a student, filter by generated `SMS-YYYY-NNNN` ID and status, then reload to confirm DB persistence.

**Files touched:**
- `src/app/(app)/enrolment/page.tsx`
- `src/components/enrolment/enrolment-workspace.tsx`
- `src/components/enrolment/student-form-dialog.tsx`
- `src/components/enrolment/types.ts`
- `src/components/layout/app-shell.tsx`
- `src/proxy.ts`

---

## Task 5: Update `/` overview card and add Phase 1 Playwright E2E suite

**Description:** Mark Phase 1 active on `/` (`src/app/(app)/page.tsx`) with a quick link for Admins, and add `e2e/student-enrolment.spec.ts` verifying student creation with auto-generated `SMS-YYYY-NNNN`, search/filtering, status updates, and role restriction.

**Acceptance criteria:**
- [x] `e2e/student-enrolment.spec.ts` passes end-to-end against PostgreSQL.
- [x] Full Phase 1 check suite passes with zero regressions in Phase 0.

**Verification:**
- [x] Full check passes: `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:e2e`

**Files touched:**
- `src/app/(app)/page.tsx`
- `e2e/student-enrolment.spec.ts`

---

## Checkpoint: Phase 1 Complete (After Tasks 1–5)
- [x] All unit, integration, and Playwright E2E tests pass (`pnpm test && pnpm test:e2e`)
- [x] `pnpm typecheck && pnpm lint && pnpm build` pass cleanly
- [x] Merged to `main` via PR #1
