# Implementation Plan: Assessment Submission (`assessment-submission` — Phase 3)

**Status:** Complete & Merged to `main` via [PR #3](https://github.com/riyaddecoder/student-management-system/pull/3) (`f77bbb1`)  
**Capability map:** [capability-map.md](../../../spec/capability-map.md)  
**Statement of intent:** [student-registry-system.md](../../../docs/intent/student-registry-system.md)  
**Archived task tracker:** [todo.md](./todo.md)

## Overview

Implemented **Phase 3: Assessment Submission (`assessment-submission`)** on feature branch `feat/phase-3-assessment-submission` atop `main`. Delivered Staff assessment creation (module code/name, title, submission deadline, open/closed toggle), Student PDF/DOCX uploads via the `.env`-switchable `StorageProvider`, pre-deadline resubmission with superseded object cleanup, late first-time upload flagging, post-deadline resubmission locking, decoupled student file download ownership enforcement, and role-isolated `/assessments` UI backed by unit, integration, and Playwright E2E tests.

## Architecture Decisions

- **One-Way Feature Dependencies:** `src/features/assessment-submission/` imported only from `core-foundation` and `student-enrolment/contracts.ts`, exporting read-only assessment/submission lookup interfaces in `src/features/assessment-submission/contracts.ts` for Phase 4.
- **Multipart Upload Route Handler:** Handled uploads in `POST /api/assessments/[id]/submit` using `request.formData()` and `StorageProvider.upload(..., getAssessmentUploadPolicy())` so `MAX_FILE_SIZE_MB` and PDF/DOCX magic-byte verification ran without Next.js Server Action body limits.
- **Single Submission & Deadline Rules:** Enforced `@@unique([assessmentId, studentId])` with pre-deadline replacement (removing replaced storage keys), late first-time flagging (`isLate: true`), closed-assessment rejection, and post-deadline resubmission lock (`CONFLICT`).
- **Decoupled File Ownership Enforcement:** Registered `authorizeSubmissionFileAccess` under `'submissions/'` in `src/features/assessment-submission/file-policy.ts` and imported it directly in `src/app/api/files/[...key]/route.ts`.

## Task List

- [x] Task 1 (`b0c5b77`): Add Phase 3 Prisma models (`Assessment`, `AssessmentSubmission`), migration (`20261213172351_add_assessment_submission`), `contracts.ts`, and idempotent starter assessments seed
- [x] Task 2 (`a4982b4`): Implement deadline/resubmission/late eligibility domain helpers, Zod schemas, `authorizeSubmissionFileAccess` policy, and unit tests
- [x] Task 3 (`7c36136`): Implement assessment/submission service, Staff actions, `POST /api/assessments/[id]/submit` upload handler, `/api/files` policy hook, and PostgreSQL/storage integration tests
- [x] Task 4 (`617cabd`): Build `/assessments` UI components (Staff Create Assessment + submissions table with `Late` badges and download links; Student upload/resubmit modal and deadline status badges)
- [x] Task 5 (`71ded3d`): Implement `/assessments` page (`STAFF`/`STUDENT`, 403 for `ADMIN`) and wire `AppShell` sidebar, `src/proxy.ts`, and `/` roadmap card
- [x] Task 6 (`b9a623f`): Add `e2e/assessment-submission.spec.ts` covering role isolation, PDF upload, pre-deadline DOCX resubmission, late-submission flagging, post-deadline resubmission lock, and file download ownership

## Checkpoint: Phase 3 Complete
- [x] Full `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:e2e` passed cleanly (15 Vitest files / 58 tests, 9 Playwright E2E tests)
- [x] Merged to `main` via PR #3 (`f77bbb1`)
