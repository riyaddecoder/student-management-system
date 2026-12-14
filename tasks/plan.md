# Implementation Plan: Change Phase 2 — Split Fees/Payments Pages & Cohort-Scoped Assessments

**Phase ID:** `change-phase-2` (follows Change Phase 1)  
**Specification:** [SPEC-change-phase-2.md](../spec/SPEC-change-phase-2.md)  
**Capability map:** [capability-map.md](../spec/capability-map.md)  
**Previous archive:** [Change Phase 1](./archive/change-phase-1/plan.md)  
**Task tracker:** [todo.md](./todo.md)

## Overview

Implement **Change Phase 2 (`change-phase-2`)** on a new feature branch (e.g., `feat/change-phase-2` off `main`):
1. Split Admin **Fees & Payments** into two dedicated pages in the Admin panel and left sidebar:
   - `/fees` (**Fees**): Programme Fee Schedules table list matching Student Enrolment style (`Configure` / `Edit` / `Assign Missing Programme Fees`) and fee summary KPIs only (no student payment/ledger portion).
   - `/payments` (**Payments**): Real-time Student Balances / Overdue filtering, inline fee assignment, `Record Payment` modal, and searchable Recent Payment Transactions ledger.
2. Require **Programme** + **Academic Year** (plus optional **Specific Student**) whenever Staff creates an assessment so assessments, file uploads, `/assessments`, `/marksheets` grading tables, and Student `/` dashboards strictly isolate to matching students instead of broadcasting to the whole university.

## Architecture Decisions

- **Nav & Route Separation (`AppShell`, `/fees`, `/payments`):** Replace the single `"Fees & Payments"` sidebar entry with `"Fees"` (`/fees`) and `"Payments"` (`/payments`) strictly for `ADMIN`. Keep `/fees` focused strictly on Programme Fee Schedules and fee summary cards (`FeesWorkspace` + `ProgrammeFeeDialog`), and handle Student Balances, inline `Assign Fee`, `RecordPaymentDialog`, and Recent Payment Transactions inside `PaymentsWorkspace` (`/payments`). Route Admin Dashboard overdue/payment/assignment links to `/payments` and unconfigured `Set Fee` links to `/fees`.
- **Payment Transaction Query (`listPaymentTransactions`):** Add a read query on `src/features/fees-payments/service.ts` returning paginated/searchable `PaymentTransaction` rows joined with `student`, `programme`, and `recordedBy` user so `/payments` surfaces a real cross-student audit ledger alongside balance rows.
- **`Assessment` Cohort Targeting Schema (`prisma/schema.prisma`):** Add required `programmeId` (`Restrict`), required `academicYear` (`Int`), and optional `targetStudentId` (`String?`, **`onDelete: Cascade`** so deleting an individually targeted student never exposes their assignment to the whole cohort). Add composite index `[programmeId, academicYear, deadline, isOpen]`.
- **Single Source of Truth Eligibility (`isStudentEligibleForAssessment`):** Define `isStudentEligibleForAssessment(student, assessment)` in `src/features/assessment-submission/domain.ts` and enforce it uniformly across `listStudentAssessments()`, `submitAssessmentFile()`, `upsertAssessmentGrade()`, `getStaffMarksheetWorkbench()` UI filtering, and `getStudentDashboardData()`.

## Dependency Graph

```text
Task 1: Split Admin /fees & /payments + listPaymentTransactions + AdminDashboard links
   │
   └── (Independent UI/Fees vertical slice)

Task 2: Schema migration (Assessment programmeId, academicYear, targetStudentId) + Assessment service/tests
   │
   ▼
Task 3: Update CreateAssessmentDialog, Staff/Student Assessments UI, Marksheets scoping & Dashboard queries
   │
   ▼
Task 4: Update & expand Playwright E2E specs across Fees/Payments/Assessments/Marksheets + full verify
```

## Task List

- [x] Task 1: Split Admin `/fees` (Fee Schedules & Assignment) and `/payments` (Ledgers, Record Payment & Transaction History) + update sidebar & Admin Dashboard links
- [x] Task 2: Migrate `Assessment` schema (`programmeId`, `academicYear`, optional `targetStudentId`) and enforce eligibility in `assessment-submission` service + seed + unit/integration tests
- [x] Task 3: Update Staff Create Assessment UI (Programme, Year, optional Student filter), Marksheets student scoping (`service` + UI), and Student/Staff dashboard queries + integration tests
- [x] Task 4: Update Playwright E2E suite for `/fees` vs `/payments` and cohort-scoped assessments/marksheets, then verify full build & test suite

## Checkpoints

### Checkpoint 1 (After Tasks 1–2)
- [x] `/fees` and `/payments` render cleanly as separate Admin-only pages with real PostgreSQL queries
- [x] Prisma migration `add_assessment_programme_year_target` applied cleanly; cohort & individual eligibility enforced in service + unit/integration tests (`pnpm test`)
- [x] `pnpm typecheck && pnpm lint` pass

### Checkpoint 2 (After Tasks 3–4)
- [x] Staff must pick `Programme` + `Academic Year` (+ optional `Student`) when creating assessments; Student views, Marksheets grading table, and Student `/` dashboard strictly scope to matching students
- [x] Full `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:e2e` pass across all suites
