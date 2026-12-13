# Capability Map: Student Management Registry

**Source Intent:** [student-registry-system.md](../docs/intent/student-registry-system.md)  
**Status:** Approved

## Modules

| Module id | Phase | Responsibility | Depends on |
|---|---|---|---|
| `core-foundation` | Phase 0 | PostgreSQL/Prisma base, per-role Auth/RBAC (`ADMIN`, `STAFF`, `STUDENT`), Admin temp invite/reset links & `.env`-configured `MailProvider`, `.env`-switchable `StorageProvider` (local/S3/R2 + file limits), audit log, shared UI shell | — |
| `student-enrolment` | Phase 1 | `Programme` catalog, student CRUD, auto-generated `SMS-YYYY-NNNN` Student IDs, enrolment statuses (`Enrolled`, `Deferred`, `Withdrawn`, `Completed`), search/filter, linked student account provisioning | `core-foundation` |
| `fees-payments` | Phase 2 | Programme fee & due date assignment, student fee obligation, payment transaction ledger (amount, date, reference), real-time outstanding balance, overdue flagging on Registry dashboard | `core-foundation`, `student-enrolment` |
| `assessment-submission` | Phase 3 | Staff assessment creation (title, module, deadline), student PDF/DOCX upload via `StorageProvider`, single-submission + pre-deadline resubmission rule, late-submission flagging | `core-foundation`, `student-enrolment` |
| `marksheet-results` | Phase 4 | Staff numeric grading (`0–100`) per student per assessment, `Pass`/`Merit`/`Distinction` classification, bulk publish-all & per-student publish/withhold controls, student published-only marksheet view | `core-foundation`, `student-enrolment`, `assessment-submission` |

## Build Order

```text
core-foundation → student-enrolment → fees-payments, assessment-submission → marksheet-results
```

## Module Isolation & Spec Index

1. **One-way dependencies only:** Downstream modules may call provider interfaces exported by upstream modules (`src/features/<provider>/contracts.ts` or `index.ts`) and read/join upstream Prisma models via explicit queries; upstream modules must never import downstream modules.
2. **Single phase-grouped schema:** All Prisma models live in `prisma/schema.prisma`, grouped under explicit `// === Phase N: <module-id> ===` sections so each phase remains additive and reviewable.
3. **One spec per module:**
   - [SPEC-core-foundation.md](./SPEC-core-foundation.md) (`core-foundation`)
   - `SPEC-student-enrolment.md` (`student-enrolment`) — pending
   - `SPEC-fees-payments.md` (`fees-payments`) — pending
   - `SPEC-assessment-submission.md` (`assessment-submission`) — pending
   - `SPEC-marksheet-results.md` (`marksheet-results`) — pending
