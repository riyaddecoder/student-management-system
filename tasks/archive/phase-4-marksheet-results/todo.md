# Archived Tasks: Phase 4 — Marksheet & Results (`marksheet-results`)

**Plan:** [plan.md](./plan.md)  
**Merged PR:** [PR #4](https://github.com/riyaddecoder/student-management-system/pull/4) (`6c235e2`)

---

## Task 1: Add Phase 4 Prisma models, migration, and contracts
- [x] `AssessmentGrade` and `StudentResultRelease` enforce `@@unique([assessmentId, studentId])` and unique `StudentResultRelease.studentId`.
- [x] `src/features/marksheet-results/contracts.ts` exports read-only marksheet interfaces.
- [x] `pnpm db:migrate && pnpm typecheck` pass.

## Task 2: Implement classification rules, Zod schemas, and unit tests
- [x] `classifyScore` classifies `Fail < 40`, `Pass >= 40`, `Merit >= 60`, `Distinction >= 70`.
- [x] `UpsertGradeSchema` validates `0–100` numeric grades and rejects blank/out-of-range inputs.
- [x] `pnpm test tests/unit/marksheet-results/marksheet.test.ts` passes.

## Task 3: Implement marksheet grading, publish/withhold service, actions, and DB integration tests
- [x] `getStudentMarksheet` returns empty entries with zero grade leakage when `isPublished === false`.
- [x] Atomic `publishAllStudentResults` and per-student `setStudentPublishStatus` persist cleanly with `AuditLog`.
- [x] Integration & RBAC tests pass (`pnpm test tests/integration/marksheet-results/marksheet.test.ts tests/unit/marksheet-results/`).

## Task 4: Build `/marksheets` Staff workbench and Student gated marksheet UI components
- [x] Staff workbench supports numeric grade entry, submission timeliness context, live classification badges, `Publish All Results`, and per-student `Publish` / `Withhold`.
- [x] Student marksheet shows withheld notice until published and full marksheet table + overall standing after release.

## Task 5: Create `/marksheets` route and wire `/` overview, sidebar, and proxy guard
- [x] `/marksheets` enforces `STAFF`/`STUDENT` access (`403` for `ADMIN`), wired into `AppShell` and `src/proxy.ts`.
- [x] `pnpm typecheck && pnpm lint && pnpm build` pass.

## Task 6: Add Phase 4 Playwright E2E suite and complete full system verification
- [x] `e2e/marksheet-results.spec.ts` passes end-to-end against PostgreSQL.
- [x] Full verification passed (`18` Vitest suites / `64` tests, `11/11` Playwright E2E tests).
