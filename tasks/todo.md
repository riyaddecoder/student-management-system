# Tasks: Registry Workflows (Phases 1–4)

**Plan:** [plan.md](./plan.md)  
**Capability Map:** [capability-map.md](../spec/capability-map.md)  
**Standing Quality Gate:** Every task must satisfy both its task-level acceptance criteria and the project [Definition of Done](../.agents/skills/planning-and-task-breakdown/references/shared/definition-of-done.md).

---

# Phase 1: Student Enrolment (`student-enrolment`)

## Task 1: Add Phase 1 Prisma models, contracts, and programme seed

**Description:** Extend `prisma/schema.prisma` under a `// === Phase 1: Student Enrolment ===` section with `EnrolmentStatus`, `Programme`, `StudentSequence`, and `Student` (linked 1:1 to Phase 0 `User`), generate and commit the Prisma migration, define `src/features/student-enrolment/contracts.ts` for downstream Phases 2–4, and extend `prisma/seed.ts` idempotently with starter programmes and a student record linked to `student@registry.local`.

**Acceptance criteria:**
- [x] `Programme`, `StudentSequence`, and `Student` models exist with unique constraints on `Programme.code`, `Student.studentId`, `Student.email`, and `Student.userId`.
- [x] `src/features/student-enrolment/contracts.ts` exports read-only lookup interfaces (`StudentSummary`, `getStudentByUserId`, `getStudentById`, `listActiveProgrammes`) for Phases 2–4.
- [x] `pnpm db:migrate && pnpm db:seed && pnpm db:seed` runs idempotently without duplicating programmes or `SMS-2025-0001`.

**Verification:**
- [x] Migration & seed pass: `pnpm db:migrate && pnpm db:seed && pnpm db:seed`
- [x] Typecheck passes: `pnpm typecheck`

**Dependencies:** Phase 0 (`core-foundation`)

**Files likely touched:**
- `prisma/schema.prisma`
- `prisma/migrations/`
- `prisma/seed.ts`
- `src/features/student-enrolment/contracts.ts`

**Estimated scope:** Medium (4 files)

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

**Dependencies:** Task 1

**Files likely touched:**
- `src/features/student-enrolment/id-generator.ts`
- `src/features/student-enrolment/schemas.ts`
- `tests/unit/student-enrolment/enrolment.test.ts`

**Estimated scope:** Small (3 files)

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

**Dependencies:** Task 2

**Files likely touched:**
- `src/features/student-enrolment/service.ts`
- `src/features/student-enrolment/actions.ts`
- `tests/integration/student-enrolment/enrolment.test.ts`

**Estimated scope:** Medium (3 files)

---

## Task 4: Build `/enrolment` Registry UI and wire left-sidebar / proxy guard

**Description:** Implement `/enrolment` behind `<Suspense>` and `requirePageUser()` (`ADMIN` only; `STAFF`/`STUDENT` get a clean 403 card), featuring search + programme/status filter controls, semantic student directory table, Create/Edit Student modal dialog (displaying generated `SMS-YYYY-NNNN` and onboarding link), and register `/enrolment` in `AppShell` and `src/proxy.ts`.

**Acceptance criteria:**
- [ ] `ADMIN` sees `Student Enrolment` in the left sidebar and can search, filter, create, and edit student records with immediate persistence across page reloads.
- [ ] `STAFF` and `STUDENT` do not see the `/enrolment` nav link and receive `403 — Access Denied` if navigating directly.
- [ ] Validation follows interaction-deferred `:user-invalid` rules and tables use accessible `<TableContainer>` semantics.

**Verification:**
- [ ] Build & lint pass: `pnpm typecheck && pnpm lint && pnpm build`
- [ ] Manual check: Create a student, filter by generated `SMS-YYYY-NNNN` ID and status, then reload to confirm DB persistence.

**Dependencies:** Task 3

**Files likely touched:**
- `src/app/(app)/enrolment/page.tsx`
- `src/components/enrolment/enrolment-workspace.tsx`
- `src/components/enrolment/student-form-dialog.tsx`
- `src/components/layout/app-shell.tsx`
- `src/proxy.ts`

**Estimated scope:** Medium (5 files)

---

## Task 5: Update `/` overview card and add Phase 1 Playwright E2E suite

