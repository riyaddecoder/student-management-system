# Tasks: Phase 2 — Fees & Payments (`fees-payments`)

**Plan:** [plan.md](./plan.md)  
**Capability Map:** [capability-map.md](../spec/capability-map.md)  
**Completed Archives:** [Phase 0](./archive/phase-0-core-foundation/todo.md) | [Phase 1](./archive/phase-1-student-enrolment/todo.md)  
**Standing Quality Gate:** Every task must satisfy both its task-level acceptance criteria and the project [Definition of Done](../.agents/skills/planning-and-task-breakdown/references/shared/definition-of-done.md).

---

## Task 1: Add Phase 2 Prisma models, contracts, and programme fee seed

**Description:** Extend `prisma/schema.prisma` under a `// === Phase 2: Fees & Payments ===` section with `ProgrammeFee` (`programmeId`, `academicYear`, `amountCents`, `dueDate`), `StudentFee` (`studentId`, `programmeFeeId`, `assignedAmountCents`, `dueDate`), and `PaymentTransaction` (`studentFeeId`, `amountCents`, `paymentDate`, `referenceNumber`, `recordedById`, `notes`), generate and commit the Prisma migration, export read-only financial lookup contracts in `src/features/fees-payments/contracts.ts`, and extend `prisma/seed.ts` idempotently with starter programme fee schedules and an initial fee record for `SMS-2025-0001`.

**Acceptance criteria:**
- [x] `ProgrammeFee`, `StudentFee`, and `PaymentTransaction` enforce `@@unique([programmeId, academicYear])`, unique `StudentFee.studentId`, and unique `PaymentTransaction.referenceNumber`.
- [x] `src/features/fees-payments/contracts.ts` exports read-only summary interfaces (`StudentFeeSummary`, `OverdueStudentSummary`, `FeeStatus`, `FeesLookupContract`) without importing downstream modules.
- [x] `pnpm db:migrate && pnpm db:seed && pnpm db:seed` executes idempotently without duplicating fee schedules or student fee records.

**Verification:**
- [x] Migration & seed pass: `pnpm db:migrate && pnpm db:seed && pnpm db:seed`
- [x] Typecheck passes: `pnpm typecheck`

**Dependencies:** Phase 1 (`student-enrolment`)

**Files likely touched:**
- `prisma/schema.prisma`
- `prisma/migrations/`
- `prisma/seed.ts`
- `src/features/fees-payments/contracts.ts`

**Estimated scope:** Medium (4 files)

---

## Task 2: Implement fee balance math, overdue helpers, Zod schemas, and unit tests

**Description:** Using test-driven development, implement pure domain calculations in `src/features/fees-payments/domain.ts` (`parseCurrencyToCents`, `formatCurrencyCents`, `isBalanceOverdue`, `calculateDaysOverdue`, `computeFeeSummary`) using UTC `YYYY-MM-DD` date comparisons and integer cents, plus Zod input validation schemas in `src/features/fees-payments/schemas.ts` for programme fees, student fee assignment, payment recording, and ledger filtering.

**Acceptance criteria:**
- [x] `computeFeeSummary` derives real-time `paidCents`, `outstandingCents`, `daysOverdue`, and `FeeStatus` (`PAID`, `PARTIAL`, `UNPAID`, `OVERDUE`), flagging overdue strictly when `outstandingCents > 0` and today UTC is after `dueDate` (not on the due date itself).
- [x] `parseCurrencyToCents` parses positive decimal amounts cleanly without floating-point rounding drift, and Zod schemas reject non-positive amounts, invalid dates, and empty reference numbers.
- [x] Unit tests verify boundary due dates (`dueDate - 1d`, `dueDate`, `dueDate + 1d`), full payments clearing overdue flags, partial payments, and validation failures.

**Verification:**
- [x] Tests pass: `pnpm test tests/unit/fees-payments/fees.test.ts`
- [x] Typecheck passes: `pnpm typecheck`

**Dependencies:** Task 1

**Files likely touched:**
- `src/features/fees-payments/domain.ts`
- `src/features/fees-payments/schemas.ts`
- `tests/unit/fees-payments/fees.test.ts`

**Estimated scope:** Small (3 files)

---

## Task 3: Implement fees & payments service, Admin actions, and DB integration tests

**Description:** Implement `src/features/fees-payments/service.ts` and `src/features/fees-payments/actions.ts` enforcing `requireRole(['ADMIN'])` for upserting programme fee schedules (`amountCents` + `dueDate`), assigning programme fees to individual students or missing cohorts, recording payment transactions atomically inside a Prisma `$transaction` (preventing duplicate `referenceNumber` and overpayments exceeding `outstandingCents`, writing `AuditLog` rows), searching student fee ledgers, and querying `listOverdueStudents` for the Registry `/` dashboard.

**Acceptance criteria:**
- [x] Recording a payment decreases real-time `outstandingCents` immediately and rejects duplicate `referenceNumber` with `CONFLICT` and overpayments with `VALIDATION_ERROR`.
- [x] Assigning a fee looks up the matching `(programmeId, academicYear)` `ProgrammeFee` cleanly (throwing `NOT_FOUND` if unconfigured) and prevents lowering a synced fee below existing `paidCents`.
- [x] Integration tests verify transactional payment accumulation, overdue listing removal upon full payoff, filter queries (`status`, `query`, `programmeId`), and `FORBIDDEN` errors for non-Admins.

**Verification:**
- [x] Tests pass: `pnpm test tests/integration/fees-payments/fees.test.ts`
- [x] Typecheck & lint pass: `pnpm typecheck && pnpm lint`

