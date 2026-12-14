# Spec: Change Phase 2 — Split Admin Fees & Payments Pages + Cohort-Scoped Assessments

- **Phase ID:** `change-phase-2`
- **Status:** Draft (Pending Approval / Implementation)
- **Capability Map:** [capability-map.md](./capability-map.md)
- **Source Intent:** [student-registry-system.md](../docs/intent/student-registry-system.md)
- **Supersedes / Refines:** `fees-payments`, `assessment-submission`, `marksheet-results`, `dashboard`

---

## Assumptions

1. **Separated Admin Pages:** In the Admin panel (`ADMIN` role only), `/fees` handles **Programme Fee Schedules & Fee Assignment** (`Fees`), while `/payments` handles **Student Fee Balances, Recording Payments & Payment Transaction History** (`Payments`). Both routes stay hidden from and deny (`403`) `STAFF` and `STUDENT`.
2. **Assessment Targeting (`Programme` + `Academic Year` + Optional Specific Student):** Every assessment created by `STAFF` MUST belong to a single `Programme` and `Academic Year` (`2000–2100`), with an optional `targetStudentId` defaulting to `"All students in Programme & Year"`.
3. **Referential Safety on Single-Student Targeting:** Deleting a targeted `Student` must cascade (`onDelete: Cascade`) rather than setting `targetStudentId = NULL`, preventing an individual assessment from silently widening to an entire cohort.
4. **End-to-End Scope Isolation:** Student `/assessments`, Student `/` dashboard (`Total Courses`, `Upcoming Assessments`, `Pending Uploads`), upload endpoint `/api/assessments/[id]/submit`, Staff `/marksheets` grading table, and `upsertAssessmentGrade` all enforce exact `(programmeId, academicYear[, targetStudentId])` eligibility.

---

## 1. Objective

1. Separate Admin **Fees** setup/assignment from **Payments** collection & transaction auditing into dedicated left-sidebar pages (`/fees` and `/payments`) so Registry Administrators can manage tuition fee configuration independently from day-to-day payment processing.
2. Eliminate university-wide broadcast of Staff assessments by requiring **Programme** and **Academic Year** (plus optional **Specific Student**) when Staff creates an assessment, ensuring coursework submissions and marksheet grading stay strictly scoped to matching cohorts.

---

## 2. User Stories & Acceptance Criteria

### US-CP2.1: Dedicated Admin Fees Page (`/fees`) vs Payments Page (`/payments`)
- **As a** Registry Administrator,
- **I want** separate `Fees` (`/fees`) and `Payments` (`/payments`) workspace pages in the left sidebar,
- **So that** programme tuition configuration/assignment and payment transaction collection live in focused screens without clutter.
- **Acceptance Criteria:**
  - Admin left sidebar displays distinct links: `Fees` (`/fees`) and `Payments` (`/payments`). Non-Admin roles see neither and receive `403 — Access Denied` on direct navigation to `/fees` or `/payments`.
  - `/fees` renders:
    - KPI summary (`Configured Schedules`, `Assigned Fees`, `Awaiting Fee Assignment`)
    - **Programme Fee Schedules** section (`Configure Programme Fee`, `Edit`, `Assign Missing Programme Fees`)
    - **Student Fee Assignment** table (searchable by student/programme/assignment status with per-student `Assign Fee`)
  - `/payments` renders:
    - KPI summary (`Total Outstanding`, `Total Collected`, `Overdue Accounts`, `Paid Accounts`)
    - **Student Fee Ledgers** table (searchable & filterable by programme and status `OVERDUE`/`UNPAID`/`PARTIAL`/`PAID`, opening `RecordPaymentDialog` for assigned accounts)
    - **Recent Payment Transactions** ledger (`Reference`, `Payment Date`, `Student`, `Programme`, `Amount`, `Notes`, `Recorded By`) backed by PostgreSQL query `listPaymentTransactions()`
  - Admin `/` dashboard links route overdue/payment actions (`Overdue Balance`, `Fees Remaining`, `Pay`, `Open Ledger`) to `/payments?...` and fee setup actions (`Awaiting Fees`, `Assign`, `Set Fee`) to `/fees?...`.

### US-CP2.2: Cohort-Scoped & Student-Targeted Assessments (`/assessments`)
- **As an** Academic Staff member,
- **I want** to select a `Programme`, `Academic Year`, and optionally a specific `Student` when creating an assessment,
- **So that** coursework is assigned only to eligible students rather than every student in the university.
- **Acceptance Criteria:**
  - `Assessment` model stores required `programmeId` (`FK -> Programme`), required `academicYear` (`Int`), and optional `targetStudentId` (`FK -> Student`, nullable).
  - Creating an assessment via `CreateAssessmentDialog` / `createAssessment()` requires `programmeId` and `academicYear` and verifies any supplied `targetStudentId` belongs to that exact `(programmeId, academicYear)`.
  - Staff `/assessments` displays target scope badges (`CS-BSC · 2025` or `CS-BSC · 2025 · SMS-2025-0001`) and supports filtering assessments by Programme / Academic Year.
  - Student `/assessments` and Student `/` dashboard (`Total Courses`, `Upcoming Assessments`, `Pending Uploads`) display ONLY assessments matching the signed-in student's `(programmeId, academicYear)` where `targetStudentId IS NULL OR targetStudentId = student.id`.
  - `POST /api/assessments/[id]/submit` rejects uploads from students who do not match the assessment's cohort/target with `403 FORBIDDEN`.

### US-CP2.3: Cohort-Scoped Marksheet Grading (`/marksheets`)
- **As an** Academic Staff member,
- **I want** `/marksheets` grading sheets to list only students eligible for the selected assessment,
- **So that** I do not accidentally grade students from unrelated programmes or academic years.
- **Acceptance Criteria:**
  - On `/marksheets`, selecting an assessment renders only students matching that assessment's `(programmeId, academicYear[, targetStudentId])`.
  - `upsertAssessmentGrade` enforces `isStudentEligibleForAssessment()` server-side and rejects cross-cohort grade writes.

---

## 3. Commands

```bash
pnpm exec prisma migrate dev --name add_assessment_programme_year_target
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm test:e2e
```

---

## 4. Testing Strategy

- **Unit (`tests/unit/`):** Update `assessment-submission` schema/domain tests to validate `programmeId`, `academicYear`, and `isStudentEligibleForAssessment` matching/non-matching rules.
- **PostgreSQL Integration (`tests/integration/`):**
  - `fees-payments`: verify `listPaymentTransactions()` ordering/filtering + search alongside ledger calculations.
  - `assessment-submission`: verify multi-cohort isolation (Student A sees & uploads to CS-BSC 2025; Student B in BUS-BBA 2025 or CS-BSC 2026 does not see and gets `403` on upload; single-student targeting isolates to one student).
  - `marksheet-results` & `dashboard`: verify server-side cohort grade rejection and Student dashboard `Total Courses` / `Upcoming Assessments` scoping.
- **E2E (`e2e/`):** Verify `/fees` vs `/payments` Admin separation, non-Admin `403` on both, Staff creating Programme+Year(+Student)-scoped assessments, Student visibility isolation, and scoped `/marksheets` grading end-to-end.

---

## 5. Boundaries

- **Always:** Preserve existing `FeesLookupContract` / `AssessmentLookupContract` module boundaries; verify PostgreSQL transactions and RBAC checks on every route/action.
- **Never:** Modify `prisma/migrations` history destructively, allow `STAFF`/`STUDENT` access to `/fees` or `/payments`, or expose cross-cohort assessments in student queries.
