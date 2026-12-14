# Student Management Registry System

A production-structured Next.js App Router + PostgreSQL + Prisma application implementing the core Registry function of a student management system across isolated vertical phases.

## Architecture & Phases

- **Phase 0 (`core-foundation`):** PostgreSQL/Prisma base, revocable per-role sessions (`ADMIN`, `STAFF`, `STUDENT`), Admin invite/reset/temporary-password onboarding, `.env`-switchable `MailProvider` (`console` / `smtp` / `resend`), `.env`-switchable `StorageProvider` (`local` / `s3` for AWS S3 & Cloudflare R2) with file size/MIME/magic-byte validation, `AuditLog`, and Shadcn-style Tailwind UI shell.
- **Phase 1 (`student-enrolment`):** Student record creation/editing, collision-safe `SMS-YYYY-NNNN` ID generation via `StudentSequence`, statuses (`Enrolled`, `Deferred`, `Withdrawn`, `Completed`), search/filter by name/ID/programme/status, and automatic linked student portal accounts.
- **Phase 2 (`fees-payments`):** Programme-based fee configuration (`ProgrammeFee`), transactional auto-assignment/sync across student cohorts (`StudentFee`), payment transaction ledger (`amount`, `paymentDate`, `referenceNumber`), real-time outstanding balances, and automatic overdue balance flagging on the Registry dashboard (`/`).
- **Phase 3 (`assessment-submission`):** Staff assessment creation with module, programme/academic year cohort targeting (plus scalable debounced `/api/students/lookup` individual targeting), open/closed submission state, validated PDF/DOCX uploads (local or S3/R2), one-per-student pre-deadline resubmission, and visual late-submission flagging.
- **Phase 4 (`marksheet-results`):** Numeric `0–100` Staff grading per student/assessment, automatic classification (`Pass >= 40`, `Merit >= 60`, `Distinction >= 70`, `Fail < 40`), per-student Publish/Withhold & Publish All controls, and strict withheld hiding on the Student portal until published.
- **Iterative Change Phases (`change-phase-1` to `change-phase-3`):** Live role-specific dashboards on `/`, simplified auth chrome, split `/fees` and `/payments` admin workspaces, cohort-scoped assessments with bounded lookup (`<= 20` matches), auto-synced student fees on fee/enrolment changes, and refreshed upload/table ergonomics.

See [capability-map.md](./spec/capability-map.md) and [`spec/`](./spec/) for detailed architectural boundaries.

## Quick Start

1. **Install dependencies:**
   ```bash
   pnpm install
   ```

2. **Configure environment variables:**
   ```bash
   cp .env.example .env
   ```
   Update `AUTH_SECRET` (e.g. `openssl rand -hex 32`) before deploying or running outside local development.

3. **Start PostgreSQL and run migrations + seed:**
   ```bash
   docker compose up -d postgres --wait
   pnpm db:migrate
   pnpm db:seed
   ```
   `pnpm db:seed` idempotently loads 3 programmes (`CS-BSC`, `BUS-BBA`, `ENG-MSC`), 6 demo students (`SMS-2025-0001`–`SMS-2025-0006` spanning Enrolled, Deferred, and Completed statuses), programme & student fees (paid, partial, unpaid, and overdue balances), 4 starter assessments, and 8 sample grades (including published and withheld marksheets).

