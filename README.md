# Student Management Registry System

A production-structured Next.js App Router + PostgreSQL + Prisma application implementing the core Registry workflows in isolated vertical phases.

## Architecture & Phases

- **Phase 0 (`core-foundation`):** PostgreSQL/Prisma base, revocable per-role sessions (`ADMIN`, `STAFF`, `STUDENT`), Admin invite/reset/temporary-password onboarding, `.env`-switchable `MailProvider` (`console` / `smtp` / `resend`), `.env`-switchable `StorageProvider` (`local` / `s3` for AWS S3 & Cloudflare R2) with file size/MIME/magic-byte validation, `AuditLog`, and Shadcn UI shell.
- **Phase 1 (`student-enrolment`):** Planned in [capability-map.md](./spec/capability-map.md)
- **Phase 2 (`fees-payments`):** Planned in [capability-map.md](./spec/capability-map.md)
- **Phase 3 (`assessment-submission`):** Planned in [capability-map.md](./spec/capability-map.md)
- **Phase 4 (`marksheet-results`):** Planned in [capability-map.md](./spec/capability-map.md)

## Quick Start

1. **Install dependencies:**
   ```bash
   pnpm install
   ```

2. **Configure environment variables:**
   ```bash
   cp .env.example .env
   ```
   Update `AUTH_SECRET` before running in production.

3. **Start PostgreSQL and run migrations + seed:**
   ```bash
   docker compose up -d postgres --wait
   pnpm db:migrate
   pnpm db:seed
   ```

4. **Start the development server:**
   ```bash
   pnpm dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

## Seeded Development Accounts

| Role | Email | Password |
|---|---|---|
| `ADMIN` | `admin@registry.local` | `Password123!` |
| `STAFF` | `staff@registry.local` | `Password123!` |
| `STUDENT` | `student@registry.local` | `Password123!` |

## `.env` Provider Switching

### Email Delivery (`MAIL_PROVIDER`)
- `console` *(default)*: Logs email subjects, recipients, and one-time links to server stdout.
- `smtp`: Uses `nodemailer` (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_SECURE`).
- `resend`: Sends via Resend HTTPS API (`RESEND_API_KEY`).

### File Storage (`STORAGE_PROVIDER`)
- `local` *(default)*: Writes validated uploads outside `public/` under `STORAGE_LOCAL_DIR` (`./storage/uploads`), served solely through authenticated `GET /api/files/[...key]`.
- `s3`: Uses `@aws-sdk/client-s3` + presigned download redirects for AWS S3 or Cloudflare R2 (`S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_FORCE_PATH_STYLE`).
- `MAX_FILE_SIZE_MB`: Central upload size limit (default `10`).

## Development Methodology

This project was built using Addy Osmani's evaluated **Spec-Driven Development** and incremental TDD workflow (referencing [Addy Osmani's skills framework](https://skills.addy.ie/)):

- **Core Delivery (Phases 0–4):** Defined project intent in [docs/intent/student-registry-system.md](./docs/intent/student-registry-system.md), module boundaries in [spec/capability-map.md](./spec/capability-map.md), and phase specifications/plans archived under [`tasks/archive/`](./tasks/archive/). Core phases (`core-foundation`, `student-enrolment`, `fees-payments`, `assessment-submission`, `marksheet-results`) were manually exercised with test datasets after implementation.
- **Iterative Refinements (Change Phases 1–3):** Delivered three follow-up refinement phases (`change-phase-1`, `change-phase-2`, `change-phase-3`) following the same spec, planning, task-breakdown, and test-first workflow, documented across [`spec/`](./spec/) and [`tasks/`](./tasks/).
- **Undocumented Minor Tweaks:** Small UI and ergonomics adjustments (such as minor picker styling, table badge wrapping, and data cleanup tweaks) were applied directly without standalone specification documents as they did not warrant separate specs.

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