**Description:** Mark Phase 1 active on `/` (`src/app/(app)/page.tsx`) with a quick link for Admins, and add `e2e/student-enrolment.spec.ts` verifying student creation with auto-generated `SMS-YYYY-NNNN`, search/filtering, status updates, and role restriction.

**Acceptance criteria:**
- [ ] `e2e/student-enrolment.spec.ts` passes end-to-end against PostgreSQL.
- [ ] Full Phase 1 check suite passes with zero regressions in Phase 0.

**Verification:**
- [ ] Full check passes: `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:e2e`

**Dependencies:** Task 4

**Files likely touched:**
- `src/app/(app)/page.tsx`
- `e2e/student-enrolment.spec.ts`

**Estimated scope:** Small (2 files)

---

## Checkpoint: Phase 1 Complete (After Tasks 1–5)
- [ ] All unit, integration, and Playwright E2E tests pass (`pnpm test && pnpm test:e2e`)
- [ ] `pnpm typecheck && pnpm lint && pnpm build` pass cleanly
- [ ] Ready for review before starting Phase 2

---

# Phase 2: Fees & Payments (`fees-payments`)

## Task 6: Add Phase 2 Prisma models, contracts, and programme fee seed

**Description:** Extend `prisma/schema.prisma` under `// === Phase 2: Fees & Payments ===` with `ProgrammeFee` (amount in cents + due date per programme/academic year), `StudentFee` (assigned obligation per student), and `PaymentTransaction` (amount in cents, payment date, unique reference number), commit migration, export `src/features/fees-payments/contracts.ts`, and seed initial programme fee schedules.

**Acceptance criteria:**
- [ ] `ProgrammeFee`, `StudentFee`, and `PaymentTransaction` enforce `@@unique([programmeId, academicYear])`, unique `StudentFee.studentId`, and unique `PaymentTransaction.referenceNumber`.
- [ ] `pnpm db:migrate && pnpm db:seed && pnpm db:seed` runs idempotently.

**Verification:**
- [ ] Migration & seed pass: `pnpm db:migrate && pnpm db:seed && pnpm db:seed`
- [ ] Typecheck passes: `pnpm typecheck`

**Dependencies:** Phase 1 Complete

**Files likely touched:**
- `prisma/schema.prisma`
- `prisma/migrations/`
- `prisma/seed.ts`
- `src/features/fees-payments/contracts.ts`

**Estimated scope:** Medium (4 files)

---

## Task 7: Implement fee balance, overdue calculation, schemas, and unit tests

**Description:** Implement pure financial helpers (`computeFeeSummary`, `isBalanceOverdue`, `formatCurrencyCents`, `parseAmountToCents`) and Zod schemas for setting programme fees/due dates, assigning student fees, and recording payment transactions.

**Acceptance criteria:**
- [ ] `computeFeeSummary` calculates real-time `outstandingCents`, payment status (`PAID`, `PARTIAL`, `UNPAID`, `OVERDUE`), and flags overdue only when `outstandingCents > 0` and current date is past `dueDate`.
- [ ] Zod validates positive payment amounts, valid dates, and non-empty reference numbers.
- [ ] Unit tests cover boundary dates (on due date vs. 1 day past due date), full payment clearing overdue flag, and invalid amounts.

**Verification:**
- [ ] Tests pass: `pnpm test tests/unit/fees-payments/fees.test.ts`
- [ ] Typecheck passes: `pnpm typecheck`

**Dependencies:** Task 6

**Files likely touched:**
- `src/features/fees-payments/domain.ts`
- `src/features/fees-payments/schemas.ts`
- `tests/unit/fees-payments/fees.test.ts`

**Estimated scope:** Small (3 files)

---

## Task 8: Implement fees & payments service, Admin actions, and DB integration tests

**Description:** Implement `service.ts` and `actions.ts` (`requireRole(['ADMIN'])`) for configuring programme fee + due dates, assigning programme fees to students, recording payments transactionally (rejecting duplicate reference numbers or overpayments), querying real-time ledger summaries, and listing overdue students for the Registry `/` dashboard.