4. **Start the development server:**
   ```bash
   pnpm dev
   ```
   Open [http://localhost:3000](http://localhost:3000). Unauthenticated requests redirect to `/login`.

## Seeded Development Accounts

| Role | Email | Password | Portal Scope |
|---|---|---|---|
| `ADMIN` | `admin@registry.local` | `Password123!` | Overview (`/`, incl. overdue balance flags), Student Enrolment (`/enrolment`), Fees (`/fees`), Payments (`/payments`), Users & Access (`/admin/users`) |
| `STAFF` | `staff@registry.local` | `Password123!` | Overview (`/`), Assessments (`/assessments`), Marksheets & Results (`/marksheets`) |
| `STUDENT` | `student@registry.local` | `Password123!` | Overview (`/`), Assessments & Uploads (`/assessments`), Published Marksheet (`/marksheets`) |

Seeded cohort students (`SMS-2025-0002` through `SMS-2025-0006`) also default to `Password123!` in local seed mode so any student record can be inspected in the portal.

## Environment Variables (`.env`)

All configuration keys are defined in [`.env.example`](./.env.example). Never commit `.env`.

| Variable | Default / Example | Purpose |
|---|---|---|
| `DATABASE_URL` | `postgresql://postgres:postgres@localhost:5435/student_registry?schema=public` | PostgreSQL connection string used by Prisma |
| `AUTH_SECRET` | *(32+ char secret)* | Signing secret for session cookie integrity and password token derivation |
| `APP_URL` | `http://localhost:3000` | Public base URL used in generated invite and password-reset links |
| `MAIL_PROVIDER` | `console` | Email transport selector (`console` \| `smtp` \| `resend`) |
| `MAIL_FROM` | `Registry Admin <noreply@registry.local>` | Sender header for outbound notifications |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_SECURE` | `587` / `false` | Required when `MAIL_PROVIDER="smtp"` (via `nodemailer`) |
| `RESEND_API_KEY` | `""` | Required when `MAIL_PROVIDER="resend"` |
| `STORAGE_PROVIDER` | `local` | File storage backend (`local` \| `s3`) |
| `STORAGE_LOCAL_DIR` | `./storage/uploads` | Local upload directory outside `public/`, served via authenticated `GET /api/files/[...key]` |
| `MAX_FILE_SIZE_MB` | `10` | Maximum allowed coursework file size in MB |
| `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_FORCE_PATH_STYLE` | `auto` / `true` | S3-compatible object storage credentials for AWS S3 or Cloudflare R2 when `STORAGE_PROVIDER="s3"` |

## How AI Was Used & Development Methodology

This project was built with an agentic AI coding assistant (Google Antigravity) guided by **Addy Osmani's Spec-Driven Development & skill framework** ([https://skills.addy.ie/](https://skills.addy.ie/)), with all architecture decisions, edge cases, schema contracts, and verification owned by me:

- **Intent & Specification First:** Started from a structured interview/intent document ([docs/intent/student-registry-system.md](./docs/intent/student-registry-system.md)), capability dependency map ([spec/capability-map.md](./spec/capability-map.md)), and foundational spec ([spec/SPEC-core-foundation.md](./spec/SPEC-core-foundation.md)) before writing feature code.
- **Core Phases (0–4) via Vertical TDD Slices:** Used AI skills (`spec-driven-development`, `planning-and-task-breakdown`, `incremental-implementation`, `test-driven-development`) to build and verify each Registry workflow independently (`core-foundation`, `student-enrolment`, `fees-payments`, `assessment-submission`, `marksheet-results`), archiving plans and checklists under [`tasks/archive/`](./tasks/archive/). Core datasets and workflows were manually exercised end-to-end across all roles.
- **Iterative Change Phases (1–3):** Delivered three structured refinement phases (`change-phase-1`, `change-phase-2`, `change-phase-3`) using the same spec -> plan -> TDD loop—handling edge cases such as atomic cohort fee syncing, preventing fee reductions below paid totals, bounded `/api/students/lookup` pagination instead of eager user preloads, and role-scoped dashboard metrics—documented across [`spec/`](./spec/) and [`tasks/`](./tasks/).
- **Manual UI/Data Refinements:** A few small UI and ergonomics tweaks (such as file picker drag-and-drop polish, badge wrapping fixes, and test-data resets during manual QA) were applied directly without creating separate spec files.

## Test Coverage

The repository includes **87 automated test cases across 26 test files**, verified with `pnpm test` and `pnpm test:e2e`:

| Suite | Scope | Files | Test Cases |
|---|---|---:|---:|
| Unit (`tests/unit/`) | Domain rules, validation schemas, RBAC guards, env/error handling, storage & token helpers, lookup API route | 12 | 52 |
| Integration (`tests/integration/`) | Service workflows & invariants against PostgreSQL + Prisma across all modules and role dashboards | 8 | 21 |
| End-to-End (`e2e/`) | Playwright browser workflows across auth, dashboards, enrolment, fees/payments, assessments, and marksheets | 6 | 14 |
| **Total** | | **26** | **87** |

## Manual Testing Notes & Limitations

- **Email Delivery (`MAIL_PROVIDER=smtp` / `resend`):** Implemented and verified in automated tests with `console`/memory adapters, **not completely tested manually** against a live external SMTP server or Resend account. Locally, `MAIL_PROVIDER=console` logs emails and one-time invite/reset URLs to stdout.
- **S3 / R2 Object Storage (`STORAGE_PROVIDER=s3`):** Implemented for AWS S3 and Cloudflare R2 and covered by storage unit tests, **not completely tested manually** against a live remote bucket. Local disk storage (`STORAGE_PROVIDER=local`) has been verified both manually and in end-to-end browser tests.

## Verification Commands

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm test:e2e
```
