# Tasks: Phase 3 — Assessment Submission (`assessment-submission`)

**Plan:** [plan.md](./plan.md)  
**Capability Map:** [capability-map.md](../spec/capability-map.md)  
**Completed Archives:** [Phase 0](./archive/phase-0-core-foundation/todo.md) | [Phase 1](./archive/phase-1-student-enrolment/todo.md) | [Phase 2](./archive/phase-2-fees-payments/todo.md)  
**Standing Quality Gate:** Every task must satisfy both its task-level acceptance criteria and the project [Definition of Done](../.agents/skills/planning-and-task-breakdown/references/shared/definition-of-done.md).

---

## Task 1: Add Phase 3 Prisma models, contracts, and starter assessment seed

**Description:** Extend `prisma/schema.prisma` under a `// === Phase 3: Assessment Submission ===` section with `Assessment` (`title`, `moduleCode`, `moduleName`, `deadline`, `isOpen`, `createdById`) and `AssessmentSubmission` (`assessmentId`, `studentId`, `storageKey`, `originalName`, `mimeType`, `sizeBytes`, `submittedAt`, `isLate`), commit the Prisma migration, create `src/features/assessment-submission/contracts.ts` for Phase 4 (`marksheet-results`), and extend `prisma/seed.ts` idempotently with two starter assessments (one upcoming deadline, one past deadline for testing late flags).

**Acceptance criteria:**
- [x] `AssessmentSubmission` enforces `@@unique([assessmentId, studentId])` and unique `storageKey` at the database level.
- [x] `src/features/assessment-submission/contracts.ts` exports read-only types (`AssessmentSummary`, `AssessmentSubmissionSummary`, `AssessmentLookupContract`) consumed by Phase 4 without circular dependencies.
- [x] `pnpm db:migrate && pnpm db:seed && pnpm db:seed` runs idempotently without duplicating starter assessments.

**Verification:**
- [x] Migration & seed pass: `pnpm db:migrate && pnpm db:seed && pnpm db:seed`
- [x] Typecheck passes: `pnpm typecheck`

**Dependencies:** Phase 1 (`student-enrolment`), Phase 0 (`StorageProvider`)

**Files likely touched:**
- `prisma/schema.prisma`
- `prisma/migrations/`
- `prisma/seed.ts`
- `src/features/assessment-submission/contracts.ts`

**Estimated scope:** Medium (4 files)

---

## Task 2: Implement deadline/late rules, Zod schemas, file policy, and unit tests

**Description:** Using test-driven development, implement pure deadline and resubmission eligibility logic in `src/features/assessment-submission/domain.ts`, Zod validation schemas in `src/features/assessment-submission/schemas.ts` (`CreateAssessmentSchema`, `ToggleAssessmentOpenSchema`), and submission file ownership verification (`authorizeSubmissionFileAccess`) in `src/features/assessment-submission/file-policy.ts` registering with `registerFileAccessPolicy('submissions/', ...)`, backed by unit tests.

**Acceptance criteria:**
- [x] `evaluateSubmissionEligibility` permits on-time first upload (`isLate: false`), pre-deadline resubmission (`isResubmission: true, isLate: false`), and late first-time upload (`isLate: true`), while blocking post-deadline resubmission and closed assessments.
- [x] `authorizeSubmissionFileAccess` allows `ADMIN`/`STAFF`, allows owning `STUDENT` (`user.id === submission.student.userId`), and denies other students or unknown keys.
- [x] Unit tests cover every deadline boundary (`now < deadline`, `now === deadline`, `now > deadline`), closed toggle, schema rules, and ownership matrix.

**Verification:**
- [x] Tests pass: `pnpm test tests/unit/assessment-submission/assessments.test.ts`
- [x] Typecheck passes: `pnpm typecheck`

**Dependencies:** Task 1

**Files likely touched:**
- `src/features/assessment-submission/domain.ts`
- `src/features/assessment-submission/schemas.ts`
- `src/features/assessment-submission/file-policy.ts`
- `tests/unit/assessment-submission/assessments.test.ts`

**Estimated scope:** Medium (4 files)

---

## Task 3: Implement assessment service, upload Route Handler, file policy hook, and DB integration tests

**Description:** Implement `src/features/assessment-submission/service.ts` and `actions.ts` (`STAFF`-only creation, open/close toggle, Staff/Student views, and atomic `submitAssessmentFile` using Phase 0 `StorageProvider` with superseded/error file cleanup and `AuditLog`), build `POST /api/assessments/[id]/submit` (`requireRole(['STUDENT'])`), compose `@/features/assessment-submission/file-policy` in `src/app/api/files/[...key]/route.ts`, and verify against PostgreSQL + local storage in integration tests.

**Acceptance criteria:**
- [x] `POST /api/assessments/[id]/submit` enforces `STUDENT` role, validates PDF/DOCX size & magic bytes via `StorageProvider`, persists a single row per `(assessmentId, studentId)`, deletes the superseded file on pre-deadline resubmission, and flags late first-time uploads (`isLate: true`).
- [x] Unauthenticated uploads return `401`, non-`STUDENT` uploads return `403`, invalid MIME returns `415`, oversized uploads return `413`, and post-deadline resubmissions return `409`.
- [x] PostgreSQL integration tests prove assessment creation, upload, pre-deadline resubmission cleanup, post-deadline lock, and late flagging.

