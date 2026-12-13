# Implementation Plan: Registry Workflows (Phases 1–4)

**Capability map:** [capability-map.md](../spec/capability-map.md)  
**Statement of intent:** [student-registry-system.md](../docs/intent/student-registry-system.md)  
**Phase 0 baseline:** [SPEC-core-foundation.md](../spec/SPEC-core-foundation.md) (implemented & verified on `main` at `607abe0`; archived in [phase-0 plan](./archive/phase-0-core-foundation/plan.md) and [phase-0 todo](./archive/phase-0-core-foundation/todo.md))  
**Task tracker:** [todo.md](./todo.md)

## Overview

Build the four daily Registry workflows (`student-enrolment`, `fees-payments`, `assessment-submission`, `marksheet-results`) as isolated vertical slices under `src/features/<module-id>/` on top of the implemented Phase 0 (`core-foundation`) platform. Each phase extends `prisma/schema.prisma` additively under its own `// === Phase N ===` section, introduces its own server services/actions/tests/E2E spec, wires into the left-sidebar shell (`AppShell`) and `src/proxy.ts`, and closes with an explicit phase checkpoint before the next phase begins.

## Architecture Decisions

- **Strict One-Way Feature Boundaries:**
  - `student-enrolment` imports only from `core-foundation`.
  - `fees-payments` imports only from `core-foundation` and `student-enrolment/contracts.ts`.
  - `assessment-submission` imports only from `core-foundation` and `student-enrolment/contracts.ts`.
  - `marksheet-results` imports only from `core-foundation`, `student-enrolment/contracts.ts`, and `assessment-submission/contracts.ts`.
- **Concurrency-Safe `SMS-YYYY-NNNN` ID Generation (Phase 1):** Use a dedicated `StudentSequence` counter table updated inside the same Prisma `$transaction` as `Student` creation rather than counting rows (`COUNT(*)` races under concurrent requests).
- **Integer Cents for Financial Ledger (Phase 2):** Store `amountCents` as integers in `ProgrammeFee`, `StudentFee`, and `PaymentTransaction` to prevent floating-point rounding drift; compute `outstandingCents` and `isOverdue` dynamically from real DB records (`outstandingCents > 0 && today > dueDate`).
- **Route Handler for File Uploads (Phase 3):** Student assessment uploads (`POST /api/assessments/[id]/submit`) use a Next.js Route Handler with `request.formData()` and `StorageProvider.upload(..., getAssessmentUploadPolicy())` rather than Server Actions (which default to a 1 MB body limit), while `src/app/api/files/[...key]/route.ts` composes `registerFileAccessPolicy('submissions/', ...)` so students can only download their own files and `core-foundation` never imports Phase 3.
- **Server-Side Result Withholding (Phase 4):** Student marksheet queries inspect `StudentResultRelease.isPublished` on the server and return an empty/withheld state when `false` so unpublished grades are never serialized into RSC payloads or API responses.
- **Next.js 16 `cacheComponents: true` Compliance:** All new pages wrap session/DB queries inside `<Suspense>` boundaries and enforce `requirePageRole(...)` / `requireRole(...)` in the DAL regardless of `src/proxy.ts`.

## Dependency Graph

```text
Phase 0: core-foundation (complete)
   │
   ▼
Phase 1: student-enrolment (Tasks 1–5)
   │
   ├──────────────────────────────────────┐
   ▼                                      ▼
Phase 2: fees-payments (Tasks 6–10)   Phase 3: assessment-submission (Tasks 11–15)
                                          │
                                          ▼
                                      Phase 4: marksheet-results (Tasks 16–20)
```

## Task List

### Phase 1: Student Enrolment (`student-enrolment`)
- [x] Task 1: Add Phase 1 Prisma models (`Programme`, `StudentSequence`, `Student`), migration, contracts, and programme seed
- [x] Task 2: Implement `SMS-YYYY-NNNN` ID formatter, enrolment Zod schemas, and unit tests
- [x] Task 3: Implement student enrolment service (linked `UserProvisioningContract`), Admin actions, and DB integration tests
- [x] Task 4: Build `/enrolment` Registry UI (search/filter, create/edit student dialog, onboarding output) and sidebar/proxy wiring
- [x] Task 5: Update `/` overview roadmap card for Phase 1 and add Phase 1 Playwright E2E suite

### Checkpoint: Phase 1 Complete
- [x] Student IDs auto-generate sequentially per year (`SMS-2025-0001`), statuses (`Enrolled`, `Deferred`, `Withdrawn`, `Completed`) update, and search/filter works against real PostgreSQL
- [x] `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:e2e` pass

### Phase 2: Fees & Payments (`fees-payments`)
- [ ] Task 6: Add Phase 2 Prisma models (`ProgrammeFee`, `StudentFee`, `PaymentTransaction`), migration, contracts, and seed fees
- [ ] Task 7: Implement real-time outstanding balance & overdue domain calculations, Zod schemas, and unit tests
- [ ] Task 8: Implement programme fee assignment, payment transaction ledger service, Admin actions, and DB integration tests
- [ ] Task 9: Build `/fees` Workspace UI (programme fee schedule, student ledger, record payment modal) and `/` overdue student banner
- [ ] Task 10: Wire `/fees` into left sidebar + `src/proxy.ts` and add Phase 2 Playwright E2E suite

