# Statement of Intent: Student Management Registry System

**Status:** Confirmed  
**Date:** 2026-12-13

## Statement of Intent

- **Outcome:** A genuinely reusable, production-structured Student Management Registry app split into **Phase 0 (Core Foundation:** PostgreSQL/Prisma, per-role Auth/RBAC with Admin temporary invite/reset links & `.env`-configured email delivery, `.env`-switchable local-to-S3/R2 file handler with limits, app shell) plus **four separately defined and implemented feature phases** (1. Student Enrolment, 2. Fees & Payments, 3. Assessment Submission, 4. Marksheet & Results).
- **User:** Registry Administrators (enrolment, programme fees with due dates, payments, overdue flags), Staff (assessments, grading, bulk publish-all or per-student publish/withhold), and Students (PDF/DOCX uploads, viewing published marksheets), enforced by real per-role authentication.
- **Why now:** A technical assessment submission built to reusable, production-grade architectural standards rather than throwaway demo code.
- **Success:** Phase 0 and Phases 1–4 can each be specified, implemented, and verified cleanly in isolation against a real database—supporting `SMS-YYYY-NNNN` ID generation, programme fee due-date overdue detection, deadline/late-flagged resubmissions via the common file handler, and strict student-level marksheet visibility.
- **Constraint:** Next.js App Router + PostgreSQL + committed `schema.prisma` + Tailwind/Shadcn UI + `.env.example` (no committed secrets), no mocked `useState` data, no separate backend framework, and `.env`-switchable adapters for storage (local now, S3/R2 ready) and email.
- **Out of scope:** Payment gateways (e.g., Stripe), multi-installment billing plans, third-party OAuth/SSO, and broader LMS modules (timetables, attendance, messaging, lecture content).

## Confirmed Phase Boundaries & Key Decisions

1. **Phase 0 — Core Foundation**
   - PostgreSQL + Prisma (`schema.prisma` committed; `.env.example` committed with no credentials).
   - Real per-role authentication and server-side RBAC (`Registry Administrator`, `Staff`, `Student`).
   - Admin onboarding/password management: temporary setup/invite link, password reset option, and `.env`-configured email delivery (supporting password/link delivery).
   - Common file handler module with file type/size limits and a common upload/download interface: saves to local storage for now, switchable to S3 or R2 via `.env`.
   - Shared application shell and styling (Tailwind CSS / Shadcn UI).

2. **Phase 1 — Student Enrolment**
   - Create/manage student records (full name, email, date of birth, programme, academic year, enrolment status).
   - Auto-generate unique Student IDs (e.g., `SMS-2025-0001`).
   - Enrolment statuses: `Enrolled`, `Deferred`, `Withdrawn`, `Completed`.
   - Search and filter students by name, ID, programme, or status.

3. **Phase 2 — Fees & Payments**
   - Programmes carry a fee amount and due date, assigned to students based on their programme.
   - Record payment transactions (amount, date, reference number).
   - Real-time outstanding balance calculation.
   - Flag students with an overdue balance (`outstandingBalance > 0` past due date) on the Registry dashboard.

4. **Phase 3 — Assessment Submission**
   - Staff creates assessments (title, module, submission deadline).
   - Students upload PDF or DOCX files via the common file handler against open assessments.
   - One submission per student per assessment, allowing resubmission before the deadline.
   - Late submissions are accepted and visually flagged.

5. **Phase 4 — Marksheet & Results**
   - Staff enter numeric grades (`0–100`) per student per assessment.
   - Automatic classification: `Pass` (≥ 40), `Merit` (≥ 60), `Distinction` (≥ 70).
   - Staff can publish all results at once and also publish or withhold results per student.
   - Students view their marksheet only after their results have been published.
