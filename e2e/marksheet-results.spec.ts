import { PrismaClient } from '@prisma/client';
import { expect, test, type Page } from '@playwright/test';

const prisma = new PrismaClient();
const createdAssessmentIds: string[] = [];
let staffUserId = '';
let assessmentATitle = '';
let assessmentBTitle = '';

async function signIn(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

test.beforeAll(async () => {
  await prisma.$connect();
  const staff = await prisma.user.findUniqueOrThrow({
    where: { email: 'staff@registry.local' },
    select: { id: true },
  });
  staffUserId = staff.id;

  const demoStudent = await prisma.student.findUniqueOrThrow({
    where: { studentId: 'SMS-2025-0001' },
    select: { id: true, programmeId: true, academicYear: true },
  });

  // Ensure demo student starts unpublished/withheld for clean E2E verification
  await prisma.studentResultRelease.deleteMany({
    where: { studentId: demoStudent.id },
  });

  const ts = Date.now();
  assessmentATitle = `E2E Grading Alpha ${ts}`;
  assessmentBTitle = `E2E Grading Beta ${ts}`;

  const a1 = await prisma.assessment.create({
    data: {
      moduleCode: 'CS610',
      moduleName: 'Machine Learning',
      title: assessmentATitle,
      programmeId: demoStudent.programmeId,
      academicYear: demoStudent.academicYear,
      deadline: new Date('2027-07-01T23:59:00.000Z'),
      isOpen: true,
      createdById: staffUserId,
    },
  });
  const a2 = await prisma.assessment.create({
    data: {
      moduleCode: 'CS620',
      moduleName: 'Security Engineering',
      title: assessmentBTitle,
      programmeId: demoStudent.programmeId,
      academicYear: demoStudent.academicYear,
      deadline: new Date('2027-07-15T23:59:00.000Z'),
      isOpen: true,
      createdById: staffUserId,
    },
  });

  createdAssessmentIds.push(a1.id, a2.id);
});

test.afterAll(async () => {
  if (createdAssessmentIds.length > 0) {
    await prisma.assessment.deleteMany({
      where: { id: { in: createdAssessmentIds } },
    });
  }
  await prisma.studentResultRelease.deleteMany({
    where: { updatedById: staffUserId },
  });
  await prisma.$disconnect();
});

test.describe('Phase 4: Marksheet & Results E2E', () => {
  test('denies ADMIN access to /marksheets and hides sidebar link', async ({ page }) => {
    await signIn(page, 'admin@registry.local', 'Password123!');
    await expect(page).toHaveURL(/\/$/);
    await expect(
      page
        .getByRole('navigation', { name: 'Primary sidebar navigation' })
        .getByRole('link', { name: 'Marksheets' })
    ).toHaveCount(0);

    await page.goto('/marksheets');
    await expect(page.getByText('403 — Access Denied')).toBeVisible();
  });

  test('allows Staff to grade, keeps results hidden until Publish All, and enforces per-student Withhold', async ({
    browser,
    page,
  }) => {
    // 1. Staff signs in and grades SMS-2025-0001 across two assessments
    await signIn(page, 'staff@registry.local', 'Password123!');
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { name: 'Unpublished Marksheets' })).toBeVisible();

    await page
      .getByRole('navigation', { name: 'Primary sidebar navigation' })
      .getByRole('link', { name: 'Marksheets' })
      .click();
    await expect(page).toHaveURL(/\/marksheets/);

    const select = page.locator('#marksheet-assessment-select');
    await select.selectOption({ label: `CS610 — ${assessmentATitle} (CS-BSC · 2025)` });
    await page.getByLabel('Grade for SMS-2025-0001', { exact: true }).fill('80');
    await page.getByRole('button', { name: 'Save grade for SMS-2025-0001' }).click();
    await expect(page.getByText('Saved grade 80 (Distinction).')).toBeVisible();

    await select.selectOption({ label: `CS620 — ${assessmentBTitle} (CS-BSC · 2025)` });
    await page.getByLabel('Grade for SMS-2025-0001', { exact: true }).fill('52');
    await page.getByRole('button', { name: 'Save grade for SMS-2025-0001' }).click();
    await expect(page.getByText('Saved grade 52 (Pass).')).toBeVisible();

    // 2. Student signs in before publication and sees strictly withheld state
    const studentCtx = await browser.newContext();
    const studentPage = await studentCtx.newPage();
    await signIn(studentPage, 'student@registry.local', 'Password123!');
    await expect(studentPage).toHaveURL(/\/$/);
    await studentPage
      .getByRole('navigation', { name: 'Primary sidebar navigation' })
      .getByRole('link', { name: 'Marksheets' })
      .click();
    await expect(studentPage).toHaveURL(/\/marksheets/);

    await expect(studentPage.getByText('Results Not Yet Published')).toBeVisible();
    await expect(studentPage.getByText(assessmentATitle)).not.toBeVisible();

    // 3. Staff clicks Publish All Results -> Student reloads and sees full marksheet + classifications
    await page.getByRole('button', { name: 'Publish All Results' }).click();
    await expect(page.getByText(/Published marksheets for all/)).toBeVisible();

    await studentPage.reload();
    await expect(studentPage.getByText('Published Marksheet')).toBeVisible();
    await expect(
      studentPage.getByRole('row', { name: new RegExp(assessmentATitle) })
    ).toContainText('80');
    await expect(
      studentPage.getByRole('row', { name: new RegExp(assessmentATitle) })
    ).toContainText('Distinction');
    await expect(
      studentPage.getByRole('row', { name: new RegExp(assessmentBTitle) })
    ).toContainText('52');
    await expect(
      studentPage.getByRole('row', { name: new RegExp(assessmentBTitle) })
    ).toContainText('Pass');
    await expect(studentPage.getByText('Mean score across published assessments')).toBeVisible();

    // 4. Staff withholds specifically SMS-2025-0001 -> Student reloads and returns to withheld state
    await page.getByRole('button', { name: 'Withhold results for SMS-2025-0001' }).click();
    await expect(page.getByText('Student marksheet withheld from student portal.')).toBeVisible();

    await studentPage.reload();
    await expect(studentPage.getByText('Results Not Yet Published')).toBeVisible();
    await expect(studentPage.getByText(assessmentATitle)).not.toBeVisible();

    await studentCtx.close();
  });
});
