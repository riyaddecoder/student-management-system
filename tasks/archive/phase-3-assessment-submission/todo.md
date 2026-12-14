# Archived Tasks: Phase 3 — Assessment Submission (`assessment-submission`)

**Plan:** [plan.md](./plan.md)  
**Merged PR:** [PR #3](https://github.com/riyaddecoder/student-management-system/pull/3) (`f77bbb1`)

---

## Task 1: Add Phase 3 Prisma models, contracts, and starter assessment seed

**Acceptance criteria:**
- [x] `AssessmentSubmission` enforces `@@unique([assessmentId, studentId])` and unique `storageKey` at the database level.
- [x] `src/features/assessment-submission/contracts.ts` exports read-only types (`AssessmentSummary`, `AssessmentSubmissionSummary`, `AssessmentLookupContract`) consumed by Phase 4 without circular dependencies.
- [x] `pnpm db:migrate && pnpm db:seed && pnpm db:seed` runs idempotently without duplicating starter assessments.

**Verification:**
- [x] Migration & seed pass: `pnpm db:migrate && pnpm db:seed && pnpm db:seed`
- [x] Typecheck passes: `pnpm typecheck`

**Files touched:**
- `prisma/schema.prisma`
- `prisma/migrations/20261213172351_add_assessment_submission/migration.sql`
- `prisma/seed.ts`
- `src/features/assessment-submission/contracts.ts`

---

## Task 2: Implement deadline/late rules, Zod schemas, file policy, and unit tests

**Acceptance criteria:**
- [x] `evaluateSubmissionEligibility` permits on-time first upload (`isLate: false`), pre-deadline resubmission (`isResubmission: true, isLate: false`), and late first-time upload (`isLate: true`), while blocking post-deadline resubmission and closed assessments.
- [x] `authorizeSubmissionFileAccess` allows `ADMIN`/`STAFF`, allows owning `STUDENT` (`user.id === submission.student.userId`), and denies other students or unknown keys.
- [x] Unit tests cover every deadline boundary (`now < deadline`, `now === deadline`, `now > deadline`), closed toggle, schema rules, and ownership matrix.

**Verification:**
- [x] Tests pass: `pnpm test tests/unit/assessment-submission/assessments.test.ts`
- [x] Typecheck passes: `pnpm typecheck`

**Files touched:**
- `src/features/assessment-submission/domain.ts`
- `src/features/assessment-submission/schemas.ts`
- `src/features/assessment-submission/file-policy.ts`
- `tests/unit/assessment-submission/assessments.test.ts`

---

## Task 3: Implement assessment service, upload Route Handler, file policy hook, and DB integration tests

**Acceptance criteria:**
- [x] `POST /api/assessments/[id]/submit` enforces `STUDENT` role, validates PDF/DOCX size & magic bytes via `StorageProvider`, persists a single row per `(assessmentId, studentId)`, deletes the superseded file on pre-deadline resubmission, and flags late first-time uploads (`isLate: true`).
- [x] Unauthenticated uploads return `401`, non-`STUDENT` uploads return `403`, invalid MIME returns `415`, oversized uploads return `413`, and post-deadline resubmissions return `409`.
- [x] PostgreSQL integration tests prove assessment creation, upload, pre-deadline resubmission cleanup, post-deadline lock, and late flagging.

**Verification:**
- [x] Tests pass: `pnpm test tests/integration/assessment-submission/assessments.test.ts`
- [x] Typecheck & lint pass: `pnpm typecheck && pnpm lint`

**Files touched:**
- `src/features/assessment-submission/service.ts`
- `src/features/assessment-submission/actions.ts`
- `src/app/api/assessments/[id]/submit/route.ts`
- `src/app/api/files/[...key]/route.ts`
- `tests/integration/assessment-submission/assessments.test.ts`
- `tests/unit/assessment-submission/actions-rbac.test.ts`

---

## Task 4: Build `/assessments` UI views and upload/create dialogs

**Acceptance criteria:**
- [x] Staff can create assessments and inspect/download all student submissions with clear `On time` and `Late` visual indicators.
- [x] Students can upload PDF/DOCX files, resubmit before deadline, see clear inline errors for invalid files, see visual `Late` badges for past-deadline first submissions, and see locked resubmission messaging after deadline.
- [x] Modals use native `ModalDialog` (`<dialog>` + light dismiss) with key-remounted state and `:user-invalid` styling.

**Verification:**
- [x] Typecheck & lint pass: `pnpm typecheck && pnpm lint`

**Files touched:**
- `src/components/assessments/types.ts`
- `src/components/assessments/create-assessment-dialog.tsx`
- `src/components/assessments/submit-assessment-dialog.tsx`
- `src/components/assessments/staff-assessments-view.tsx`
- `src/components/assessments/student-assessments-view.tsx`

---

## Task 5: Create `/assessments` route and wire `/` overview, sidebar, and proxy guard

**Acceptance criteria:**
- [x] `STAFF` and `STUDENT` see `Assessments` in the left sidebar and land on their role-specific workspace; `ADMIN` does not see the sidebar link and gets `403 — Access Denied`.
- [x] Unauthenticated requests to `/assessments` redirect cleanly to `/login`.
- [x] Production build compiles cleanly with zero Next.js `cacheComponents` errors.

**Verification:**
- [x] Build & lint pass: `pnpm typecheck && pnpm lint && pnpm build`

**Files touched:**
- `src/app/(app)/assessments/page.tsx`
- `src/components/layout/app-shell.tsx`
- `src/proxy.ts`
- `src/app/(app)/page.tsx`

---

## Task 6: Add Phase 3 Playwright E2E suite and verify end-to-end

**Acceptance criteria:**
- [x] `e2e/assessment-submission.spec.ts` passes cleanly against PostgreSQL and local `StorageProvider`.
- [x] Full check suite passes with zero regressions across Phase 0, Phase 1, and Phase 2.

**Verification:**
- [x] Full check passes: `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:e2e`

**Files touched:**
- `e2e/assessment-submission.spec.ts`

---

## Checkpoint 2: Phase 3 Complete (After Tasks 4–6)
- [x] Staff creates assessments; Students upload PDF/DOCX via `StorageProvider`, resubmit before deadline, and late first-time submissions are accepted and visually flagged
- [x] All unit, integration, and Playwright E2E tests pass (`pnpm test && pnpm test:e2e`)
- [x] `pnpm typecheck && pnpm lint && pnpm build` pass cleanly
- [x] Merged to `main` via PR #3
