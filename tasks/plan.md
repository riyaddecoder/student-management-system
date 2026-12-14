# Implementation Plan: Change Phase 1 — Dashboard, Login & Account Security Refinement

**Phase ID:** `change-phase-1` (follows Phases 0–4)  
**Capability map:** [capability-map.md](../spec/capability-map.md)  
**Statement of intent:** [student-registry-system.md](../docs/intent/student-registry-system.md)  
**Completed archives:** [Phase 0](./archive/phase-0-core-foundation/plan.md), [Phase 1](./archive/phase-1-student-enrolment/plan.md), [Phase 2](./archive/phase-2-fees-payments/plan.md), [Phase 3](./archive/phase-3-assessment-submission/plan.md), [Phase 4](./archive/phase-4-marksheet-results/plan.md)  
**Task tracker:** [todo.md](./todo.md)

## Overview

Implement **Change Phase 1 (`change-phase-1`)** on a feature branch (e.g., `fix/login-dashboard-upadate` rebased/fast-forwarded onto `main`) atop the merged Phase 0–4 codebase:
1. Simplify `/login` into a clean centered login card without the two-column left promo sidebar or the `"Use your assigned Registry email (e.g. name@registry.local)."` email hint line.
2. Move `/change-password` into the logged-in `(app)` route group so signed-in users remain inside the persistent left-sidebar `AppShell` workspace with a simplified Account Security form (instead of redirecting to an unauthenticated card with a `"Back to sign in"` link).
3. Replace the Phase 0/1–4 roadmap scaffold on `/` with genuinely workable, real-database role dashboards for **Admin** (Total Students, Overdue Balance, Fees Remaining Last 5, Awaiting Fees), **Staff** (Assessments Remaining, Pending Grading, Unpublished Marksheets, Published Students), and **Student** (Due Fees, Total Courses/Modules, Upcoming Assessments, Marksheet Status), removing redundant top-right navigation links from the dashboard header since navigation is handled by the persistent left sidebar.

## Architecture Decisions

- **Centered Auth Layout (`AuthShell`):** Simplify `src/components/auth/auth-shell.tsx` to a centered single-column container (`flex min-h-screen items-center justify-center`), removing the two-column dark marketing aside, and strip the email hint copy from `LoginForm`. Add `showBackToLogin?: boolean` to `PasswordActionForm` (default `true` for `/setup` and `/reset-password`; `false` for signed-in `/change-password`).
- **Signed-In `(app)/change-password` Without Redirect Loops:** Move `src/app/(auth)/change-password/page.tsx` to `src/app/(app)/change-password/page.tsx`. Update `src/app/(app)/layout.tsx` to authenticate with `requirePageUser({ allowMustChangePassword: true })` so both normal sessions and forced temporary-password rotations render inside `AppShell`, while every other `(app)` page keeps calling strict `requirePageUser()` to enforce password rotation before workspace access. Inside `AppShell`, when `user.mustChangePassword === true`, lock navigation cleanly to `Account Security` + `Sign out`.
- **Dedicated `dashboard` Aggregation Module (`src/features/dashboard/service.ts`):** Aggregate role-specific dashboard queries cleanly in a dedicated read-only feature service (`getAdminDashboardData()`, `getStaffDashboardData()`, `getStudentDashboardData(userId)`) consuming upstream Prisma models/services (`student-enrolment`, `fees-payments`, `assessment-submission`, `marksheet-results`) so existing phase modules stay cleanly decoupled.
- **Role-Strict Data Scoping on `/`:**
  - `ADMIN` sees cohort totals, overdue alerts, last 5 students with remaining fees, and awaiting fee assignment records.
  - `STAFF` sees remaining open assessments, ungraded submissions count, and unpublished/withheld student marksheet queues (zero student debt data).
  - `STUDENT` sees only their own due fee balance (`Due Fees`), active module count (`Total Courses`), upcoming assessments with upload status, and published-only marksheet summary (zero peer financial or unpublished grade data).

## Dependency Graph

```text
Task 1: Simplify AuthShell & LoginForm (/login centered, no email hint)
   │
   ├──▶ Task 2: Move /change-password to (app), simplify security form, guard mustChangePassword in AppShell
   │
   └──▶ Task 3: Create src/features/dashboard/service.ts (Admin/Staff/Student queries) + integration tests
           │
           ▼
        Task 4: Build Role Dashboards (admin/staff/student-dashboard.tsx) and replace / page.tsx
           │
           ▼
        Task 5: Add E2E dashboard/auth coverage, update old Phase-badge E2E selectors & run full verification
```

## Task List

- [x] Task 1: Simplify `/login` and `AuthShell` into a centered login card without email hint text
- [x] Task 2: Move `/change-password` into `(app)` layout and simplify Account Security UI (`AppShell` forced-rotation safe)
- [x] Task 3: Implement `src/features/dashboard/service.ts` for Admin, Staff, and Student metrics with PostgreSQL tests
- [x] Task 4: Build role-specific dashboard views (`admin-dashboard.tsx`, `staff-dashboard.tsx`, `student-dashboard.tsx`) and update `src/app/(app)/page.tsx`
- [x] Task 5: Update Playwright E2E assertions across phases, add `e2e/dashboard-and-auth.spec.ts`, and verify full build/test suite

## Checkpoints

### Checkpoint 1 (After Tasks 1–3)
- [x] `/login` centered form & `(app)/change-password` navigation work cleanly; forced temp-password redirect still locks non-security pages
- [x] `src/features/dashboard/service.ts` PostgreSQL integration tests pass (`pnpm test`)
- [x] `pnpm typecheck && pnpm lint` pass

### Checkpoint 2 (After Tasks 4–5)
- [x] Admin, Staff, and Student `/` dashboards render real live metrics cleanly
- [x] Full `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:e2e` pass across the entire app
