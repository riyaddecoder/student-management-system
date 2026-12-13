# Implementation Plan: Assessment Submission (`assessment-submission` — Phase 3)

**Capability map:** [capability-map.md](../spec/capability-map.md)  
**Statement of intent:** [student-registry-system.md](../docs/intent/student-registry-system.md)  
**Completed archives:** [Phase 0](./archive/phase-0-core-foundation/plan.md) (`core-foundation`), [Phase 1](./archive/phase-1-student-enrolment/plan.md) (`student-enrolment`), [Phase 2](./archive/phase-2-fees-payments/plan.md) (`fees-payments`)  
**Task tracker:** [todo.md](./todo.md)

## Overview

Implement **Phase 3: Assessment Submission (`assessment-submission`)** on a dedicated feature branch (`feat/phase-3-assessment-submission`) atop `main`. Staff can create and manage assessments (title, module code/name, submission deadline, open/closed toggle), while Students can upload PDF or DOCX submissions through the `.env`-switchable `StorageProvider` (`local` or `s3`/R2) from Phase 0. Enforces one submission per student per assessment, allows pre-deadline resubmissions (cleaning up superseded files), accepts first-time late submissions with prominent visual flagging, blocks post-deadline resubmissions, and enforces student ownership on authenticated file downloads.

## Architecture Decisions

- **One-Way Feature Dependencies:** `src/features/assessment-submission/` imports only from `src/features/core-foundation/` (`dal.ts`, `StorageProvider`, `getAssessmentUploadPolicy`, `registerFileAccessPolicy`) and `src/features/student-enrolment/contracts.ts` (`getStudentByUserId`), and exports read-only assessment/submission lookup interfaces via `src/features/assessment-submission/contracts.ts` for Phase 4 (`marksheet-results`).
- **Route Handler for Multipart Upload (`POST /api/assessments/[id]/submit`):** Uses a Next.js Route Handler with `request.formData()` instead of Server Actions (which cap at 1 MB by default) so uploads honor `MAX_FILE_SIZE_MB` (default `10 MB`) and magic-byte PDF/DOCX validation via `StorageProvider.upload(..., getAssessmentUploadPolicy())`.
- **Single-Submission & Deadline State Machine:**
  - Closed assessment (`isOpen === false`) → always rejected (`CONFLICT`).
  - No prior submission + `now <= deadline` → accepted (`isLate = false`).
  - No prior submission + `now > deadline` → accepted and flagged (`isLate = true`).
  - Existing submission + `now <= deadline` → resubmission allowed, upserts the single `(assessmentId, studentId)` record (`isLate = false`), and removes the replaced `storageKey` (best-effort cleanup).
  - Existing submission + `now > deadline` → rejected (`CONFLICT`, `"Resubmission is closed after the submission deadline."`).
