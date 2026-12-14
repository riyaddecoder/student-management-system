# Tasks: Change Phase 1 — Dashboard, Login & Account Security Refinement

**Phase ID:** `change-phase-1`  
**Plan:** [plan.md](./plan.md)  
**Completed Archives:** [Phase 0](./archive/phase-0-core-foundation/todo.md) | [Phase 1](./archive/phase-1-student-enrolment/todo.md) | [Phase 2](./archive/phase-2-fees-payments/todo.md) | [Phase 3](./archive/phase-3-assessment-submission/todo.md) | [Phase 4](./archive/phase-4-marksheet-results/todo.md)  
**Standing Quality Gate:** Every task must satisfy both its task-level acceptance criteria and the project [Definition of Done](../.agents/skills/planning-and-task-breakdown/references/shared/definition-of-done.md).

---

## Task 1: Simplify `/login` and `AuthShell` into a centered login card

**Description:** Refactor `src/components/auth/auth-shell.tsx` from the two-column left promo layout into a clean centered single-column layout, remove `"Use your assigned Registry email (e.g. name@registry.local)."` and simplify helper copy in `src/components/auth/login-form.tsx` and `src/app/(auth)/login/page.tsx`, and add a `showBackToLogin` flag to `src/components/auth/password-action-form.tsx` (default `true` for unauthenticated auth pages).

**Acceptance criteria:**
- [x] `/login` renders a clean, centered sign-in card with email/password inputs, show/hide toggle, and `Forgot password?` link — without the two-column left marketing panel or `"Use your assigned Registry email (e.g. name@registry.local)."` copy.
- [x] Existing auth labels (`Email address`, `Password`, `Sign in`) and `:user-invalid` accessibility behavior remain intact.

**Verification:**
- [x] Typecheck & lint pass: `pnpm typecheck && pnpm lint`

**Dependencies:** None

**Files likely touched:**
- `src/components/auth/auth-shell.tsx`
- `src/components/auth/login-form.tsx`
- `src/app/(auth)/login/page.tsx`
- `src/components/auth/password-action-form.tsx`

**Estimated scope:** Small (4 files)

---

## Task 2: Move `/change-password` into `(app)` layout and simplify Account Security

**Description:** Move `src/app/(auth)/change-password/page.tsx` to `src/app/(app)/change-password/page.tsx`, update `src/app/(app)/layout.tsx` to use `requirePageUser({ allowMustChangePassword: true })` (keeping strict `requirePageUser()` on every other `(app)` page to guard forced temp-password changes), update `src/components/layout/app-shell.tsx` to show `Account Security` safely when `mustChangePassword` is active, and render a concise Account Security form with `showBackToLogin={false}` and single-line password requirement hint.

**Acceptance criteria:**
- [x] Visiting `/change-password` while logged in displays the left-sidebar `AppShell` workspace rather than leaving the logged-in layout, with no `"Back to sign in"` link.
- [x] Users logging in with a temporary password (`mustChangePassword: true`) land cleanly on `/change-password` inside `(app)` without redirect loops, remain blocked from other workspace pages until updated, and redirect to `/` after updating.
- [x] `pnpm build` compiles both `(auth)` and `(app)` routes cleanly with `cacheComponents: true`.

**Verification:**
- [x] Build & check pass: `pnpm typecheck && pnpm lint && pnpm build`

**Dependencies:** Task 1

**Files likely touched:**
- `src/app/(auth)/change-password/page.tsx` (deleted)
- `src/app/(app)/change-password/page.tsx` (created)
- `src/app/(app)/layout.tsx`
- `src/components/layout/app-shell.tsx`

**Estimated scope:** Small (4 files)

---

## Task 3: Implement `src/features/dashboard/service.ts` role queries and DB tests

**Description:** Build `src/features/dashboard/service.ts` returning live PostgreSQL metrics per role without adding reverse dependencies between Phases 1–4:
- **Admin:** `totalStudents`, `enrolledCount`, `activeProgrammesCount`, `overdueBalanceCents`, `overdueCount`, `overdueStudents`, `totalOutstandingCents`, `remainingCount`, `feesRemainingLast5` (last 5 students with `outstandingCents > 0`), `awaitingFeesCount`, `awaitingFeesStudents` (latest 5 unassigned students).
- **Staff:** `assessmentsRemainingCount` (`isOpen && deadline >= now`), `totalOpenAssessmentsCount`, `pendingGradingCount` (submissions lacking a grade), `unpublishedMarksheetsCount`, `publishedMarksheetsCount`, `totalStudentsCount`, `upcomingAssessments` (top 5 open upcoming with submission/graded counts), `unpublishedStudents` (top 5 unpublished students).
- **Student:** `student`, `dueFees` (own `StudentFeeSummary | null`), `totalCoursesCount` (distinct assessment `moduleCode` count), `upcomingAssessmentsCount`, `pendingUploadsCount`, `upcomingAssessments` (up to 5 upcoming/open with own submission state), `marksheetStatus` (published flag + average/standing strictly when `published === true`).
Write `tests/integration/dashboard/dashboard.test.ts` testing all three role queries against PostgreSQL.