**Acceptance criteria:**
- [ ] Recording a payment decreases real-time `outstandingCents` immediately and rejects duplicate `referenceNumber` (`CONFLICT`) or amounts exceeding `outstandingCents` (`VALIDATION_ERROR`).
- [ ] `listOverdueStudents` returns accurate overdue balances and days overdue based on live PostgreSQL transactions.
- [ ] Integration tests verify programme fee assignment, multi-payment balance updates, overpayment rejection, and overdue flagging.

**Verification:**
- [ ] Tests pass: `pnpm test tests/integration/fees-payments/fees.test.ts`
- [ ] Typecheck & lint pass: `pnpm typecheck && pnpm lint`

**Dependencies:** Task 7

**Files likely touched:**
- `src/features/fees-payments/service.ts`
- `src/features/fees-payments/actions.ts`
- `tests/integration/fees-payments/fees.test.ts`

**Estimated scope:** Medium (3 files)

---

## Task 9: Build `/fees` Workspace UI and `/` Registry overdue dashboard alert

**Description:** Build `/fees` (`ADMIN` only) with programme fee & due date configuration modal, student fee assignment & ledger table showing real-time outstanding balances and overdue badges, and Record Payment dialog; add an **Overdue Balances** alert table/card on `/` (`src/app/(app)/page.tsx`) visible to `ADMIN`.

**Acceptance criteria:**
- [ ] Admin can configure a programme fee + due date, assign fees to students, record payment transactions, and watch outstanding balance update in real time.
- [ ] Students with `outstandingCents > 0` past `dueDate` are visually flagged on both `/fees` and the `/` Registry overview.
- [ ] Non-Admins receive `403 — Access Denied` on `/fees` and never see student financial data on `/`.

**Verification:**
- [ ] Build & lint pass: `pnpm typecheck && pnpm lint && pnpm build`
- [ ] Manual check: Assign a past-due programme fee, confirm overdue flag appears on `/`, record full payment, and confirm flag clears.

**Dependencies:** Task 8

**Files likely touched:**
- `src/app/(app)/fees/page.tsx`
- `src/components/fees/fees-workspace.tsx`
- `src/components/fees/programme-fee-dialog.tsx`
- `src/components/fees/record-payment-dialog.tsx`
- `src/app/(app)/page.tsx`

**Estimated scope:** Medium (5 files)

---

## Task 10: Wire `/fees` navigation + proxy guard and add Phase 2 Playwright E2E suite

**Description:** Register `/fees` in `AppShell` left sidebar (`ADMIN` only) and `src/proxy.ts`, and add `e2e/fees-payments.spec.ts` testing programme fee setup, student fee assignment, payment recording, real-time balance update, and overdue flagging on `/`.

**Acceptance criteria:**
- [ ] `e2e/fees-payments.spec.ts` passes cleanly against PostgreSQL.
- [ ] Full check suite passes without regressions.

**Verification:**
- [ ] Full check passes: `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:e2e`

**Dependencies:** Task 9

**Files likely touched:**
- `src/components/layout/app-shell.tsx`
- `src/proxy.ts`
- `e2e/fees-payments.spec.ts`

**Estimated scope:** Small (3 files)

---

## Checkpoint: Phase 2 Complete (After Tasks 6–10)
- [ ] All unit, integration, and Playwright E2E tests pass (`pnpm test && pnpm test:e2e`)
- [ ] `pnpm typecheck && pnpm lint && pnpm build` pass cleanly
- [ ] Ready for review before starting Phase 3

---

# Phase 3: Assessment Submission (`assessment-submission`)

## Task 11: Add Phase 3 Prisma models, contracts, and starter assessment seed

**Description:** Extend `prisma/schema.prisma` under `// === Phase 3: Assessment Submission ===` with `Assessment` (`title`, `moduleCode`, `moduleName`, `deadline`, `createdById`) and `AssessmentSubmission` (`assessmentId`, `studentId`, `storageKey`, `originalName`, `mimeType`, `sizeBytes`, `submittedAt`, `isLate`, unique `(assessmentId, studentId)`), commit migration, export `src/features/assessment-submission/contracts.ts`, and seed a sample assessment.

**Acceptance criteria:**
- [ ] `AssessmentSubmission` enforces `@@unique([assessmentId, studentId])` at the database level.
- [ ] `contracts.ts` exports read-only assessment/submission lookup helpers consumed by Phase 4 (`marksheet-results`).
- [ ] `pnpm db:migrate && pnpm db:seed && pnpm db:seed` succeeds idempotently.

