# Tasks: Phase 4 — Marksheet & Results (`marksheet-results`)

**Plan:** [plan.md](./plan.md)  
**Capability Map:** [capability-map.md](../spec/capability-map.md)  
**Completed Archives:** [Phase 0](./archive/phase-0-core-foundation/todo.md) | [Phase 1](./archive/phase-1-student-enrolment/todo.md) | [Phase 2](./archive/phase-2-fees-payments/todo.md) | [Phase 3](./archive/phase-3-assessment-submission/todo.md)  
**Standing Quality Gate:** Every task must satisfy both its task-level acceptance criteria and the project [Definition of Done](../.agents/skills/planning-and-task-breakdown/references/shared/definition-of-done.md).

---

## Task 1: Add Phase 4 Prisma models, migration, and contracts

**Description:** Extend `prisma/schema.prisma` under a `// === Phase 4: Marksheet & Results ===` section with `ResultClassification` (`FAIL`, `PASS`, `MERIT`, `DISTINCTION`), `AssessmentGrade` (`assessmentId`, `studentId`, `score`, `classification`, `gradedById`), and `StudentResultRelease` (`studentId` unique, `isPublished`, `publishedAt`, `updatedById`), generate and commit the Prisma migration, and create `src/features/marksheet-results/contracts.ts`.

**Acceptance criteria:**
- [x] `AssessmentGrade` and `StudentResultRelease` enforce `@@unique([assessmentId, studentId])` and unique `StudentResultRelease.studentId` with clean cascade/restrict relations.
- [x] `src/features/marksheet-results/contracts.ts` exports read-only marksheet types (`ResultClassification`, `MarksheetEntrySummary`, `StudentMarksheetResult`).
- [x] `pnpm db:migrate && pnpm typecheck` succeed cleanly without affecting existing Phase 0–3 data.

**Verification:**
- [x] Migration & typecheck pass: `pnpm db:migrate && pnpm typecheck`

**Dependencies:** Phase 1 (`student-enrolment`), Phase 3 (`assessment-submission`)

**Files likely touched:**
- `prisma/schema.prisma`
- `prisma/migrations/`
- `src/features/marksheet-results/contracts.ts`

**Estimated scope:** Small (3 files)

---

## Task 2: Implement classification rules, Zod schemas, and unit tests

**Description:** Using test-driven development, implement pure grade classification logic (`Distinction ≥ 70`, `Merit ≥ 60`, `Pass ≥ 40`, `Fail < 40`) and average calculation in `src/features/marksheet-results/domain.ts`, Zod schemas in `src/features/marksheet-results/schemas.ts` validating `0–100` numeric grades and publish toggles, and unit tests covering every classification threshold and invalid input.

**Acceptance criteria:**
- [x] `classifyScore` returns exact classifications at every boundary (`0` → `FAIL`, `39.9` → `FAIL`, `40` → `PASS`, `59.9` → `PASS`, `60` → `MERIT`, `69.9` → `MERIT`, `70` → `DISTINCTION`, `100` → `DISTINCTION`).
- [x] `UpsertGradeSchema` accepts `0–100` numeric values rounded to 2 decimals and rejects `< 0`, `> 100`, `NaN`, or non-numeric strings.
- [x] Unit tests cover threshold boundaries, overall marksheet average calculation, and Zod rejections.

**Verification:**
- [x] Tests pass: `pnpm test tests/unit/marksheet-results/marksheet.test.ts`
- [x] Typecheck passes: `pnpm typecheck`

**Dependencies:** Task 1

**Files likely touched:**
- `src/features/marksheet-results/domain.ts`
- `src/features/marksheet-results/schemas.ts`
- `tests/unit/marksheet-results/marksheet.test.ts`

**Estimated scope:** Small (3 files)

---

## Task 3: Implement marksheet grading, publish/withhold service, actions, and DB integration tests

**Description:** Build `src/features/marksheet-results/service.ts` and `actions.ts` (`STAFF` enters/updates numeric `0–100` grades per student per assessment, toggles `Publish` / `Withhold` per student via `setStudentPublishStatus`, and triggers bulk `publishAllStudentResults`; `STUDENT` calls `getStudentMarksheet`, returning empty withheld entries when `isPublished === false`), write audit logs for all mutations, and verify RBAC + PostgreSQL persistence in unit & integration tests.

**Acceptance criteria:**
- [x] `getStudentMarksheet` returns `{ published: false, entries: [], averageScore: null }` with zero grade leakage when results are unpublished or withheld.
- [x] `publishAllStudentResults` sets `isPublished: true` across all students transactionally while `setStudentPublishStatus` withholds/re-publishes any individual student.
- [x] Integration and RBAC tests verify grade upsert + auto-classification, bulk publish-all, per-student withhold hiding marksheets, and `FORBIDDEN` for non-Staff callers.