**Acceptance criteria:**
- [x] `getAdminDashboardData`, `getStaffDashboardData`, and `getStudentDashboardData` return exact PostgreSQL numbers for counts, overdue balances, last 5 fees remaining, pending grading, unpublished marksheets, student due fees, total courses, and upcoming assessments.
- [x] `getStudentDashboardData` enforces server-side result withholding when `isPublished === false` and returns only the authenticated student's own fee obligation.
- [x] Integration tests pass cleanly against PostgreSQL.

**Verification:**
- [x] Tests & checks pass: `pnpm test tests/integration/dashboard/dashboard.test.ts && pnpm typecheck && pnpm lint`

**Dependencies:** None

**Files likely touched:**
- `src/features/dashboard/service.ts`
- `tests/integration/dashboard/dashboard.test.ts`

**Estimated scope:** Small (2 files)

---

## Checkpoint 1: Auth UX & Dashboard Service Verified (After Tasks 1–3)
- [x] `/login` simplified & centered; `/change-password` integrated into `(app)` shell
- [x] `src/features/dashboard/service.ts` PostgreSQL integration tests pass (`pnpm test`)
- [x] `pnpm typecheck && pnpm lint && pnpm build` pass

---

## Task 4: Build role-specific Dashboard UI components and update `/`

**Description:** Implement `src/components/dashboard/admin-dashboard.tsx`, `src/components/dashboard/staff-dashboard.tsx`, and `src/components/dashboard/student-dashboard.tsx`, and refactor `src/app/(app)/page.tsx` to render the role-appropriate workable dashboard inside `<Suspense>` (replacing the Phase 0 dev diagnostic strip, Phase 1–4 roadmap cards, and redundant header quick-nav links already in the left sidebar).

**Acceptance criteria:**
- [x] Dashboard header omits redundant role badge and top-right navigation buttons (`Student Enrolment`, `Fees & Payments`, `Users & Access`, `Assessments`, `Marksheets`) across Admin, Staff, and Student views.
- [x] **Admin `/`:** Displays `Total Students`, `Overdue Balance`, `Fees Remaining`, and `Awaiting Fees` KPI cards plus Overdue Balances, Fees Remaining (Last 5), and Awaiting Fee Assignment `<TableContainer>` tables with direct action links.
- [x] **Staff `/`:** Displays `Assessments Remaining`, `Pending Grading`, `Unpublished Marksheets`, and `Published Students` KPI cards plus Upcoming Assessments and Students Pending Release tables.
- [x] **Student `/`:** Displays `Due Fees`, `Total Courses`, `Upcoming Assessments`, and `Marksheet Status` KPI cards plus Upcoming Assessments list and personal Tuition Fee summary card (no peer financial alerts).

**Verification:**
- [x] Build & lint pass: `pnpm typecheck && pnpm lint && pnpm build`

**Dependencies:** Task 3

**Files likely touched:**
- `src/components/dashboard/admin-dashboard.tsx`
- `src/components/dashboard/staff-dashboard.tsx`
- `src/components/dashboard/student-dashboard.tsx`
- `src/app/(app)/page.tsx`

**Estimated scope:** Medium (4 files)

---

## Task 5: Update existing E2E dashboard assertions, add auth/dashboard E2E spec, and verify end-to-end

**Description:** Create `e2e/dashboard-and-auth.spec.ts` verifying centered `/login` (absent `"Use your assigned Registry email"` copy), `/change-password` rendering inside logged-in sidebar layout without `"Back to sign in"`, Admin workable dashboard cards/tables (`Total Students`, `Overdue Balance`, `Fees Remaining`, `Awaiting Fees`), Staff dashboard cards (`Assessments Remaining`, `Pending Grading`, `Unpublished Marksheets`), and Student dashboard cards (`Due Fees`, `Total Courses`, `Upcoming Assessments`). Update the 4 Phase-badge checks in `e2e/student-enrolment.spec.ts`, `e2e/fees-payments.spec.ts`, `e2e/assessment-submission.spec.ts`, and `e2e/marksheet-results.spec.ts` to verify workable dashboard headings cleanly, then run the full check suite.

**Acceptance criteria:**
- [x] `e2e/dashboard-and-auth.spec.ts` passes and all existing E2E specs (`core-foundation`, `student-enrolment`, `fees-payments`, `assessment-submission`, `marksheet-results`) pass without regressions.
- [x] Full verification suite (`pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:e2e`) passes cleanly.

**Verification:**
- [x] Full suite passes: `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:e2e`

**Dependencies:** Task 2, Task 4

**Files likely touched:**
- `e2e/dashboard-and-auth.spec.ts`
- `e2e/student-enrolment.spec.ts`
- `e2e/fees-payments.spec.ts`
- `e2e/assessment-submission.spec.ts`
- `e2e/marksheet-results.spec.ts`

**Estimated scope:** Medium (5 files)

---

## Checkpoint 2: Refinement Complete (After Tasks 4–5)
- [x] Simplified `/login`, logged-in `/change-password`, and all 3 workable role dashboards verified end-to-end
- [x] Full `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:e2e` pass with zero errors
- [x] Ready for branch PR review