**Verification:**
- [ ] Migration & seed pass: `pnpm db:migrate && pnpm db:seed && pnpm db:seed`
- [ ] Typecheck passes: `pnpm typecheck`

**Dependencies:** Phase 1 Complete

**Files likely touched:**
- `prisma/schema.prisma`
- `prisma/migrations/`
- `prisma/seed.ts`
- `src/features/assessment-submission/contracts.ts`

**Estimated scope:** Medium (4 files)

---

## Task 12: Implement deadline/resubmission/late domain rules, file policy, and unit tests

**Description:** Implement pure submission eligibility rules (accept first submission on-time or late with `isLate = true`, allow resubmission only when `now <= deadline`, block post-deadline resubmission), Zod schemas for creating assessments, `authorizeSubmissionFileAccess` for Phase 0 `registerFileAccessPolicy`, and unit tests.

**Acceptance criteria:**
- [ ] Domain helper evaluates on-time upload (`isLate: false`), first-time late upload (`isLate: true`), pre-deadline resubmission (`allowed`), and post-deadline resubmission (`rejected`).
- [ ] `authorizeSubmissionFileAccess` permits `ADMIN`/`STAFF` or the owning `STUDENT` and rejects other students.
- [ ] Unit tests cover every deadline/resubmission boundary.

**Verification:**
- [ ] Tests pass: `pnpm test tests/unit/assessment-submission/assessments.test.ts`
- [ ] Typecheck passes: `pnpm typecheck`

**Dependencies:** Task 11

**Files likely touched:**
- `src/features/assessment-submission/domain.ts`
- `src/features/assessment-submission/schemas.ts`
- `src/features/assessment-submission/file-policy.ts`
- `tests/unit/assessment-submission/assessments.test.ts`

**Estimated scope:** Medium (4 files)

---

## Task 13: Implement assessment/submission services, upload Route Handler, and DB integration tests

**Description:** Build `service.ts` and `actions.ts` (`STAFF` creates assessments & views submissions), implement `POST /api/assessments/[id]/submit` (`STUDENT` uploads PDF/DOCX via Phase 0 `StorageProvider`, cleaning up superseded local/S3 file keys after pre-deadline resubmission), wire `authorizeSubmissionFileAccess` in `/api/files/[...key]/route.ts`, and write DB integration tests.

**Acceptance criteria:**
- [ ] `POST /api/assessments/[id]/submit` enforces `STUDENT` role, validates PDF/DOCX via `StorageProvider`, persists submission metadata in PostgreSQL, removes old file on pre-deadline resubmission, and flags late first-time submissions.
- [ ] Student cannot download another student's submission via `/api/files/...` (`403 FORBIDDEN`).
- [ ] Integration tests verify assessment creation, upload, pre-deadline replacement, post-deadline resubmission rejection, and late flagging.

**Verification:**
- [ ] Tests pass: `pnpm test tests/integration/assessment-submission/assessments.test.ts`
- [ ] Typecheck & lint pass: `pnpm typecheck && pnpm lint`

**Dependencies:** Task 12

**Files likely touched:**
- `src/features/assessment-submission/service.ts`
- `src/features/assessment-submission/actions.ts`
- `src/app/api/assessments/[id]/submit/route.ts`
- `src/app/api/files/[...key]/route.ts`
- `tests/integration/assessment-submission/assessments.test.ts`

**Estimated scope:** Medium (5 files)

---

## Task 14: Build `/assessments` UI for Staff and Students

**Description:** Implement `/assessments` rendering role-appropriate views: Staff view with Create Assessment modal and per-assessment submissions table (download link + visual `Late` badge), and Student view listing assessments with deadlines, PDF/DOCX upload & pre-deadline resubmit modal, and current submission status/late indicator.

**Acceptance criteria:**
- [ ] Staff can create assessments and inspect/download all student submissions with clear `On time` / `Late` badges.
- [ ] Students can upload PDF/DOCX files, see submission status, resubmit before deadline, and see clear late badge or closed-resubmission message after deadline.

