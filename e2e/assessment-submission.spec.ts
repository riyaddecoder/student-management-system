import { createHash, randomBytes } from 'node:crypto';
import { unlink } from 'node:fs/promises';
import path from 'node:path';
import { EnrolmentStatus, PrismaClient, Role } from '@prisma/client';
import { expect, test, type Page } from '@playwright/test';

const prisma = new PrismaClient();
const TEST_YEAR = 2033;
const createdUserIds: string[] = [];
const createdTitlePrefixes: string[] = [];
let secondStudentRawToken = '';

async function signIn(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

test.beforeAll(async () => {
  await prisma.$connect();
  const busProg = await prisma.programme.findUniqueOrThrow({
    where: { code: 'BUS-BBA' },
    select: { id: true },
  });

  const uniqueEmail = `e2e-other-stu-${Date.now()}@registry.local`;
  secondStudentRawToken = randomBytes(32).toString('hex');
  const tokenHash = createHash('sha256').update(secondStudentRawToken).digest('hex');

  const user = await prisma.$transaction(async (tx) => {
    const seq = await tx.studentSequence.upsert({
      where: { year: TEST_YEAR },
      update: { lastValue: { increment: 1 } },
      create: { year: TEST_YEAR, lastValue: 1 },
    });
    const studentCode = `SMS-${TEST_YEAR}-${String(seq.lastValue).padStart(4, '0')}`;

    const u = await tx.user.create({
      data: {
        email: uniqueEmail,
        name: 'Other E2E Student',
        role: Role.STUDENT,
        isActive: true,
      },
    });

    await tx.student.create({
      data: {
        studentId: studentCode,
        userId: u.id,
        fullName: 'Other E2E Student',
        email: uniqueEmail,
        dateOfBirth: new Date('2003-09-10T00:00:00.000Z'),
        programmeId: busProg.id,
        academicYear: TEST_YEAR,
        status: EnrolmentStatus.ENROLLED,
      },
    });

    await tx.session.create({
      data: {
        userId: u.id,
        tokenHash,
        expiresAt: new Date(Date.now() + 3_600_000),
      },
    });

    return u;
  });

  createdUserIds.push(user.id);
});

test.afterAll(async () => {
  if (createdTitlePrefixes.length > 0) {
    const assessments = await prisma.assessment.findMany({
      where: {
        title: { in: createdTitlePrefixes },
      },
      include: {
        submissions: { select: { storageKey: true } },
      },
    });

    const storageRoot = path.resolve(process.env.LOCAL_STORAGE_ROOT || './storage');
    for (const a of assessments) {
      for (const s of a.submissions) {
        await unlink(path.resolve(storageRoot, s.storageKey)).catch(() => {});
      }
    }

    await prisma.assessment.deleteMany({
      where: { id: { in: assessments.map((a) => a.id) } },
    });
  }

  await prisma.studentSequence.deleteMany({ where: { year: TEST_YEAR } });
  if (createdUserIds.length > 0) {
    await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  }
  await prisma.$disconnect();
});

test.describe('Phase 3: Assessment Submission E2E', () => {
  test('denies ADMIN access to /assessments and hides sidebar link', async ({ page }) => {
    await signIn(page, 'admin@registry.local', 'Password123!');
    await expect(page).toHaveURL(/\/$/);
    await expect(
      page
        .getByRole('navigation', { name: 'Primary sidebar navigation' })
        .getByRole('link', { name: 'Assessments' })
    ).toHaveCount(0);

    await page.goto('/assessments');
    await expect(page.getByText('403 — Access Denied')).toBeVisible();
  });

  test('supports Staff assessment creation, Student PDF/DOCX upload & resubmission, ownership check, and late flagging', async ({
    browser,
    page,
  }) => {
    const suffix = Date.now();
    const futureTitle = `E2E Future Coursework ${suffix}`;
    const pastTitle = `E2E Past Due Brief ${suffix}`;
    const otherCohortTitle = `E2E BUS-BBA Exclusive ${suffix}`;
    createdTitlePrefixes.push(futureTitle, pastTitle, otherCohortTitle);

    // 1. Staff signs in and creates CS-BSC 2025 assessments plus a BUS-BBA 2033 cohort assessment
    await signIn(page, 'staff@registry.local', 'Password123!');
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByText('Assessments Remaining')).toBeVisible();

    await page
      .getByRole('navigation', { name: 'Primary sidebar navigation' })
      .getByRole('link', { name: 'Assessments' })
      .click();
    await expect(page).toHaveURL(/\/assessments/);

    await page.getByRole('button', { name: 'Create Assessment' }).click();
    let dialog = page.getByRole('dialog');
    await dialog.getByLabel('Programme').selectOption({ label: 'CS-BSC — BSc Computer Science' });
    await dialog.getByLabel('Academic year').fill('2025');
    await dialog.getByLabel('Module code').fill('CS390');
    await dialog.getByLabel('Module name').fill('E2E Software Systems');
    await dialog.getByLabel('Assessment title').fill(futureTitle);
    await dialog.getByLabel('Submission deadline').fill('2028-05-15T23:59');
    await dialog.getByRole('button', { name: 'Create Assessment' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText(futureTitle)).toBeVisible();

    await page.getByRole('button', { name: 'Create Assessment' }).click();
    dialog = page.getByRole('dialog');
    await dialog.getByLabel('Programme').selectOption({ label: 'CS-BSC — BSc Computer Science' });
    await dialog.getByLabel('Academic year').fill('2025');
    await dialog.getByLabel('Module code').fill('CS391');
    await dialog.getByLabel('Module name').fill('E2E Distributed Topics');
    await dialog.getByLabel('Assessment title').fill(pastTitle);
    await dialog.getByLabel('Submission deadline').fill('2026-01-10T23:59');
    await dialog.getByRole('button', { name: 'Create Assessment' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText(pastTitle)).toBeVisible();

    await page.getByRole('button', { name: 'Create Assessment' }).click();
    dialog = page.getByRole('dialog');
    await dialog
      .getByLabel('Programme')
      .selectOption({ label: 'BUS-BBA — BBA Business Administration' });
    await dialog.getByLabel('Academic year').fill(String(TEST_YEAR));
    await expect(dialog.getByText('1 enrolled in cohort')).toBeVisible();
    await dialog
      .getByPlaceholder('Search student by name or ID (up to 20 matches)…')
      .fill('Other');
    await expect(
      dialog.locator('#assess-target-student option', { hasText: 'Other E2E Student' })
    ).toHaveCount(1);
    await dialog.getByLabel('Module code').fill('BUS990');
    await dialog.getByLabel('Module name').fill('Cohort Isolated Business');
    await dialog.getByLabel('Assessment title').fill(otherCohortTitle);
    await dialog.getByLabel('Submission deadline').fill('2028-06-01T23:59');
    await dialog.getByRole('button', { name: 'Create Assessment' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText(otherCohortTitle)).toBeVisible();

    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/login/);

    // 2. Demo Student (CS-BSC 2025) signs in, sees only CS-BSC 2025 assessments, NOT BUS-BBA 2033
    await signIn(page, 'student@registry.local', 'Password123!');
    await expect(page).toHaveURL(/\/$/);
    await page
      .getByRole('navigation', { name: 'Primary sidebar navigation' })
      .getByRole('link', { name: 'Assessments' })
      .click();
    await expect(page).toHaveURL(/\/assessments/);
    await expect(page.getByText(otherCohortTitle)).toHaveCount(0);

    const onTimeCard = page.locator('[class*="rounded-xl"][class*="border"]', {
      has: page.getByRole('heading', { name: futureTitle }),
    });
    await expect(onTimeCard).toBeVisible();

    await onTimeCard.getByRole('button', { name: 'Upload Submission' }).click();
    let uploadDialog = page.getByRole('dialog');
    await uploadDialog.getByLabel('Coursework file (PDF or DOCX)').setInputFiles({
      name: 'draft-v1.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF', 'utf8'),
    });
    await uploadDialog.getByRole('button', { name: 'Submit Work' }).click();
    await expect(uploadDialog).toBeHidden();

    await expect(onTimeCard.getByText('Submitted (On Time)')).toBeVisible();
    await expect(onTimeCard.getByText('draft-v1.pdf')).toBeVisible();

    // Reload to prove PostgreSQL persistence
    await page.reload();
    await expect(onTimeCard.getByText('draft-v1.pdf')).toBeVisible();

    // Pre-deadline DOCX resubmission
    await onTimeCard.getByRole('button', { name: 'Resubmit File' }).click();
    uploadDialog = page.getByRole('dialog');
    await uploadDialog.getByLabel('Coursework file (PDF or DOCX)').setInputFiles({
      name: 'final-v2.docx',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      buffer: Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00]),
    });
    await uploadDialog.getByRole('button', { name: 'Replace Submission' }).click();
    await expect(uploadDialog).toBeHidden();

    await expect(onTimeCard.getByText('final-v2.docx')).toBeVisible();
    await expect(onTimeCard.getByText('Submitted (On Time)')).toBeVisible();

    // Verify own download succeeds (200) and another student gets 403
    const downloadHref = await onTimeCard.getByRole('link', { name: 'Download' }).getAttribute('href');
    expect(downloadHref).toContain('/api/files/submissions/');

    const ownResp = await page.request.get(downloadHref!);
    expect(ownResp.status()).toBe(200);

    const otherCtx = await browser.newContext();
    await otherCtx.addCookies([
      {
        name: 'sms_session',
        value: secondStudentRawToken,
        domain: 'localhost',
        path: '/',
      },
    ]);
    const pageOrigin = new URL(page.url()).origin;
    const otherResp = await otherCtx.request.get(`${pageOrigin}${downloadHref!}`);
    expect(otherResp.status()).toBe(403);

    // Verify BUS-BBA student also gets 403 when attempting to submit to CS-BSC 2025 assessment
    const futureAssessment = await prisma.assessment.findFirstOrThrow({
      where: { title: futureTitle },
      select: { id: true },
    });
    const crossCohortUploadResp = await otherCtx.request.post(
      `${pageOrigin}/api/assessments/${futureAssessment.id}/submit`,
      {
        multipart: {
          file: {
            name: 'hack.pdf',
            mimeType: 'application/pdf',
            buffer: Buffer.from('%PDF-1.4\n%%EOF', 'utf8'),
          },
        },
      }
    );
    expect(crossCohortUploadResp.status()).toBe(403);
    await otherCtx.close();

    // 3. Past-deadline first-time submission accepted and visually flagged Late + locks resubmission
    const lateCard = page.locator('[class*="rounded-xl"][class*="border"]', {
      has: page.getByRole('heading', { name: pastTitle }),
    });
    await expect(lateCard.getByText('Past Due · Late Upload Accepted')).toBeVisible();
    await lateCard.getByRole('button', { name: 'Upload Late Submission' }).click();

    const lateDialog = page.getByRole('dialog');
    await expect(lateDialog.getByText(/visually flagged as a/i)).toBeVisible();
    await lateDialog.getByLabel('Coursework file (PDF or DOCX)').setInputFiles({
      name: 'late-essay.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4\n%%EOF', 'utf8'),
    });
    await lateDialog.getByRole('button', { name: 'Submit Late Work' }).click();
    await expect(lateDialog).toBeHidden();

    await expect(lateCard.getByText('Submitted (Late)')).toBeVisible();
    await expect(lateCard.getByText('Resubmission is locked after the submission deadline.')).toBeVisible();

    // 4. Staff verifies both submissions in /assessments table
    await page.getByRole('button', { name: 'Sign out' }).click();
    await signIn(page, 'staff@registry.local', 'Password123!');
    await page
      .getByRole('navigation', { name: 'Primary sidebar navigation' })
      .getByRole('link', { name: 'Assessments' })
      .click();

    const staffFutureCard = page.locator('[class*="rounded-xl"][class*="border"]', {
      has: page.getByRole('heading', { name: futureTitle }),
    });
    await expect(staffFutureCard.getByText('final-v2.docx')).toBeVisible();
    await expect(staffFutureCard.getByText('On Time')).toBeVisible();

    const staffLateCard = page.locator('[class*="rounded-xl"][class*="border"]', {
      has: page.getByRole('heading', { name: pastTitle }),
    });
    await expect(staffLateCard.getByText('late-essay.pdf')).toBeVisible();
    await expect(staffLateCard.getByText('Late Submission')).toBeVisible();
  });
});
