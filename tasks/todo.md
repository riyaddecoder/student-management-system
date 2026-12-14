# Task Breakdown: Change Phase 3

**Plan:** [plan.md](./plan.md)  
**Spec:** [SPEC-change-phase-3.md](../spec/SPEC-change-phase-3.md)  
**Phase ID:** `change-phase-3`

---

## Task 1: Auto-Assign & Sync Student Fees + Verify Dashboard Overdue Flagging

**Description:** Update `upsertProgrammeFee()` (`src/features/fees-payments/service.ts`) so saving or editing a programme fee transactionally creates missing `StudentFee` rows for matching `(programmeId, academicYear)` students and updates `assignedAmountCents`/`dueDate` on existing cohort `StudentFee` rows (blocking with `CONFLICT` if reduced below already-paid totals). Also update `createStudentRecord()` and `updateStudentRecord()` (`src/features/student-enrolment/service.ts`) to auto-assign `StudentFee` whenever a matching `ProgrammeFee` already exists, and ensure `student-enrolment` actions revalidate `/payments` and `/`. Verify `AdminDashboard` (`/`), `listOverdueStudents`, and integration tests confirm overdue students are immediately flagged on the dashboard.

**Acceptance criteria:**
- [x] Creating or updating a `ProgrammeFee` automatically assigns fees to all unassigned students in `(programmeId, academicYear)` and updates existing assigned `StudentFee` due dates & amounts cleanly.
- [x] Lowering a `ProgrammeFee` below any cohort student's already-paid amount fails atomically with `409 CONFLICT` without partial updates.
- [x] Creating a new student (or updating cohort) automatically assigns `StudentFee` inside the transaction when a matching `ProgrammeFee` exists.
- [x] Overdue students (`dueDate < today` and `outstandingCents > 0`) appear automatically in `AdminDashboard` (`Overdue Balance`, `Overdue Balances` table, and `Fees Remaining`) without manual fee assignment.

**Verification:**
- [x] Integration tests pass: `pnpm test tests/integration/fees-payments/fees.test.ts tests/integration/student-enrolment/enrolment.test.ts tests/integration/dashboard/dashboard.test.ts`
- [x] Typecheck & lint pass: `pnpm typecheck && pnpm lint`

**Dependencies:** None

**Files likely touched:**
- `src/features/fees-payments/service.ts`
- `src/features/student-enrolment/service.ts`
- `src/features/student-enrolment/actions.ts`
- `tests/integration/fees-payments/fees.test.ts`
- `tests/integration/student-enrolment/enrolment.test.ts`
- `tests/integration/dashboard/dashboard.test.ts`

**Estimated scope:** Medium (3 source files + integration tests)

---

## Task 2: Replace Eager Student Preload on `/assessments` with Bounded Lookup API

**Description:** Remove `listStudentsSummary()` from `src/app/(app)/assessments/page.tsx` so Staff `/assessments` never serializes all students into RSC props. Implement `searchCohortStudents()` in `src/features/student-enrolment/service.ts` (SQL `count()` + `findMany()` capped at `take <= 20` on indexed `(programmeId, academicYear, status)`), expose `GET /api/students/lookup` in `src/app/api/students/lookup/route.ts` (`requireRole(['ADMIN', 'STAFF'])`), and refactor `StaffAssessmentsView` + `CreateAssessmentDialog` to show live cohort count and debounced async student search when targeting an individual student.

**Acceptance criteria:**
- [x] `src/app/(app)/assessments/page.tsx` fetches only `listStaffAssessments()` and `listActiveProgrammes()` (zero full-table student fetch).
- [x] `GET /api/students/lookup` rejects unauthenticated (`401`) and `STUDENT` (`403`) requests, validates inputs (`programmeId`, `academicYear`, `q`, `limit <= 20`), and returns `{ totalCount, students }`.
- [x] `CreateAssessmentDialog` defaults to all enrolled students (displaying `totalCount`), and allows Staff to optionally search & pick an individual student via debounced lookup without loading the entire directory.