**Verification:**
- [ ] Build & lint pass: `pnpm typecheck && pnpm lint && pnpm build`
- [ ] Manual check: Create an assessment as Staff, submit a PDF as Student, verify download & badge.

**Dependencies:** Task 13

**Files likely touched:**
- `src/app/(app)/assessments/page.tsx`
- `src/components/assessments/staff-assessments-view.tsx`
- `src/components/assessments/student-assessments-view.tsx`
- `src/components/assessments/create-assessment-dialog.tsx`
- `src/components/assessments/submit-assessment-dialog.tsx`

**Estimated scope:** Medium (5 files)

---

## Task 15: Wire `/assessments` navigation + proxy guard and add Phase 3 Playwright E2E suite

**Description:** Register `/assessments` in `AppShell` left sidebar (`STAFF`, `STUDENT`), `src/proxy.ts`, and `/` overview roadmap, and add `e2e/assessment-submission.spec.ts` covering assessment creation, PDF upload, pre-deadline resubmission, late-submission flagging, and authenticated file download.

**Acceptance criteria:**
- [ ] `e2e/assessment-submission.spec.ts` passes cleanly against PostgreSQL and local `StorageProvider`.
- [ ] Full check suite passes without regressions.

**Verification:**
- [ ] Full check passes: `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:e2e`

**Dependencies:** Task 14

**Files likely touched:**
- `src/components/layout/app-shell.tsx`
- `src/proxy.ts`
- `src/app/(app)/page.tsx`
- `e2e/assessment-submission.spec.ts`

**Estimated scope:** Medium (4 files)

---

## Checkpoint: Phase 3 Complete (After Tasks 11–15)
- [ ] All unit, integration, and Playwright E2E tests pass (`pnpm test && pnpm test:e2e`)
- [ ] `pnpm typecheck && pnpm lint && pnpm build` pass cleanly
- [ ] Ready for review before starting Phase 4

---

# Phase 4: Marksheet & Results (`marksheet-results`)

## Task 16: Add Phase 4 Prisma models and contracts

**Description:** Extend `prisma/schema.prisma` under `// === Phase 4: Marksheet & Results ===` with `ResultClassification` (`FAIL`, `PASS`, `MERIT`, `DISTINCTION`), `AssessmentGrade` (`studentId`, `assessmentId`, `score`, `classification`, `gradedById`, unique `(studentId, assessmentId)`), and `StudentResultRelease` (`studentId` unique, `isPublished`, `publishedAt`, `updatedById`), commit migration, and export `src/features/marksheet-results/contracts.ts`.

**Acceptance criteria:**
- [ ] `AssessmentGrade` and `StudentResultRelease` enforce unique `(studentId, assessmentId)` and `studentId` constraints with clean cascade rules.
- [ ] `pnpm db:migrate` applies cleanly without data loss.

**Verification:**
- [ ] Migration passes: `pnpm db:migrate`
- [ ] Typecheck passes: `pnpm typecheck`

**Dependencies:** Phase 1 Complete, Phase 3 Complete

**Files likely touched:**
- `prisma/schema.prisma`
- `prisma/migrations/`
- `src/features/marksheet-results/contracts.ts`

**Estimated scope:** Small (3 files)

---

## Task 17: Implement classification rules, Zod schemas, and unit tests

**Description:** Implement `classifyScore(score)` (`Distinction ≥ 70`, `Merit ≥ 60`, `Pass ≥ 40`, `Fail < 40`), numeric `0–100` integer/number validation schemas, and unit tests covering every classification threshold and invalid score boundary.

**Acceptance criteria:**
- [ ] `classifyScore` returns exact classifications at boundaries (`39` → `FAIL`, `40` → `PASS`, `59` → `PASS`, `60` → `MERIT`, `69` → `MERIT`, `70` → `DISTINCTION`, `100` → `DISTINCTION`).
- [ ] Zod rejects `< 0`, `> 100`, and non-numeric values.

**Verification:**
- [ ] Tests pass: `pnpm test tests/unit/marksheet-results/marksheet.test.ts`
- [ ] Typecheck passes: `pnpm typecheck`

**Dependencies:** Task 16

**Files likely touched:**
- `src/features/marksheet-results/domain.ts`
- `src/features/marksheet-results/schemas.ts`
- `tests/unit/marksheet-results/marksheet.test.ts`

