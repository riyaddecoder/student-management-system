# Archived Tasks: Phase 2 — Fees & Payments (`fees-payments`)

**Plan:** [plan.md](./plan.md)  
**Merged PR:** [PR #2](https://github.com/riyaddecoder/student-management-system/pull/2) (`20736e7`)

---

## Task 1: Add Phase 2 Prisma models, contracts, and programme fee seed

**Acceptance criteria:**
- [x] `ProgrammeFee`, `StudentFee`, and `PaymentTransaction` enforce `@@unique([programmeId, academicYear])`, unique `StudentFee.studentId`, and unique `PaymentTransaction.referenceNumber`.
- [x] `src/features/fees-payments/contracts.ts` exports read-only summary interfaces (`StudentFeeSummary`, `OverdueStudentSummary`, `FeeStatus`, `FeesLookupContract`) without importing downstream modules.
- [x] `pnpm db:migrate && pnpm db:seed && pnpm db:seed` executes idempotently without duplicating fee schedules or student fee records.

**Verification:**
- [x] Migration & seed pass: `pnpm db:migrate && pnpm db:seed && pnpm db:seed`
- [x] Typecheck passes: `pnpm typecheck`

**Files touched:**
- `prisma/schema.prisma`
- `prisma/migrations/20261213164501_add_fees_payments/migration.sql`
- `prisma/seed.ts`
- `src/features/fees-payments/contracts.ts`

---

## Task 2: Implement fee balance math, overdue helpers, Zod schemas, and unit tests

**Acceptance criteria:**
- [x] `computeFeeSummary` derives real-time `paidCents`, `outstandingCents`, `daysOverdue`, and `FeeStatus` (`PAID`, `PARTIAL`, `UNPAID`, `OVERDUE`), flagging overdue strictly when `outstandingCents > 0` and today UTC is after `dueDate` (not on the due date itself).
- [x] `parseCurrencyToCents` parses positive decimal amounts cleanly without floating-point rounding drift, and Zod schemas reject non-positive amounts, invalid dates, and empty reference numbers.
- [x] Unit tests verify boundary due dates (`dueDate - 1d`, `dueDate`, `dueDate + 1d`), full payments clearing overdue flags, partial payments, and validation failures.

**Verification:**
- [x] Tests pass: `pnpm test tests/unit/fees-payments/fees.test.ts`
- [x] Typecheck passes: `pnpm typecheck`

**Files touched:**
- `src/features/fees-payments/domain.ts`
- `src/features/fees-payments/schemas.ts`
- `tests/unit/fees-payments/fees.test.ts`

---

## Task 3: Implement fees & payments service, Admin actions, and DB integration tests

**Acceptance criteria:**
- [x] Recording a payment decreases real-time `outstandingCents` immediately and rejects duplicate `referenceNumber` with `CONFLICT` and overpayments with `VALIDATION_ERROR`.
- [x] Assigning a fee looks up the matching `(programmeId, academicYear)` `ProgrammeFee` cleanly (throwing `NOT_FOUND` if unconfigured) and prevents lowering a synced fee below existing `paidCents`.
- [x] Integration tests verify transactional payment accumulation, overdue listing removal upon full payoff, filter queries (`status`, `query`, `programmeId`), and `FORBIDDEN` errors for non-Admins.

**Verification:**
- [x] Tests pass: `pnpm test tests/integration/fees-payments/fees.test.ts`
- [x] Typecheck & lint pass: `pnpm typecheck && pnpm lint`

**Files touched:**
- `src/features/fees-payments/service.ts`
- `src/features/fees-payments/actions.ts`
- `tests/integration/fees-payments/fees.test.ts`
- `tests/unit/fees-payments/actions-rbac.test.ts`

---

## Task 4: Build `/fees` Workspace UI, programme fee dialog, and payment ledger dialogs

**Acceptance criteria:**
- [x] Admin can configure a programme fee + due date, assign fees to students based on their programme, record payment transactions (amount, date, reference number), and see updated balances + transaction history immediately.
- [x] `STAFF` and `STUDENT` receive `403 — Access Denied` when visiting `/fees` directly.
- [x] Dialogs use native `ModalDialog` (`<dialog>` + light dismiss) with key-remounted state and interaction-deferred `:user-invalid` validation; tables use `<TableContainer>`.

**Verification:**
- [x] Build & lint pass: `pnpm typecheck && pnpm lint && pnpm build`
- [x] Manual check: Configure a programme fee, assign to a student, record partial + full payments, and verify real-time balance transitions across page reloads.

**Files touched:**
- `src/app/(app)/fees/page.tsx`
- `src/components/fees/types.ts`
- `src/components/fees/fees-workspace.tsx`
- `src/components/fees/programme-fee-dialog.tsx`
- `src/components/fees/record-payment-dialog.tsx`

---

## Task 5: Add `/` Overdue Balances alert panel and wire left-sidebar / proxy guard

**Acceptance criteria:**
- [x] `ADMIN` sees `Fees & Payments` in the left sidebar and sees live overdue student flags (Student ID, name, programme, due date, days overdue, outstanding balance) on `/`.
- [x] `STAFF` and `STUDENT` do not see the `/fees` sidebar link and never receive student overdue balance records on `/`.
- [x] When an overdue student pays their remaining balance in full on `/fees`, their overdue flag disappears automatically on `/`.

**Verification:**
- [x] Build & lint pass: `pnpm typecheck && pnpm lint && pnpm build`
- [x] Manual check: Verify overdue student appears on `/` when logged in as `ADMIN` and is absent for `STAFF`/`STUDENT`.

**Files touched:**
- `src/components/layout/app-shell.tsx`
- `src/proxy.ts`
- `src/app/(app)/page.tsx`

---

## Task 6: Add Phase 2 Playwright E2E suite and verify end-to-end

**Acceptance criteria:**
- [x] `e2e/fees-payments.spec.ts` passes cleanly end-to-end against PostgreSQL.
- [x] Full test, typecheck, lint, and production build suite pass with zero regressions in Phase 0 or Phase 1.

**Verification:**
- [x] Full check passes: `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:e2e`

**Files touched:**
- `e2e/fees-payments.spec.ts`

---

## Checkpoint 2: Phase 2 Complete (After Tasks 4–6)
- [x] Programme fees & due dates assign cleanly per programme, payments update outstanding balance in real time, and overdue balances flag accurately on `/`
- [x] All unit, integration, and Playwright E2E tests pass (`pnpm test && pnpm test:e2e`)
- [x] `pnpm typecheck && pnpm lint && pnpm build` pass cleanly
- [x] Merged to `main` via PR #2
