# Implementation Plan: Student Enrolment (`student-enrolment` — Phase 1)

**Status:** Complete & Merged to `main` via [PR #1](https://github.com/riyaddecoder/student-management-system/pull/1) (`9a35618`)  
**Capability map:** [capability-map.md](../../../spec/capability-map.md)  
**Statement of intent:** [student-registry-system.md](../../../docs/intent/student-registry-system.md)  
**Archived task tracker:** [todo.md](./todo.md)

## Overview

Implement Phase 1 (`student-enrolment`) on top of the Phase 0 (`core-foundation`) foundation on a dedicated feature branch (`feat/phase-1-student-enrolment`). Delivered `Programme` management, student records (full name, email, date of birth, programme, academic year, enrolment status), collision-safe auto-generated `SMS-YYYY-NNNN` Student IDs, linked `STUDENT` portal account onboarding via Phase 0 `UserProvisioningContract`, search and filtering, role-restricted `/enrolment` UI, and end-to-end Playwright verification.

## Architecture Decisions

- **One-Way Module Dependency:** `student-enrolment` imports only from `core-foundation` (`dal.ts`, `UserProvisioningContract`) and exports read-only interfaces (`StudentSummary`, `ProgrammeSummary`, `StudentLookupContract`) via `src/features/student-enrolment/contracts.ts` for downstream Phases 2–4.
- **Concurrency-Safe `SMS-YYYY-NNNN` ID Generation:** Used a dedicated `StudentSequence` counter table updated atomically inside the same Prisma `$transaction` as `Student` creation (`allocateNextStudentId`), avoiding race conditions and handling `>= 10000` sequences without truncation.
- **Zod v4 String Ordering:** Applied `z.string().trim().toLowerCase().pipe(z.email(...))` and explicit non-empty ID validation because Zod v4 validates formats prior to transforms.
- **Next.js 16 `cacheComponents: true` & UI Compliance:** Wrapped `/enrolment` session and database queries (`requirePageUser()`, `searchStudents`, `listActiveProgrammes`) inside `<Suspense>`, implemented URL `searchParams`-backed filtering, used native `ModalDialog` (`<dialog>` + light dismiss) with key-remounted state (`no setState-in-effect`), and applied interaction-deferred `:user-invalid` validation styles.

## Dependency Graph

```text
Task 1: Prisma schema (Programme, StudentSequence, Student), contracts & seed
   │
   ▼
Task 2: SMS-YYYY-NNNN ID generator, Zod schemas & unit tests
   │
   ▼
Task 3: Transactional enrolment service, Admin actions & PostgreSQL integration tests
   │
   ▼
Task 4: /enrolment UI, Create/Edit modal, left-sidebar & src/proxy.ts guard
   │
   ▼
Task 5: / overview Phase 1 active card & Playwright E2E suite
```

## Task List

- [x] Task 1 (`1f58dff`): Add Phase 1 Prisma models (`Programme`, `StudentSequence`, `Student`), migration (`20261213160657_add_student_enrolment`), contracts, and programme seed
- [x] Task 2 (`7bf7ae6`): Implement `SMS-YYYY-NNNN` ID formatter, enrolment Zod schemas, and unit tests
- [x] Task 3 (`1981357`): Implement student enrolment service (linked `UserProvisioningContract`), Admin actions, and DB integration tests
- [x] Task 4 (`cdd1271`): Build `/enrolment` Registry UI (search/filter, create/edit student dialog, onboarding output) and sidebar/proxy wiring
- [x] Task 5 (`227c91c`): Update `/` overview roadmap card for Phase 1 and add Phase 1 Playwright E2E suite

## Checkpoint: Phase 1 Complete
- [x] Student IDs auto-generate sequentially per academic year (`SMS-2025-0001`), statuses (`ENROLLED`, `DEFERRED`, `WITHDRAWN`, `COMPLETED`) update cleanly, and search/filter queries PostgreSQL
- [x] `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:e2e` passed cleanly (9 Vitest files / 40 tests, 5 Playwright E2E tests)
- [x] Merged to `main` via PR #1 (`9a35618`)