**Estimated scope:** Small (3 files)

---

## Task 18: Implement marksheet grading, publish/withhold service, actions, and DB integration tests

**Description:** Implement `service.ts` and `actions.ts` (`STAFF` enters/updates `0–100` grades per student per assessment, toggles publish/withhold per student, and bulk-publishes all graded student marksheets at once; `STUDENT` fetches their own marksheet strictly gated by `isPublished === true`), plus DB integration tests verifying unpublished data isolation.

**Acceptance criteria:**
- [ ] `getStudentMarksheet` returns `{ published: false, entries: [] }` with zero grade leakage when a student's results are unpublished or withheld.
- [ ] `publishAllStudentResults` publishes marksheets for all students while `setStudentPublishStatus` lets Staff withhold or re-publish individual students; all mutations record `AuditLog`.
- [ ] Integration tests verify grade upsert, bulk publish-all, per-student withhold hiding results from Student, and `FORBIDDEN` if a Student attempts grading/publishing.

**Verification:**
- [ ] Tests pass: `pnpm test tests/integration/marksheet-results/marksheet.test.ts`
- [ ] Typecheck & lint pass: `pnpm typecheck && pnpm lint`

**Dependencies:** Task 17

**Files likely touched:**
- `src/features/marksheet-results/service.ts`
- `src/features/marksheet-results/actions.ts`
- `tests/integration/marksheet-results/marksheet.test.ts`

**Estimated scope:** Medium (3 files)

---

## Task 19: Build `/marksheets` UI for Staff and Students

**Description:** Implement `/marksheets` rendering Staff marksheet workbench (assessment selector or student-assessment matrix with numeric `0–100` grade entry, live classification badge, `Publish All Results` button, and per-student `Publish` / `Withhold` toggle) and Student marksheet view (clear withheld notice until published; full assessment grade + classification table once published).

**Acceptance criteria:**
- [ ] Staff can enter numeric grades (`0–100`), see automatic `Pass`/`Merit`/`Distinction`/`Fail` badges, bulk-publish all, and publish/withhold per student.
- [ ] Students see "Results not yet published" when withheld/unpublished and see their full marksheet only after publication.

**Verification:**
- [ ] Build & lint pass: `pnpm typecheck && pnpm lint && pnpm build`
- [ ] Manual check: Enter grade as Staff, verify Student sees withheld state, publish as Staff, reload Student view to see grade & classification.

**Dependencies:** Task 18

**Files likely touched:**
- `src/app/(app)/marksheets/page.tsx`
- `src/components/marksheets/staff-marksheet-view.tsx`
- `src/components/marksheets/student-marksheet-view.tsx`

**Estimated scope:** Medium (3 files)

---

## Task 20: Wire `/marksheets` navigation + proxy guard and add Phase 4 Playwright E2E suite

**Description:** Register `/marksheets` in `AppShell` left sidebar (`STAFF`, `STUDENT`), `src/proxy.ts`, and `/` overview roadmap (all 4 phases active), and add `e2e/marksheet-results.spec.ts` verifying grading, classification, unpublished withholding, bulk/per-student publishing, and Student marksheet visibility.

**Acceptance criteria:**
- [ ] `e2e/marksheet-results.spec.ts` passes end-to-end against PostgreSQL.
- [ ] Complete test suite (`vitest`, `playwright`, `typecheck`, `lint`, `build`) passes across Phase 0 and Phases 1–4.

**Verification:**
- [ ] Full check passes: `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:e2e`

**Dependencies:** Task 19

**Files likely touched:**
- `src/components/layout/app-shell.tsx`
- `src/proxy.ts`
- `src/app/(app)/page.tsx`
- `e2e/marksheet-results.spec.ts`

**Estimated scope:** Medium (4 files)

---

## Checkpoint: Phase 4 Complete (After Tasks 16–20)
- [ ] All unit, integration, and Playwright E2E tests pass (`pnpm test && pnpm test:e2e`)
- [ ] `pnpm typecheck && pnpm lint && pnpm build` pass with zero errors or suppressed checks
- [ ] All 4 Registry workflows and Phase 0 Core Foundation verified end-to-end against live PostgreSQL
