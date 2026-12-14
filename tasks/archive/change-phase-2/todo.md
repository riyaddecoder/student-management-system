# Task Breakdown: Change Phase 2

**Plan:** [plan.md](./plan.md)  
**Spec:** [SPEC-change-phase-2.md](../spec/SPEC-change-phase-2.md)  
**Phase ID:** `change-phase-2`

---

## Task 1: Split Admin `/fees` & `/payments` Pages with Payment Transaction Ledger

**Description:** Separate Admin Fees setup/assignment (`/fees`) and Payments collection/transaction history (`/payments`) into dedicated left-sidebar pages. Add `listPaymentTransactions()` to `src/features/fees-payments/service.ts` + schema/contracts, update `AppShell` navigation and breadcrumbs, refactor `/fees` to `FeesSetupWorkspace`, create `/payments` with `PaymentsWorkspace`, and point Admin Dashboard KPI/table links to the appropriate `/fees` or `/payments` destination.

**Acceptance criteria:**
- [x] Admin left sidebar lists `Fees` (`/fees`) and `Payments` (`/payments`) as separate navigation links; `STAFF` and `STUDENT` see neither and receive `403` on `/fees` and `/payments`.
- [x] `/fees` displays only Fee KPI cards and a filterable **Programme Fee Schedules** table list matching the Student Enrolment table layout (`Configure`/`Edit`/`Assign Missing Programme Fees`), with the bottom student/payment portion removed.
- [x] `/payments` displays Student Fee Balances (search, programme, overdue/unpaid/partial/paid/unassigned filters, inline `Assign Fee`, `Record Payment` modal) plus a **Payment Transactions** table showing recent transactions with reference numbers, dates, amounts, and recording officer.
- [x] Admin Dashboard links point overdue/payment/assignment actions to `/payments?...` and unconfigured `Set Fee` actions to `/fees`.

**Verification:**
- [x] Integration tests pass: `pnpm test tests/integration/fees-payments/fees.test.ts`
- [x] Build & typecheck pass: `pnpm typecheck && pnpm lint && pnpm build`

**Dependencies:** None

**Files likely touched:**
- `src/features/fees-payments/service.ts`
- `src/features/fees-payments/contracts.ts`
- `src/features/fees-payments/schemas.ts`
- `src/components/layout/app-shell.tsx`
- `src/components/fees/fees-workspace.tsx` (or `fees-setup-workspace.tsx`)
- `src/components/fees/payments-workspace.tsx`
- `src/app/(app)/fees/page.tsx`
- `src/app/(app)/payments/page.tsx`
- `src/components/dashboard/admin-dashboard.tsx`
- `tests/integration/fees-payments/fees.test.ts`

**Estimated scope:** Medium-Large (split clearly across fees service + UI routes)

---

## Task 2: Add Programme, Academic Year & Optional Student Target to `Assessment` Schema & Service

**Description:** Update `prisma/schema.prisma` to add required `programmeId`, required `academicYear`, and optional `targetStudentId` (`onDelete: Cascade`) to `Assessment` and run a Prisma migration. Implement `isStudentEligibleForAssessment()` in `domain.ts`, update `CreateAssessmentSchema`, `AssessmentSummary`, `createAssessment`, `listStaffAssessments`, `listStudentAssessments`, `submitAssessmentFile`, and `prisma/seed.ts`, and verify with unit & PostgreSQL integration tests.

**Acceptance criteria:**
- [x] `Assessment` requires valid `programmeId` and `academicYear`; optional `targetStudentId` must belong to the same `(programmeId, academicYear)` or throw `VALIDATION_ERROR`.
- [x] `listStudentAssessments` returns only assessments matching the student's `(programmeId, academicYear)` where `targetStudentId` is `null` or equals `student.id`.
- [x] `submitAssessmentFile` blocks uploads (`403 FORBIDDEN`) if the student is not eligible for the target assessment's programme, year, or specific student constraint.

**Verification:**
- [x] Unit & integration tests pass: `pnpm test tests/unit/assessment-submission tests/integration/assessment-submission`
- [x] Typecheck & lint pass: `pnpm typecheck && pnpm lint`

**Dependencies:** None

**Files likely touched:**
- `prisma/schema.prisma`
- `prisma/migrations/*`
- `prisma/seed.ts`
- `src/features/assessment-submission/contracts.ts`
- `src/features/assessment-submission/domain.ts`
- `src/features/assessment-submission/schemas.ts`
- `src/features/assessment-submission/service.ts`
- `tests/unit/assessment-submission/*`
- `tests/integration/assessment-submission/assessments.test.ts`

