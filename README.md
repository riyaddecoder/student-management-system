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

## Verification Commands

```bash
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm test:e2e
```
