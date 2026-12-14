# Implementation Plan: Change Phase 3 — Auto-Assigned Fees, Scalable Student Lookup & Clean App Chrome

**Phase ID:** `change-phase-3` (follows Change Phase 2)  
**Specification:** [SPEC-change-phase-3.md](../spec/SPEC-change-phase-3.md)  
**Capability map:** [capability-map.md](../spec/capability-map.md)  
**Previous archive:** [Change Phase 2](./archive/change-phase-2/plan.md)  
**Task tracker:** [todo.md](./todo.md)

## Overview

Implement **Change Phase 3 (`change-phase-3`)** on branch `feat/change-phase-3`:
1. **Auto-Assign & Update Student Fees + Dashboard Overdue Flagging:** Saving or updating a `ProgrammeFee` (`upsertProgrammeFee`) automatically assigns `StudentFee` rows to all unassigned students in that `(programmeId, academicYear)` and updates `assignedAmountCents`/`dueDate` on existing cohort `StudentFee` rows (protecting against lowering below already-paid amounts). Enrolling or updating a student auto-assigns `StudentFee` if a `ProgrammeFee` already exists, ensuring overdue balances flag automatically on `/`.
2. **Scalable Cohort Lookup on Staff `/assessments`:** Stop fetching `listStudentsSummary()` in `src/app/(app)/assessments/page.tsx`. Add bounded SQL lookup `searchCohortStudents` + `GET /api/students/lookup` (`limit <= 20`, `ADMIN | STAFF` RBAC) and update `CreateAssessmentDialog` with on-demand async search + cohort count.
3. **Clean Layout Chrome (`AppShell`):** Remove `ADMIN`, `STAFF`, and `STUDENT` role badges from layout headers and sidebar footer card, remove `Account Security` from `PRIMARY_NAV`, and place a compact `"Change password"` link inside the bottom user profile footer above `Sign out`.

## Architecture Decisions

- **Atomic Fee Auto-Sync (`upsertProgrammeFee` + `createStudentRecord` / `updateStudentRecord`):** Extract a shared transactional helper `syncCohortStudentFeesInTx(tx, fee)` inside `src/features/fees-payments/service.ts` (also exporting an internal or contract helper so `student-enrolment` auto-assigns cleanly when a matching `ProgrammeFee` exists) while respecting existing `paidCents` invariants (`CONFLICT` if a fee reduction goes below an already-paid amount).
- **Dashboard Overdue Flagging:** Verify `listOverdueStudents()` and `getAdminDashboardData()` immediately surface all overdue accounts once auto-assigned (`Overdue Balance` KPI card, red `Overdue Balances` table on `/`, and `Overdue` status badges in `Fees Remaining (Last 5)`).
- **Zero Eager Student Directory Loading on `/assessments`:** `/assessments` RSC loads only `listStaffAssessments()` and `listActiveProgrammes()`. Inside `CreateAssessmentDialog`, selecting `(programmeId, academicYear)` triggers a lightweight debounced `fetch('/api/students/lookup?programmeId=...&academicYear=...')` returning `{ totalCount, students }` capped at `20` items.
- **Minimalist `AppShell` Chrome:** Remove role `<Badge>` elements across desktop/mobile headers and profile card in `src/components/layout/app-shell.tsx`. Remove `/change-password` (`Account Security`) from `PRIMARY_NAV` and render a compact footer `<Link href="/change-password">Change password</Link>` inside the sidebar user card.

## Dependency Graph

```text
Task 1: Auto-assign/sync StudentFee in upsertProgrammeFee & student-enrolment + verify Dashboard Overdue alerts
   │
   ├── (Independent Backend + UI slices)

Task 2: Bounded searchCohortStudents + /api/students/lookup + CreateAssessmentDialog async search (remove listStudentsSummary from /assessments)
   │
Task 3: Remove AppShell role badges & sidebar Account Security nav item (add profile footer Change password link)
   │
   ▼
Task 4: Update Playwright E2E specs across Fees, Assessments, Layout & Security + full verification suite
```

## Task List

- [x] Task 1: Auto-assign & sync `StudentFee` on `upsertProgrammeFee` and student enrolment/update + verify overdue flagging on `/` (`fees-payments`, `student-enrolment`, integration tests)
- [ ] Task 2: Replace eager all-student fetch on `/assessments` with indexed `/api/students/lookup` (`limit <= 20`) and debounced search in `CreateAssessmentDialog`
- [ ] Task 3: Remove layout role badges and left-sidebar `Account Security` nav link in `AppShell`, placing `"Change password"` in the profile footer
- [ ] Task 4: Update Playwright E2E specs (`fees-payments`, `assessment-submission`, `core-foundation`, `dashboard-and-auth`) and run full verification (`typecheck`, `lint`, `test`, `build`, `test:e2e`)

## Checkpoints

### Checkpoint 1 (After Tasks 1–2)
- [ ] Creating/updating a `ProgrammeFee` automatically creates/updates cohort `StudentFee` rows; enrolling a student auto-assigns when a fee schedule exists; overdue alerts populate on `/` (`pnpm test`)
- [ ] `/assessments` never calls `listStudentsSummary()`; `/api/students/lookup` enforces `ADMIN | STAFF` RBAC and returns capped cohort results (`pnpm test`)
- [ ] `pnpm typecheck && pnpm lint` pass

### Checkpoint 2 (After Tasks 3–4)
- [ ] Layout chrome contains zero role tags and zero `Account Security` link in `PRIMARY_NAV`, with working footer `"Change password"` navigation
- [ ] Full `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:e2e` pass across all suites