**Verification:**
- [x] Unit/integration tests pass: `pnpm test tests/integration/student-enrolment/enrolment.test.ts` (plus lookup route tests)
- [x] Build & typecheck pass: `pnpm typecheck && pnpm lint && pnpm build`

**Dependencies:** None

**Files likely touched:**
- `src/features/student-enrolment/service.ts`
- `src/app/api/students/lookup/route.ts`
- `src/app/(app)/assessments/page.tsx`
- `src/components/assessments/staff-assessments-view.tsx`
- `src/components/assessments/create-assessment-dialog.tsx`
- `src/components/assessments/types.ts`
- `tests/integration/student-enrolment/enrolment.test.ts`
- `tests/unit/student-enrolment/lookup-route.test.ts`

**Estimated scope:** Medium

---

## Checkpoint 1: Auto-Fees & Scalable Student Lookup Verified (After Tasks 1–2)
- [ ] Fee auto-assignment/sync & overdue dashboard flagging verified on PostgreSQL
- [ ] Bounded `/api/students/lookup` & async `CreateAssessmentDialog` verified without bulk preload
- [ ] `pnpm typecheck && pnpm lint && pnpm test` pass

---

## Task 3: Remove Layout Role Badges & Sidebar `Account Security` Nav Link

**Description:** Update `src/components/layout/app-shell.tsx` to strip `ADMIN`, `STAFF`, and `STUDENT` `<Badge>` pills from the sidebar footer profile card, mobile top bar, and desktop top header bar (`Signed in as {user.name}`). Remove `Account Security` (`/change-password`) from `PRIMARY_NAV` so only core workflows appear in the primary left sidebar list, and add a compact `"Change password"` link (`/change-password`) inside the bottom profile footer card right above `Sign out`.

**Acceptance criteria:**
- [ ] Zero `{user.role}` / `ADMIN` / `STAFF` / `STUDENT` badges render anywhere in `AppShell` layout headers or profile card.
- [ ] `Primary sidebar navigation` (`PRIMARY_NAV`) does not render an `Account Security` link.
- [ ] Signed-in users can still navigate cleanly to `/change-password` via the compact `"Change password"` link in the sidebar footer, and users with `mustChangePassword === true` see zero workflow links in `PRIMARY_NAV` while completing password rotation.

**Verification:**
- [ ] Build & lint pass: `pnpm typecheck && pnpm lint && pnpm build`

**Dependencies:** None

**Files likely touched:**
- `src/components/layout/app-shell.tsx`

**Estimated scope:** Small (1 file)

---

## Task 4: Update Playwright E2E Suite & Full Verification

**Description:** Update `e2e/fees-payments.spec.ts` (confirming programme fee creation auto-assigns matching students and flags overdue on `/` automatically), `e2e/assessment-submission.spec.ts` (verifying bounded target student search + cohort targeting inside `CreateAssessmentDialog`), `e2e/core-foundation.spec.ts`, and `e2e/dashboard-and-auth.spec.ts` (verifying absence of role badges in layout, absence of `Account Security` in primary sidebar nav, and working footer `Change password` navigation). Execute full verification suite cleanly.

**Acceptance criteria:**
- [ ] All Playwright E2E specs pass reflecting auto-assigned fees, scalable assessment student lookup, clean layout chrome, and footer password change link.
- [ ] `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:e2e` pass cleanly with zero skipped assertions.

**Verification:**
- [ ] Full suite passes: `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:e2e`

**Dependencies:** Task 1, Task 2, Task 3

**Files likely touched:**
- `e2e/fees-payments.spec.ts`
- `e2e/assessment-submission.spec.ts`
- `e2e/core-foundation.spec.ts`
- `e2e/dashboard-and-auth.spec.ts`

**Estimated scope:** Medium (4 files)

---

## Checkpoint 2: Change Phase 3 Complete (After Tasks 3–4)
- [ ] Fee auto-assignment, overdue dashboard flagging, bounded student lookup, and minimalist layout chrome verified end-to-end
- [ ] Full `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:e2e` pass cleanly
- [ ] Ready for PR to `main`