**Verification:**
- [x] Tests pass: `pnpm test tests/integration/assessment-submission/assessments.test.ts`
- [x] Typecheck & lint pass: `pnpm typecheck && pnpm lint`

**Dependencies:** Task 2

**Files likely touched:**
- `src/features/assessment-submission/service.ts`
- `src/features/assessment-submission/actions.ts`
- `src/app/api/assessments/[id]/submit/route.ts`
- `src/app/api/files/[...key]/route.ts`
- `tests/integration/assessment-submission/assessments.test.ts`

**Estimated scope:** Medium (5 files)

---

## Checkpoint 1: Backend & Storage Pipeline Verified (After Tasks 1–3)
- [x] Prisma migration and idempotent seed pass (`pnpm db:migrate && pnpm db:seed && pnpm db:seed`)
- [x] All unit and PostgreSQL/storage integration tests pass (`pnpm test`)
- [x] `pnpm typecheck && pnpm lint` pass with zero errors

---

## Task 4: Build `/assessments` UI views and upload/create dialogs

**Description:** Implement `src/components/assessments/` (`types.ts`, `create-assessment-dialog.tsx`, `submit-assessment-dialog.tsx`, `staff-assessments-view.tsx`, `student-assessments-view.tsx`). Staff can create assessments (title, module code/name, UTC-converted deadline), toggle open/closed, and review `<TableContainer>` submissions with `On time` / `Late` badges and download links. Students see deadlines, upload/resubmit PDF or DOCX files against `POST /api/assessments/[id]/submit`, see late warning/submitted badges, and can download their own uploaded files.

**Acceptance criteria:**
- [ ] Staff can create assessments and inspect/download all student submissions with clear `On time` and `Late` visual indicators.
- [ ] Students can upload PDF/DOCX files, resubmit before deadline, see clear inline errors for invalid files, see visual `Late` badges for past-deadline first submissions, and see locked resubmission messaging after deadline.
- [ ] Modals use native `ModalDialog` (`<dialog>` + light dismiss) with key-remounted state and `:user-invalid` styling.

**Verification:**
- [ ] Typecheck & lint pass: `pnpm typecheck && pnpm lint`

**Dependencies:** Task 3

**Files likely touched:**
- `src/components/assessments/types.ts`
- `src/components/assessments/create-assessment-dialog.tsx`
- `src/components/assessments/submit-assessment-dialog.tsx`
- `src/components/assessments/staff-assessments-view.tsx`
- `src/components/assessments/student-assessments-view.tsx`

**Estimated scope:** Medium (5 files)

---

## Task 5: Create `/assessments` route and wire `/` overview, sidebar, and proxy guard

**Description:** Create `src/app/(app)/assessments/page.tsx` wrapped in `<Suspense>` + `requirePageUser()` (`STAFF` view for `STAFF`, `STUDENT` view for `STUDENT`, `403 — Access Denied` for `ADMIN`), register `/assessments` in `src/components/layout/app-shell.tsx` (`['STAFF', 'STUDENT']` nav link, header breadcrumb, remove from `UPCOMING_MODULES`) and `src/proxy.ts`, and mark Phase 3 active on `src/app/(app)/page.tsx` with role-conditional quick links.

**Acceptance criteria:**
- [ ] `STAFF` and `STUDENT` see `Assessments` in the left sidebar and land on their role-specific workspace; `ADMIN` does not see the sidebar link and gets `403 — Access Denied`.
- [ ] Unauthenticated requests to `/assessments` redirect cleanly to `/login`.
- [ ] Production build compiles cleanly with zero Next.js `cacheComponents` errors.

**Verification:**
- [ ] Build & lint pass: `pnpm typecheck && pnpm lint && pnpm build`

**Dependencies:** Task 4

**Files likely touched:**
- `src/app/(app)/assessments/page.tsx`
- `src/components/layout/app-shell.tsx`
- `src/proxy.ts`
- `src/app/(app)/page.tsx`

**Estimated scope:** Medium (4 files)

---

## Task 6: Add Phase 3 Playwright E2E suite and verify end-to-end

**Description:** Create `e2e/assessment-submission.spec.ts` verifying role isolation (`ADMIN` denied on `/assessments`), `STAFF` creating an assessment, `STUDENT` uploading a valid PDF (within limits), resubmitting a valid DOCX before the deadline (verifying replacement + download), another student blocked from downloading someone else's file via `/api/files/...`, and first-time late submission against a past-deadline assessment being accepted, visually flagged `Late`, and locked against further resubmissions.

**Acceptance criteria:**
- [ ] `e2e/assessment-submission.spec.ts` passes cleanly against PostgreSQL and local `StorageProvider`.
- [ ] Full check suite passes with zero regressions across Phase 0, Phase 1, and Phase 2.

**Verification:**
- [ ] Full check passes: `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:e2e`

**Dependencies:** Task 5

**Files likely touched:**
- `e2e/assessment-submission.spec.ts`

**Estimated scope:** Small (1 file)

---

## Checkpoint 2: Phase 3 Complete (After Tasks 4–6)
- [ ] Staff creates assessments; Students upload PDF/DOCX via `StorageProvider`, resubmit before deadline, and late first-time submissions are accepted and visually flagged
- [ ] All unit, integration, and Playwright E2E tests pass (`pnpm test && pnpm test:e2e`)
- [ ] `pnpm typecheck && pnpm lint && pnpm build` pass cleanly
- [ ] Ready for PR review and archiving before Phase 4 (`marksheet-results`)
