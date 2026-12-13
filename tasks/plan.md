# Implementation Plan: Marksheet & Results (`marksheet-results` — Phase 4)

**Capability map:** [capability-map.md](../spec/capability-map.md)  
**Statement of intent:** [student-registry-system.md](../docs/intent/student-registry-system.md)  
**Completed archives:** [Phase 0](./archive/phase-0-core-foundation/plan.md) (`core-foundation`), [Phase 1](./archive/phase-1-student-enrolment/plan.md) (`student-enrolment`), [Phase 2](./archive/phase-2-fees-payments/plan.md) (`fees-payments`), [Phase 3](./archive/phase-3-assessment-submission/plan.md) (`assessment-submission`)  
**Task tracker:** [todo.md](./todo.md)

## Overview

Implement the final capability workflow, **Phase 4: Marksheet & Results (`marksheet-results`)**, on a dedicated feature branch (`feat/phase-4-marksheet-results`) atop `main`. Academic Staff can enter numeric grades (`0–100`) per student per assessment with automatic classification (`Distinction ≥ 70`, `Merit ≥ 60`, `Pass ≥ 40`, `Fail < 40`), publish all results at once, or explicitly publish/withhold marksheets per student. Students can view their own marksheet on `/marksheets` strictly after their results have been published, with zero server-side leakage when withheld or unpublished.

## Architecture Decisions

- **One-Way Feature Dependencies:** `src/features/marksheet-results/` consumes only `core-foundation` (`dal.ts`, `AuditLog`), `student-enrolment` (`contracts.ts` / `getStudentByUserId`), and `assessment-submission` (`contracts.ts` / `listAssessments` & `listSubmissionsForAssessment`). Upstream modules never import `marksheet-results`.
- **Precision-Safe Numeric Scores (`0–100`):** Validate `0 <= score <= 100` rounded to at most 2 decimal places (`Math.round(n * 100) / 100`) in Zod (`UpsertGradeSchema`), store in `AssessmentGrade.score` (`Float`), and derive `ResultClassification` (`DISTINCTION ≥ 70`, `MERIT ≥ 60`, `PASS ≥ 40`, `FAIL < 40`) deterministically on write inside `domain.ts`.
- **Server-Side Result Withholding (Zero Grade Leakage):** `getStudentMarksheet(studentUserId)` inspects `StudentResultRelease.isPublished` BEFORE querying or serializing `AssessmentGrade` rows. When `release?.isPublished !== true`, it returns `{ published: false, publishedAt: null, averageScore: null, overallClassification: null, entries: [] }` so unpublished scores never appear in React Server Component payloads, DOM, or API responses.
- **Submission-Optional Grading with Context:** `AssessmentGrade` joins `(assessmentId, studentId)` directly rather than requiring an uploaded file FK, allowing Staff to enter `0` or practical scores even when a student did not upload, while the Staff workbench displays submission timeliness (`On Time`, `Late`, `No Submission`) next to each row.
- **Bulk Publish-All + Per-Student Publish/Withhold:** `publishAllStudentResults(actorId)` publishes releases for all active/enrolled students inside a single `$transaction` + `AuditLog`, while `setStudentPublishStatus(actorId, { studentRecordId, isPublished })` lets Staff publish or withhold any individual student at any time.

## Dependency Graph

```text
Task 1: Prisma schema (ResultClassification, AssessmentGrade, StudentResultRelease), migration & contracts
   │
   ▼
Task 2: Classification rules (Pass >= 40, Merit >= 60, Distinction >= 70), Zod schemas & unit tests
   │
   ▼
Task 3: Grading, publish-all, per-student withhold & gated student query service, actions & DB integration tests
   │
   ▼
[Checkpoint 1: Backend Grading, Withholding & RBAC Verified]
   │
   ├──▶ Task 4: /marksheets UI components (Staff grading + publish workbench & Student gated marksheet view)
   │
   └──▶ Task 5: /marksheets route, AppShell left sidebar, src/proxy.ts & / all-4-phases active overview
           │
           ▼
        Task 6: Playwright E2E suite (marksheet-results.spec.ts) & complete full-system verification
```

## Task List

### Slice A: Schema, Classification & Marksheet Service
- [x] Task 1: Add Phase 4 Prisma models (`ResultClassification`, `AssessmentGrade`, `StudentResultRelease`), migration, and `src/features/marksheet-results/contracts.ts`
- [x] Task 2: Implement classification threshold logic (`FAIL`, `PASS`, `MERIT`, `DISTINCTION`), overall average helpers, Zod schemas, and unit tests
- [x] Task 3: Implement marksheet grading/publishing/withholding service, `STAFF`-only actions, audit logs, RBAC tests, and PostgreSQL integration tests

### Checkpoint 1: Backend Grading & Withholding Verified (After Tasks 1–3)
- [x] Prisma migration applies cleanly (`pnpm db:migrate`)
- [x] Phase 4 unit, RBAC, and PostgreSQL integration tests pass (`pnpm test`)
- [x] `pnpm typecheck && pnpm lint` pass cleanly

### Slice B: Marksheet UI, Navigation & Complete System Verification
- [x] Task 4: Build `/marksheets` UI components (`types.ts`, `staff-marksheet-view.tsx`, `student-marksheet-view.tsx`) with grade matrix, classification badges, `Publish All Results`, and per-student `Publish`/`Withhold` controls
- [x] Task 5: Implement `/marksheets` route (`STAFF`/`STUDENT`, `403` for `ADMIN`), wire `AppShell` sidebar (completing `UPCOMING_MODULES`), `src/proxy.ts`, and `/` overview roadmap
- [ ] Task 6: Add `e2e/marksheet-results.spec.ts` covering role isolation, numeric grading & classification, withheld student view, bulk publish-all, per-student withhold reverting student visibility, and full end-to-end verification

### Checkpoint 2: Phase 4 & Full System Complete (After Tasks 4–6)
- [ ] Full `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:e2e` pass across Phase 0 and Phases 1–4
- [ ] Ready for final PR review and completion

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Unpublished grades leaking via Next.js RSC serialization or cached prefetch | High | Gate `getStudentMarksheet()` server-side on `StudentResultRelease.isPublished === true`; return empty entries when false and call `revalidatePath('/marksheets')` on all publish/withhold mutations. |
| Classification string mismatch between Prisma enum and UI/domain | Medium | Re-export `ResultClassification` union in `contracts.ts` and handle classification exclusively via `classifyScore(score)` on write + server render. |
| Rounding anomalies at boundary scores (e.g. `69.995` or negative `-0`) | Medium | Normalize numeric inputs via `Math.round(score * 100) / 100` in Zod before calling `classifyScore`, enforcing `0 <= score <= 100`. |
| Publish-All leaving newly enrolled students without `StudentResultRelease` rows | Low | Upsert `StudentResultRelease` for every student in `prisma.student.findMany()` inside `publishAllStudentResults`. |

## Open Questions / Confirmed Defaults

- **`ADMIN` access to `/marksheets`:** Matches `/assessments` (`STAFF / STUDENT` only; `ADMIN` sees `403 — Access Denied`) per [capability-map.md](../spec/capability-map.md).
- **Seed behavior:** Keep starter seeded data clean with unpublished grades initially unless graded by Staff (or in E2E) so `student@registry.local` starts in the natural withheld/unpublished state until Staff publishes results.