### Checkpoint: Phase 2 Complete
- [ ] Programme fees & due dates assign cleanly, payments update outstanding balance in real time, and overdue balances flag on `/`
- [ ] `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:e2e` pass

### Phase 3: Assessment Submission (`assessment-submission`)
- [ ] Task 11: Add Phase 3 Prisma models (`Assessment`, `AssessmentSubmission`), migration, contracts, and seed assessment
- [ ] Task 12: Implement deadline/resubmission/late-flag domain rules, schemas, submission file access policy, and unit tests
- [ ] Task 13: Implement assessment/submission service, upload Route Handler (`/api/assessments/[id]/submit`), file policy hook, and DB integration tests
- [ ] Task 14: Build `/assessments` UI (Staff create/submissions table + Student upload/resubmit view with late flags)
- [ ] Task 15: Wire `/assessments` into left sidebar + `src/proxy.ts` + `/` overview and add Phase 3 Playwright E2E suite

### Checkpoint: Phase 3 Complete
- [ ] Staff creates assessments; Students upload PDF/DOCX via `StorageProvider`, resubmit before deadline, and late first-time submissions are flagged
- [ ] `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:e2e` pass

### Phase 4: Marksheet & Results (`marksheet-results`)
- [ ] Task 16: Add Phase 4 Prisma models (`AssessmentGrade`, `StudentResultRelease`), migration, and contracts
- [ ] Task 17: Implement numeric grade classification (`Pass ≥ 40`, `Merit ≥ 60`, `Distinction ≥ 70`), schemas, and unit tests
- [ ] Task 18: Implement grading, bulk publish-all, per-student publish/withhold, student marksheet query, and DB integration tests
- [ ] Task 19: Build `/marksheets` UI (Staff grading matrix + publish controls + Student published-only marksheet view)
- [ ] Task 20: Wire `/marksheets` into left sidebar + `src/proxy.ts` + `/` overview and add Phase 4 Playwright E2E suite

### Checkpoint: Phase 4 Complete
- [ ] Staff grades `0–100` with automatic classification and bulk/per-student publish/withhold; Students see results only when published
- [ ] Full `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:e2e` pass across all phases

## Parallelization Opportunities

- After **Phase 1 Checkpoint**, **Phase 2 (`fees-payments`)** and **Phase 3 (`assessment-submission`)** have zero dependency on each other and could be built in parallel (though executing sequentially keeps Prisma migrations linear and clean).
- Within each phase, pure domain logic + unit tests (`Tasks 2, 7, 12, 17`) can be developed alongside schema/contracts once models are migrated.

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Concurrent student creation generating duplicate `SMS-YYYY-NNNN` IDs | High | Use atomic `StudentSequence` upsert/increment inside Prisma `$transaction` + unique DB index on `studentId`. |
| Prisma floating-point precision drift in fee/payment sums | Medium | Store all monetary values in integer cents (`amountCents`) and format cleanly at UI boundaries. |
| Large PDF/DOCX upload hitting Next.js 1 MB Server Action default limit | High | Handle multipart upload via Route Handler `POST /api/assessments/[id]/submit` using `request.formData()` + `StorageProvider`. |
| Student downloading another student's submission via `/api/files/[...key]` | High | Compose `registerFileAccessPolicy('submissions/', authorizeSubmissionFileAccess)` in `/api/files/[...key]/route.ts` enforcing student ownership while keeping `core-foundation` decoupled. |
| Unpublished grades leaking to Student RSC props before release | High | Gate marksheet query server-side on `StudentResultRelease.isPublished` and omit scores completely when `false`. |
| Linear Prisma migration conflicts if Phase 2 & Phase 3 run concurrently | Medium | Execute phases sequentially (`Phase 1 → Phase 2 → Phase 3 → Phase 4`) or serialize migrations. |

## Open Questions

1. **Staff/Admin visibility across phases:** Confirm whether `ADMIN` should remain focused on `Users & Access`, `Student Enrolment`, and `Fees & Payments` (matching daily Registry Admin ownership), while `STAFF` owns `Assessments` & `Marksheets` — or if `ADMIN` should also have read-only access to `/assessments` and `/marksheets`.
2. **Academic year rollover on `SMS-YYYY-NNNN`:** Plan derives `YYYY` from the student's `academicYear` field (e.g., `2025` → `SMS-2025-0001`). Confirm if that matches your expectation over current calendar year.
3. **Resubmission edge case after deadline:** Plan accepts first-time late submissions (`isLate = true`) and allows resubmissions before the deadline, while blocking replacing an already-submitted file *after* the deadline passes. Confirm if post-deadline resubmissions should also be blocked or allowed with a late flag.