**Estimated scope:** Medium (backend schema + vertical domain/service/tests)

---

## Checkpoint 1: Fees/Payments Split & Assessment Targeting Backend Verified (After Tasks 1–2)
- [x] Separate `/fees` and `/payments` Admin pages verified
- [x] `Assessment` migration applied and cohort/individual scoping enforced in PostgreSQL tests
- [x] `pnpm typecheck && pnpm lint && pnpm test` pass

---

## Task 3: Update Create Assessment UI, Marksheets Grading Scope & Dashboards

**Description:** Update `src/app/(app)/assessments/page.tsx`, `StaffAssessmentsView`, `CreateAssessmentDialog`, and `StudentAssessmentsView` so Staff must select `Programme` and `Academic Year` (plus an optional Student filtered dynamically by that Programme + Year) when creating assessments, and display cohort/target badges. Update `getStaffMarksheetWorkbench`, `upsertAssessmentGrade` (server-side guard), and `StaffMarksheetView` so each assessment's grading sheet shows only eligible students. Update `getStudentDashboardData` & `getStaffDashboardData` in `src/features/dashboard/service.ts` so `Total Courses`, `Upcoming Assessments`, and `Pending Uploads` strictly reflect cohort/targeted assessments.

**Acceptance criteria:**
- [x] `CreateAssessmentDialog` provides required `Programme` select, required `Academic Year` input, and optional `Assign to Student` select filtered to matching enrolled students (defaulting to `"All students in Programme & Year"`).
- [x] `/marksheets` grading table filters rows to eligible students for the selected assessment, and `upsertAssessmentGrade` rejects cross-cohort grading server-side.
- [x] Student `/` dashboard `Total Courses` and `Upcoming Assessments` count only eligible assessments for that student.

**Verification:**
- [x] Integration tests pass: `pnpm test tests/integration/marksheet-results tests/integration/dashboard`
- [x] Build & lint pass: `pnpm typecheck && pnpm lint && pnpm build`

**Dependencies:** Task 2

**Files likely touched:**
- `src/app/(app)/assessments/page.tsx`
- `src/app/(app)/marksheets/page.tsx`
- `src/components/assessments/types.ts`
- `src/components/assessments/create-assessment-dialog.tsx`
- `src/components/assessments/staff-assessments-view.tsx`
- `src/components/assessments/student-assessments-view.tsx`
- `src/features/marksheet-results/service.ts`
- `src/components/marksheets/types.ts`
- `src/components/marksheets/staff-marksheet-view.tsx`
- `src/features/dashboard/service.ts`
- `src/components/dashboard/staff-dashboard.tsx`
- `tests/integration/marksheet-results/marksheet.test.ts`
- `tests/integration/dashboard/dashboard.test.ts`

**Estimated scope:** Medium-Large

---

## Task 4: Update Playwright E2E Specs & Full End-to-End Verification

**Description:** Update existing Playwright E2E specs (`core-foundation.spec.ts`, `fees-payments.spec.ts`, `assessment-submission.spec.ts`, `marksheet-results.spec.ts`, `dashboard-and-auth.spec.ts`) to exercise separated `/fees` vs `/payments` Admin workflows, Staff assessment creation with Programme + Academic Year (+ optional Student), cross-cohort invisibility/denial, and scoped marksheet grading. Run the complete verification suite cleanly.

**Acceptance criteria:**
- [x] All Playwright E2E specs verify both separated Admin pages (`/fees`, `/payments`) and cohort/student-targeted assessments & marksheets.
- [x] `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:e2e` pass with zero errors or skipped tests.

**Verification:**
- [x] Full suite passes: `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:e2e`

**Dependencies:** Task 1, Task 3

**Files likely touched:**
- `e2e/core-foundation.spec.ts`
- `e2e/fees-payments.spec.ts`
- `e2e/assessment-submission.spec.ts`
- `e2e/marksheet-results.spec.ts`
- `e2e/dashboard-and-auth.spec.ts`

**Estimated scope:** Medium (5 files)

---

## Checkpoint 2: Change Phase 2 Complete (After Tasks 3–4)
- [x] Admin `/fees` and `/payments` split verified end-to-end
- [x] Assessment & Marksheet Programme/Year (+ optional Student) scoping verified end-to-end
- [x] Full `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:e2e` pass
- [x] Ready for PR to `main`