- **Decoupled File Ownership Enforcement:** `src/features/assessment-submission/file-policy.ts` registers `registerFileAccessPolicy('submissions/', authorizeSubmissionFileAccess)` and is imported inside `src/app/api/files/[...key]/route.ts` so `core-foundation` stays free of Phase 3 imports while guaranteeing `STUDENT` callers can only download their own uploaded submissions (`ADMIN` and `STAFF` retain full download access).
- **Per-Role Workspace Split on `/assessments`:** `/assessments` renders Staff Assessment Management for `STAFF`, Student Submission Workspace for `STUDENT`, and `403 — Access Denied` for `ADMIN` (matching `capability-map.md`'s separation of Registry Admin operations vs. Staff/Student academic workflows).

## Dependency Graph

```text
Task 1: Prisma schema (Assessment, AssessmentSubmission), contracts & starter seed
   │
   ▼
Task 2: Deadline/late eligibility rules, Zod schemas, file ownership policy & unit tests
   │
   ▼
Task 3: Assessment service, Staff actions, upload Route Handler, /api/files policy & integration tests
   │
   ▼
[Checkpoint 1: Backend, Storage Pipeline & Download Ownership Verified]
   │
   ├──▶ Task 4: /assessments UI components (Staff create/submissions table + Student upload/resubmit UI)
   │
   └──▶ Task 5: /assessments route, AppShell left sidebar, src/proxy.ts & / overview roadmap update
           │
           ▼
        Task 6: Playwright E2E suite (assessment-submission.spec.ts) & full Phase 3 regression check
```

## Task List

### Slice A: Schema, Deadline Rules & File Upload Pipeline
- [x] Task 1: Add Phase 3 Prisma models (`Assessment`, `AssessmentSubmission`), migration, `contracts.ts`, and idempotent starter assessments seed
- [x] Task 2: Implement deadline/resubmission/late eligibility domain helpers, Zod schemas, `authorizeSubmissionFileAccess` policy, and unit tests
- [x] Task 3: Implement assessment/submission service, Staff actions, `POST /api/assessments/[id]/submit` upload handler, `/api/files` policy hook, and PostgreSQL/storage integration tests

### Checkpoint 1: Backend & Storage Pipeline Verified (After Tasks 1–3)
- [x] Prisma migration and idempotent seed apply cleanly (`pnpm db:migrate && pnpm db:seed && pnpm db:seed`)
- [x] Phase 3 unit + PostgreSQL/storage integration tests, `pnpm typecheck`, and `pnpm lint` pass cleanly

### Slice B: Staff/Student UI, Navigation & End-to-End Verification
- [x] Task 4: Build `/assessments` UI components (Staff Create Assessment + submissions table with `Late` badges and download links; Student upload/resubmit modal and deadline status badges)
- [x] Task 5: Implement `/assessments` page (`STAFF`/`STUDENT`, 403 for `ADMIN`) and wire `AppShell` sidebar, `src/proxy.ts`, and `/` roadmap card
- [x] Task 6: Add `e2e/assessment-submission.spec.ts` covering role isolation, PDF upload, pre-deadline DOCX resubmission, late-submission flagging, post-deadline resubmission lock, and file download ownership

### Checkpoint 2: Phase 3 Complete (After Tasks 4–6)
- [x] Full `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:e2e` pass cleanly with zero Phase 0/1/2 regressions
- [x] Ready for PR review and archiving before starting Phase 4 (`marksheet-results`) per [capability-map.md](../spec/capability-map.md)

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Orphaned uploaded files if DB upsert fails or deadline rejects late resubmission | Medium | Validate `evaluateSubmissionEligibility` BEFORE calling `storage.upload(...)`; wrap DB upsert cleanly and remove newly uploaded object if transaction fails or old object after commit. |
| Cold serverless route invoking `/api/files/[...key]` without policy registered | High | Import `@/features/assessment-submission/file-policy` directly in `src/app/api/files/[...key]/route.ts` so `registerFileAccessPolicy('submissions/', ...)` always runs on module load. |
| Browser `<input type="datetime-local">` submitting timezone-ambiguous deadline strings | Medium | Convert client local datetime (`new Date(value).toISOString()`) to UTC ISO-8601 string before calling `createAssessmentAction`, and format deadlines clearly in UI. |
| Non-PDF/DOCX spoofed MIME extensions bypassing `file.type` check | High | Rely on Phase 0 `validateUploadFile`, which validates both extension/MIME and PDF (`%PDF-`) / DOCX (`PK\x03\x04`) magic bytes + byte size cap. |

## Open Questions / Confirmed Defaults

- **`ADMIN` access to `/assessments`:** Kept restricted to `STAFF` (creation/review) and `STUDENT` (upload/resubmit), matching `STAFF / STUDENT` in [page.tsx](../src/app/(app)/page.tsx) and [capability-map.md](../spec/capability-map.md).
- **Eligibility of non-`ENROLLED` students (`DEFERRED` / `WITHDRAWN` / `COMPLETED`):** Require an `ENROLLED` student record to upload submissions so withdrawn/completed accounts cannot submit new coursework.
- **Resubmission late behavior:** First-time late submissions are accepted and flagged (`isLate = true`); replacing an already-submitted file after the deadline passes is blocked per [student-registry-system.md](../docs/intent/student-registry-system.md).