**Verification:**
- [x] Tests pass: `pnpm test tests/integration/marksheet-results/marksheet.test.ts tests/unit/marksheet-results/`
- [x] Typecheck & lint pass: `pnpm typecheck && pnpm lint`

**Dependencies:** Task 2

**Files likely touched:**
- `src/features/marksheet-results/service.ts`
- `src/features/marksheet-results/actions.ts`
- `tests/integration/marksheet-results/marksheet.test.ts`
- `tests/unit/marksheet-results/actions-rbac.test.ts`

**Estimated scope:** Medium (4 files)

---

## Checkpoint 1: Backend Grading & Withholding Verified (After Tasks 1–3)
- [x] Prisma migration applies cleanly (`pnpm db:migrate`)
- [x] Phase 4 unit, RBAC, and PostgreSQL integration tests pass (`pnpm test`)
- [x] `pnpm typecheck && pnpm lint` pass with zero errors

---

## Task 4: Build `/marksheets` Staff workbench and Student gated marksheet UI components

**Description:** Create `src/components/marksheets/` (`types.ts`, `staff-marksheet-view.tsx`, `student-marksheet-view.tsx`). Staff view lets Staff switch between assessments to enter numeric `0–100` grades (showing student submission timeliness + automatic classification badge) and manage publication in a Student Results Release table featuring a bulk `Publish All Results` button and per-student `Publish` / `Withhold` toggles. Student view renders a clear pending/withheld notice when unpublished, or full marksheet + overall average classification card when published.

**Acceptance criteria:**
- [x] Staff can enter numeric grades (`0–100`), save per row, see `Distinction` / `Merit` / `Pass` / `Fail` badges, bulk publish all, and publish/withhold individual students.
- [x] Students see a clear withheld message before publication and see their full marksheet table + overall summary after publication.
- [x] Tables use `<TableContainer>` semantics and inputs follow interaction-deferred validation rules.

**Verification:**
- [x] Typecheck & lint pass: `pnpm typecheck && pnpm lint`

**Dependencies:** Task 3

**Files likely touched:**
- `src/components/marksheets/types.ts`
- `src/components/marksheets/staff-marksheet-view.tsx`
- `src/components/marksheets/student-marksheet-view.tsx`

**Estimated scope:** Small (3 files)

---

## Task 5: Create `/marksheets` route and wire `/` overview, sidebar, and proxy guard

**Description:** Implement `src/app/(app)/marksheets/page.tsx` wrapped in `<Suspense>` + `requirePageUser()` (`STAFF` workbench for `STAFF`, gated marksheet for `STUDENT`, `403 — Access Denied` for `ADMIN`), register `/marksheets` in `src/components/layout/app-shell.tsx` (`['STAFF', 'STUDENT']` nav link, header label, empty completed `UPCOMING_MODULES`), add `'/marksheets'` to `src/proxy.ts`, and mark Phase 4 active on `src/app/(app)/page.tsx`.

**Acceptance criteria:**
- [x] `STAFF` and `STUDENT` see `Marksheets` in the left sidebar and land on their role-appropriate view; `ADMIN` does not see the sidebar link and receives `403 — Access Denied`.
- [x] All 4 Registry workflow phases show `Active` on `/`, and production build passes with `cacheComponents: true`.

**Verification:**
- [x] Build & lint pass: `pnpm typecheck && pnpm lint && pnpm build`

**Dependencies:** Task 4

**Files likely touched:**
- `src/app/(app)/marksheets/page.tsx`
- `src/components/layout/app-shell.tsx`
- `src/proxy.ts`
- `src/app/(app)/page.tsx`

**Estimated scope:** Medium (4 files)

---

## Task 6: Add Phase 4 Playwright E2E suite and complete full system verification

**Description:** Create `e2e/marksheet-results.spec.ts` verifying `ADMIN` `403` isolation, Staff grading assessments (`0–100`) with automatic classifications (`Distinction`, `Merit`, `Pass`, `Fail`), Student seeing unpublished withheld message BEFORE release, Staff bulk-publishing via `Publish All Results`, Student viewing marksheet with grades & classifications after reload, and Staff withholding a student individually so grades immediately disappear from that Student's view.

**Acceptance criteria:**
- [ ] `e2e/marksheet-results.spec.ts` passes cleanly end-to-end against PostgreSQL.
- [ ] Full system suite (`pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:e2e`) passes with zero regressions across Phase 0 and Phases 1–4.

**Verification:**
- [ ] Full check passes: `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:e2e`

**Dependencies:** Task 5

**Files likely touched:**
- `e2e/marksheet-results.spec.ts`

**Estimated scope:** Small (1 file)

---

## Checkpoint 2: Phase 4 & Complete System Finished (After Tasks 4–6)
- [ ] Staff grades `0–100` with automatic `Pass`/`Merit`/`Distinction`/`Fail` classification, bulk publish-all, and per-student publish/withhold controls
- [ ] Students view marksheets only when published
- [ ] Full `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:e2e` pass across all phases
- [ ] Ready for final PR review and merge
