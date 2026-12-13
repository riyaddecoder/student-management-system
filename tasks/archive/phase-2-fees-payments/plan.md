# Implementation Plan: Fees & Payments (`fees-payments` — Phase 2)

**Status:** Complete & Merged to `main` via [PR #2](https://github.com/riyaddecoder/student-management-system/pull/2) (`20736e7`)  
**Capability map:** [capability-map.md](../../../spec/capability-map.md)  
**Statement of intent:** [student-registry-system.md](../../../docs/intent/student-registry-system.md)  
**Archived task tracker:** [todo.md](./todo.md)

## Overview

Implemented **Phase 2: Fees & Payments (`fees-payments`)** on feature branch `feat/phase-2-fees-payments` atop the merged Phase 0 + Phase 1 codebase (`main`). Delivered programme fee + due date scheduling per academic year, student fee assignment based on programme, atomic payment transaction recording (amount, date, unique reference number), real-time outstanding balance calculation, overdue balance flagging on the Registry `/` overview for Administrators, role-restricted `/fees` UI, and full unit/integration/E2E test coverage.

## Architecture Decisions

- **Strict One-Way Module Isolation:** `src/features/fees-payments/` imported only from `src/features/core-foundation/` and `src/features/student-enrolment/contracts.ts` plus Prisma relations. `student-enrolment` stayed decoupled with zero reverse imports.
- **Integer Cents & Snapshot Assignment:** Stored `amountCents` and `assignedAmountCents` as integers formatted as USD at UI boundaries. `StudentFee` snapshotted `amountCents` and `dueDate` from `(programmeId, academicYear)` `ProgrammeFee` while keeping `programmeFeeId` FK.
- **Dynamic Real-Time Ledger & Deterministic Overdue Boundary:** Computed `paidCents` and `outstandingCents` directly from `PaymentTransaction` sums and evaluated overdue flags using pure UTC calendar-date comparisons (`outstandingCents > 0 && todayUtc > dueDateUtc`).
- **RBAC & Dashboard Privacy:** `/fees` and all fee actions enforced `ADMIN`-only access (`403 — Access Denied` for `STAFF`/`STUDENT`). The `/` **Overdue Balances** card rendered exclusively for `ADMIN` sessions.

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
   ├──▶ Task 4: /fees Workspace UI (programme fees, student ledger, payment dialog & history)
   │
   └──▶ Task 5: / Overdue Balances dashboard card, AppShell left-sidebar & src/proxy.ts guard
           │
           ▼
        Task 6: Playwright E2E suite (fees-payments.spec.ts) & full Phase 2 regression verification
```

## Task List

- [x] Task 1 (`d14a544`): Add Phase 2 Prisma models (`ProgrammeFee`, `StudentFee`, `PaymentTransaction`), migration (`20261213164501_add_fees_payments`), `contracts.ts`, and idempotent programme fee seed
- [x] Task 2 (`de7f474`): Implement real-time outstanding balance, UTC overdue boundary helpers, currency converters, Zod schemas, and unit tests
- [x] Task 3 (`12b355d`): Implement transactional fee/payment service, `ADMIN`-guarded server actions, audit logs, and PostgreSQL integration tests
- [x] Task 4 (`1563757`): Build `/fees` Workspace UI (`ADMIN` fee schedule editor, missing-fee sync, searchable ledger, payment recording & history modal)
- [x] Task 5 (`ad4c82a`): Add `/` **Overdue Balances** alert panel for `ADMIN` and wire `/fees` into `AppShell` left sidebar + `src/proxy.ts`
- [x] Task 6 (`301006d`): Add `e2e/fees-payments.spec.ts` covering role isolation, programme fee + due date assignment, `/` overdue flag, partial/full payments clearing overdue status, and reload persistence

## Checkpoint: Phase 2 Complete
- [x] Full `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:e2e` passed cleanly (12 Vitest files / 50 tests, 7 Playwright E2E tests)
- [x] Merged to `main` via PR #2 (`20736e7`)