**Dependencies:** Task 2

**Files likely touched:**
- `src/features/fees-payments/service.ts`
- `src/features/fees-payments/actions.ts`
- `tests/integration/fees-payments/fees.test.ts`

**Estimated scope:** Medium (3 files)

---

## Checkpoint 1: Backend & Financial Ledger Verified (After Tasks 1–3)
- [x] Prisma migration and idempotent seed pass (`pnpm db:migrate && pnpm db:seed && pnpm db:seed`)
- [x] All unit and PostgreSQL integration tests pass (`pnpm test`)
- [x] `pnpm typecheck && pnpm lint` pass with zero errors

---

## Task 4: Build `/fees` Workspace UI, programme fee dialog, and payment ledger dialogs

**Description:** Implement `/fees` (`src/app/(app)/fees/page.tsx`) wrapped in `<Suspense>` with `requirePageUser()` (`ADMIN` only; `STAFF` and `STUDENT` receive a clean `403 — Access Denied` card), backed by `src/components/fees/` (`types.ts`, `fees-workspace.tsx`, `programme-fee-dialog.tsx`, `record-payment-dialog.tsx`). Admins can configure programme fee amounts + due dates per academic year, assign missing fees to students in 1 click or bulk, search/filter student fee ledgers (`ALL`, `OVERDUE`, `UNPAID`, `PARTIAL`, `PAID`, `UNASSIGNED`), record payments, and inspect per-student transaction history.

**Acceptance criteria:**
- [x] Admin can configure a programme fee + due date, assign fees to students based on their programme, record payment transactions (amount, date, reference number), and see updated balances + transaction history immediately.
- [x] `STAFF` and `STUDENT` receive `403 — Access Denied` when visiting `/fees` directly.
- [x] Dialogs use native `ModalDialog` (`<dialog>` + light dismiss) with key-remounted state and interaction-deferred `:user-invalid` validation; tables use `<TableContainer>`.

**Verification:**
- [x] Build & lint pass: `pnpm typecheck && pnpm lint && pnpm build`
- [ ] Manual check: Configure a programme fee, assign to a student, record partial + full payments, and verify real-time balance transitions across page reloads.

**Dependencies:** Task 3

**Files likely touched:**
- `src/app/(app)/fees/page.tsx`
- `src/components/fees/types.ts`
- `src/components/fees/fees-workspace.tsx`
- `src/components/fees/programme-fee-dialog.tsx`
- `src/components/fees/record-payment-dialog.tsx`

**Estimated scope:** Medium (5 files)

---

## Task 5: Add `/` Overdue Balances alert panel and wire left-sidebar / proxy guard

**Description:** Register `/fees` (`Fees & Payments`) in `src/components/layout/app-shell.tsx` (`ADMIN`-only primary nav link, header breadcrumb label, remove from `UPCOMING_MODULES`) and `src/proxy.ts` (`PROTECTED_PREFIXES`), and update `src/app/(app)/page.tsx` to mark Phase 2 active and render an **Overdue Balances** alert card/table exclusively for `ADMIN` users using live `listOverdueStudents()` data from PostgreSQL.

**Acceptance criteria:**
- [ ] `ADMIN` sees `Fees & Payments` in the left sidebar and sees live overdue student flags (Student ID, name, programme, due date, days overdue, outstanding balance) on `/`.
- [ ] `STAFF` and `STUDENT` do not see the `/fees` sidebar link and never receive student overdue balance records on `/`.
- [ ] When an overdue student pays their remaining balance in full on `/fees`, their overdue flag disappears automatically on `/`.

**Verification:**
- [ ] Build & lint pass: `pnpm typecheck && pnpm lint && pnpm build`
- [ ] Manual check: Verify overdue student appears on `/` when logged in as `ADMIN` and is absent for `STAFF`/`STUDENT`.

**Dependencies:** Task 4

**Files likely touched:**
- `src/components/layout/app-shell.tsx`
- `src/proxy.ts`
- `src/app/(app)/page.tsx`

**Estimated scope:** Small (3 files)

---

## Task 6: Add Phase 2 Playwright E2E suite and verify end-to-end

**Description:** Create `e2e/fees-payments.spec.ts` verifying role access control (`STAFF` and `STUDENT` denied on `/fees` and shielded from overdue flags on `/`), `ADMIN` configuring a past-due programme fee schedule, assigning fees to a student, verifying the overdue flag on `/`, recording partial then full payment transactions (`PAID`), and confirming real-time balances and overdue clearance persist across page reloads.

**Acceptance criteria:**
- [ ] `e2e/fees-payments.spec.ts` passes cleanly end-to-end against PostgreSQL.
- [ ] Full test, typecheck, lint, and production build suite pass with zero regressions in Phase 0 or Phase 1.

**Verification:**
- [ ] Full check passes: `pnpm typecheck && pnpm lint && pnpm test && pnpm build && pnpm test:e2e`

**Dependencies:** Task 5

**Files likely touched:**
- `e2e/fees-payments.spec.ts`

**Estimated scope:** Small (1 file)

---

## Checkpoint 2: Phase 2 Complete (After Tasks 4–6)
- [ ] Programme fees & due dates assign cleanly per programme, payments update outstanding balance in real time, and overdue balances flag accurately on `/`
- [ ] All unit, integration, and Playwright E2E tests pass (`pnpm test && pnpm test:e2e`)
- [ ] `pnpm typecheck && pnpm lint && pnpm build` pass cleanly
- [ ] Ready for PR review and archiving before Phase 3 (`assessment-submission`)
