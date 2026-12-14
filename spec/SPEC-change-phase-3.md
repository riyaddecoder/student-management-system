# Spec: Change Phase 3 — Auto-Assigned Fees, Scalable Student Lookup & Clean App Chrome

- **Phase ID:** `change-phase-3`
- **Status:** Draft (Pending Approval / Implementation)
- **Capability Map:** [capability-map.md](./capability-map.md)
- **Source Intent:** [student-registry-system.md](../docs/intent/student-registry-system.md)
- **Builds On:** [SPEC-change-phase-2.md](./SPEC-change-phase-2.md)

---

## Assumptions

1. **Full Fee Auto-Sync:** When Admin creates or updates a `ProgrammeFee` (`upsertProgrammeFee`), the backend transactionally creates `StudentFee` rows for all unassigned students in that `(programmeId, academicYear)` AND updates `assignedAmountCents` + `dueDate` on existing assigned students in that cohort (returning `409 CONFLICT` if lowered below any student's already-paid total). Likewise, enrolling a new student (or switching cohort) automatically assigns `StudentFee` if a `ProgrammeFee` already exists for their `(programmeId, academicYear)`.
2. **Overdue Dashboard Flagging:** Because fees auto-assign on `ProgrammeFee` upsert and student enrolment, any student whose `dueDate < today` and `outstandingCents > 0` is immediately flagged on the Admin Registry dashboard (`/`) in the `Overdue Balance` KPI card, the red `Overdue Balances` alert table, and `Fees Remaining (Last 5)` without manual fee-sync clicks.
3. **Scalable Cohort Lookup:** Staff `/assessments` page must NEVER preload the full student directory (`listStudentsSummary()`). `CreateAssessmentDialog` fetches a SQL cohort count + up to 20 matching `ENROLLED` students on demand via an authenticated lookup endpoint (`GET /api/students/lookup`).
4. **Role-Free Layout Chrome & Footer Password Link:** `AppShell` strips `ADMIN`, `STAFF`, and `STUDENT` role badges from both the sidebar user card and top bar headers, removes `Account Security` from the primary left sidebar navigation list, and places a compact `"Change password"` link (`/change-password`) inside the bottom profile footer above `Sign out`.

---

## 1. Objective

1. Eliminate manual fee-assignment friction by keeping `StudentFee` records automatically synchronized whenever programme fee schedules are created/updated or students are enrolled/updated, ensuring overdue balance alerts on the Registry dashboard trigger immediately and reliably.
2. Make Staff assessment creation scale cleanly to thousands of students by replacing the eager full-student preload with indexed, bounded (`limit <= 20`) server lookup.
3. Refine workspace layout chrome for production readiness by removing explicit role badges (`ADMIN`/`STAFF`/`STUDENT`) from navigation headers/cards and relocating `/change-password` from the primary sidebar nav to the profile footer.

---

## 2. User Stories & Acceptance Criteria

### US-CP3.1: Automatic Student Fee Assignment & Synchronization + Dashboard Overdue Flagging
- **As a** Registry Administrator,
- **I want** creating or updating a Programme Fee (or enrolling a student in a cohort with an existing fee) to automatically assign and update all matching students' `StudentFee` obligations and due dates,
- **So that** I do not have to manually assign fees per student and overdue students immediately appear flagged on the Registry dashboard.
- **Acceptance Criteria:**
  - `upsertProgrammeFee()` atomically:
    1. Rejects with `CONFLICT` if any student in `(programmeId, academicYear)` already paid more than the new `amountCents`.
    2. Updates `assignedAmountCents`, `dueDate`, and `programmeFeeId` for existing `StudentFee` records belonging to `(programmeId, academicYear)`.
    3. Inserts `StudentFee` records for all previously unassigned students in `(programmeId, academicYear)`.
  - `createStudentRecord()` (and `updateStudentRecord()` when unassigned or cohort changes safely) auto-assigns `StudentFee` inside the transaction when a matching `ProgrammeFee` exists.
  - Admin `/` dashboard accurately flags every student with `outstandingCents > 0` past `dueDate` in `Overdue Balance`, `Overdue Balances (N)` alert table, and `Fees Remaining (Last 5)`.

### US-CP3.2: Scalable Bounded Cohort Lookup in Staff Assessment Creation
- **As an** Academic Staff member,
- **I want** the Create Assessment modal to look up cohort size and optional target students via server search rather than downloading all students in the university,
- **So that** `/assessments` remains fast and lightweight even with thousands of student records.
- **Acceptance Criteria:**
  - `src/app/(app)/assessments/page.tsx` does NOT call `listStudentsSummary()`.
  - `GET /api/students/lookup` (`ADMIN | STAFF` only; `401`/`403` otherwise) accepts `programmeId`, `academicYear`, optional `q`, and `limit` (capped at `20`), returning `{ totalCount, students }` via indexed PostgreSQL queries (`COUNT(*)` + `take: 20`).
  - `CreateAssessmentDialog` defaults to `"All enrolled students in cohort"` (displaying live SQL `totalCount`) and provides an optional specific-student search input querying `/api/students/lookup` with debounce.

### US-CP3.3: Clean Role-Free Layout & Removal of Sidebar `Account Security`
- **As a** signed-in user (Admin, Staff, or Student),
- **I want** a clean workspace chrome without explicit role tags (`ADMIN`, `STAFF`, `STUDENT`) in the layout or an `Account Security` link cluttering the primary sidebar nav,
- **So that** the interface feels like focused operational software while keeping password updates reachable in the account footer.
- **Acceptance Criteria:**
  - `AppShell` renders zero `ADMIN`/`STAFF`/`STUDENT` role badges in the sidebar user card, mobile header, or desktop header bar.
  - `PRIMARY_NAV` (`Primary sidebar navigation`) contains no `Account Security` link.
  - A subtle `"Change password"` link (`/change-password`) renders inside the bottom user profile footer card right above `Sign out` (with `PRIMARY_NAV` remaining empty when `mustChangePassword === true`).

---

## 3. Commands

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm test:e2e
```

---

## 4. Testing Strategy

- **PostgreSQL Integration (`tests/integration/`):**
  - `fees-payments/fees.test.ts`: Verify `upsertProgrammeFee` auto-assigns unassigned cohort students, updates existing unpaid/partial `StudentFee` due dates & amounts, and blocks lowering below `paidCents`; verify `createStudentRecord` auto-assigns when a matching `ProgrammeFee` already exists; verify `listOverdueStudents` & `AdminDashboard` immediately reflect newly added past-due fees.
  - `student-enrolment/enrolment.test.ts` & `assessment-submission/`: Verify `searchCohortStudents` respects `(programmeId, academicYear, status = 'ENROLLED')`, search query filtering, and `limit <= 20`.
- **Unit (`tests/unit/`):** Verify `/api/students/lookup` RBAC / query parameter validation.
- **Playwright E2E (`e2e/`):**
  - `fees-payments.spec.ts`: Configuring a past-due programme fee on `/fees` auto-assigns matching students and flags them as overdue on `/` immediately without a manual Assign Fee step.
  - `assessment-submission.spec.ts`: Staff can select Programme + Academic Year and optionally search/select a targeted student via bounded lookup.
  - `core-foundation.spec.ts` & `dashboard-and-auth.spec.ts`: Verify zero layout role badges, absence of `Account Security` in `PRIMARY_NAV`, and working footer `Change password` link.

---

## 5. Boundaries

- **Always:** Preserve transaction atomicity when updating `StudentFee` rows alongside `ProgrammeFee`; strictly cap `/api/students/lookup` (`limit <= 20`) and enforce `ADMIN | STAFF` RBAC.
- **Never:** Load unbounded `Student` lists into `/assessments` RSC payloads; keep `/admin/users` Admin role management column intact (only remove role labels from shared `AppShell` layout).
