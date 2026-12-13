# Implementation Plan: Fees & Payments (`fees-payments` — Phase 2)

**Capability map:** [capability-map.md](../spec/capability-map.md)  
**Statement of intent:** [student-registry-system.md](../docs/intent/student-registry-system.md)  
**Completed archives:** [Phase 0](./archive/phase-0-core-foundation/plan.md) (`core-foundation`), [Phase 1](./archive/phase-1-student-enrolment/plan.md) (`student-enrolment`)  
**Task tracker:** [todo.md](./todo.md)

## Overview

Implement **Phase 2: Fees & Payments (`fees-payments`)** on a dedicated feature branch (`feat/phase-2-fees-payments`) atop the merged Phase 0 + Phase 1 codebase (`main`). This phase tracks what each student owes and has paid by assigning a fee amount and due date per programme and academic year, assigning student fee obligations from their enrolled programme, recording payment transactions (amount, date, unique reference number), calculating real-time outstanding balances, and flagging students with overdue balances directly on the Registry `/` overview for Administrators.

## Architecture Decisions

- **Strict One-Way Module Isolation:** `src/features/fees-payments/` imports only from `src/features/core-foundation/` and `src/features/student-enrolment/contracts.ts` (`StudentSummary`, `ProgrammeSummary`) plus Prisma relations. `student-enrolment` never imports `fees-payments` (no cross-coupling when enrolling students in Phase 1).
- **Integer Cents & Snapshot Assignment:** Store `amountCents` and `assignedAmountCents` as PostgreSQL integers (`Int`) formatted as USD (`$X,XXX.XX`) at UI boundaries to prevent floating-point drift. When a `StudentFee` is created for a student, it snapshots `amountCents` and `dueDate` from the matching `(programmeId, academicYear)` `ProgrammeFee` while retaining `programmeFeeId` FK; existing ledgers never silently mutate if future programme pricing changes.
- **Dynamic Real-Time Ledger & Deterministic Overdue Boundary:** Outstanding balance is always derived directly from live `PaymentTransaction` sums (`outstandingCents = Math.max(0, assignedAmountCents - paidCents)`), never a cached mutable column. Overdue detection (`isBalanceOverdue`) compares pure UTC calendar dates (`YYYY-MM-DD`): `outstandingCents > 0 && todayUtc > dueDateUtc` (due on `dueDate` itself is not yet overdue until the next calendar day).
- **Zero-Friction Programme Fee Sync:** Because `student-enrolment` does not auto-write `StudentFee` on enrolment creation, `/fees` lists all active/enrolled students—showing live status badges for assigned fees AND offering both per-student `[Assign Fee]` and toolbar `[Assign Missing Programme Fees]` actions whenever a student's `(programmeId, academicYear)` already has a configured `ProgrammeFee`.
- **RBAC & Dashboard Privacy:** `/fees` enforces `ADMIN`-only access (`403 — Access Denied` for `STAFF` and `STUDENT` in page DAL + `requireRole(['ADMIN'])` in server actions + `src/proxy.ts` session guard). On `/`, the **Overdue Balances** alert card renders strictly for `ADMIN` users so student financial obligations are never leaked to `STAFF` or other `STUDENT` sessions.

## Dependency Graph

```text
Task 1: Prisma schema (ProgrammeFee, StudentFee, PaymentTransaction), seed & contracts
   │
   ▼
Task 2: Pure ledger math (cents, outstanding, overdue boundary), Zod schemas & unit tests
   │
   ▼
Task 3: Transactional fee/payment service, Admin actions & PostgreSQL integration tests
   │
   ▼
[Checkpoint 1: Backend & Financial Ledger Verified]
   │
   ├──▶ Task 4: /fees Workspace UI (programme fees, student ledger, payment dialog & history)
   │
   └──▶ Task 5: / Overdue Balances dashboard card, AppShell left-sidebar & src/proxy.ts guard
           │
           ▼
        Task 6: Playwright E2E suite (fees-payments.spec.ts) & full Phase 2 regression verification
```

## Task List

### Slice A: Schema, Domain Math & Service
- [x] Task 1: Add Phase 2 Prisma models (`ProgrammeFee`, `StudentFee`, `PaymentTransaction`), migration, `contracts.ts`, and idempotent programme fee seed
- [x] Task 2: Implement real-time outstanding balance, UTC overdue boundary helpers, currency converters, Zod schemas, and unit tests
- [ ] Task 3: Implement transactional fee/payment service, `ADMIN`-guarded server actions, audit logs, and PostgreSQL integration tests

### Checkpoint 1: Backend & Ledger Complete (After Tasks 1–3)
- [ ] Prisma migration and idempotent seed apply cleanly (`pnpm db:migrate && pnpm db:seed && pnpm db:seed`)
- [ ] Phase 2 unit + PostgreSQL integration tests, `pnpm typecheck`, and `pnpm lint` pass cleanly

### Slice B: UI, Dashboard Alert & End-to-End Verification
- [ ] Task 4: Build `/fees` Workspace UI (`ADMIN` fee schedule editor, missing-fee sync, searchable ledger, payment recording & history modal)
- [ ] Task 5: Add `/` **Overdue Balances** alert panel for `ADMIN` and wire `/fees` into `AppShell` left sidebar + `src/proxy.ts`
- [ ] Task 6: Add `e2e/fees-payments.spec.ts` covering role isolation, programme fee + due date assignment, `/` overdue flag, partial/full payments clearing overdue status, and reload persistence

### Checkpoint 2: Phase 2 Complete (After Tasks 4–6)
- [ ] Full `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:e2e` pass cleanly with zero Phase 0/1 regressions
- [ ] Ready for PR review and archiving before starting Phase 3 (`assessment-submission`) and Phase 4 (`marksheet-results`) per [capability-map.md](../spec/capability-map.md)

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Floating-point rounding drift (`0.1 + 0.2`) in balances | High | Store and sum all fees and payments in integer cents (`Int`); parse decimal currency input strictly with regex/integer arithmetic in `domain.ts`. |
| Timezone off-by-one errors on due-date overdue check | Medium | Normalize `dueDate` (`@db.Date`) and `asOfDate` to UTC `YYYY-MM-DD` strings (`toUtcDateKey`) before comparing `todayKey > dueDateKey`. |
| Duplicate payment submissions or overpayment above balance | High | Enforce unique DB constraint on `PaymentTransaction.referenceNumber` (`CONFLICT`) and validate `amountCents <= outstandingCents` inside a Prisma transaction (`VALIDATION_ERROR`). |
| Programme fee updates conflicting with existing student payments | Medium | Snapshot `assignedAmountCents` + `dueDate` onto `StudentFee`; explicit re-sync rejects lowering below already-paid `paidCents`. |
| Exposing student debt balances to `STAFF` or `STUDENT` on `/` | High | Gate `listOverdueStudents()` query and Overdue Balances UI card on `user.role === 'ADMIN'` inside the `<Suspense>` server component. |

## Open Questions / Confirmed Defaults

- **Programme fee uniqueness key:** Modeled as `(programmeId, academicYear)` rather than `programmeId` alone so fee amounts and due dates can adjust cleanly per intake year alongside Phase 1's `Student.academicYear`.
- **Resyncing edited `ProgrammeFee` to already-assigned students:** Changing a `ProgrammeFee` updates future assignments immediately and provides an explicit `[Re-sync Unpaid]` option without silently overwriting students who have custom/partially-paid ledgers.
- **Currency display:** Formatted in USD (`$X,XXX.XX`) via `Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })` in UI while keeping integer cents in the database.
