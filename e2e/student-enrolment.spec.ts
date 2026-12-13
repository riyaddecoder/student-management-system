import { PrismaClient } from '@prisma/client';
import { expect, test, type Page } from '@playwright/test';

const prisma = new PrismaClient();
const createdEmails: string[] = [];

async function signIn(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

test.afterAll(async () => {
  if (createdEmails.length > 0) {
    await prisma.student.deleteMany({
      where: { email: { in: createdEmails } },
    });
    await prisma.user.deleteMany({
      where: { email: { in: createdEmails } },
    });
  }
  await prisma.$disconnect();
});

test.describe('Phase 1: Student Enrolment E2E', () => {
  test('denies STAFF and STUDENT access to /enrolment and hides sidebar link', async ({ page }) => {
    await signIn(page, 'student@registry.local', 'Password123!');
    await expect(page).toHaveURL(/\/$/);
    await expect(
      page
        .getByRole('navigation', { name: 'Primary sidebar navigation' })
        .getByRole('link', { name: 'Student Enrolment' })
    ).toHaveCount(0);

    await page.goto('/enrolment');
    await expect(page.getByText('403 — Access Denied')).toBeVisible();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/login/);

    await signIn(page, 'staff@registry.local', 'Password123!');
    await expect(page).toHaveURL(/\/$/);
    await expect(
      page
        .getByRole('navigation', { name: 'Primary sidebar navigation' })
        .getByRole('link', { name: 'Student Enrolment' })
    ).toHaveCount(0);

    await page.goto('/enrolment');
    await expect(page.getByText('403 — Access Denied')).toBeVisible();
  });

  test('allows ADMIN to enrol, auto-generate SMS-YYYY-NNNN ID, search, filter, and persist status edits', async ({
    page,
  }) => {
    const uniqueEmail = `e2e-student-${Date.now()}@registry.local`;
    createdEmails.push(uniqueEmail);

    await signIn(page, 'admin@registry.local', 'Password123!');
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByText('Phase 1 · Active')).toBeVisible();

    await page
      .getByRole('navigation', { name: 'Primary sidebar navigation' })
      .getByRole('link', { name: 'Student Enrolment' })
      .click();
    await expect(page).toHaveURL(/\/enrolment/);

    // 1. Enrol a new student via modal dialog
    await page.getByRole('button', { name: 'Enrol Student' }).click();
    const createDialog = page.getByRole('dialog');
    await createDialog.getByLabel('Full name').fill('E2E Ada Lovelace');
    await createDialog.getByLabel('Email address').fill(uniqueEmail);
    await createDialog.getByLabel('Date of birth').fill('2003-12-10');
    await createDialog.getByLabel('Academic year').fill('2026');

    const programmeSelect = createDialog.getByLabel('Programme');
    const busOptionValue = await programmeSelect
      .locator('option', { hasText: 'BUS-BBA' })
      .getAttribute('value');
    expect(busOptionValue).toBeTruthy();
    await programmeSelect.selectOption(busOptionValue!);

    await createDialog.getByRole('button', { name: 'Enrol Student' }).click();

    const idBadge = createDialog.getByTestId('enrolled-student-id');
    await expect(idBadge).toBeVisible();
    const generatedId = (await idBadge.textContent())?.trim() ?? '';
    expect(generatedId).toMatch(/^SMS-2026-\d{4}$/);

    const setupLink = await createDialog.getByTestId('enrolled-secret-value').inputValue();
    expect(setupLink).toContain('/setup?token=');

    await createDialog.getByRole('button', { name: 'Done' }).click();
    await expect(createDialog).toBeHidden();

    // 2. Search by auto-generated Student ID and filter by status
    const searchInput = page.getByLabel('Search students by name, Student ID, or email');
    await searchInput.fill(generatedId);
    await page.getByRole('button', { name: 'Search' }).click();

    await expect(page.getByRole('cell', { name: generatedId, exact: true })).toBeVisible();
    await expect(page.getByText('E2E Ada Lovelace')).toBeVisible();

    await page.getByLabel('Filter students by enrolment status').selectOption('DEFERRED');
    await expect(
      page.getByText('No students match the selected search or filter criteria.')
    ).toBeVisible();

    // 3. Reset, search again, edit status to DEFERRED, and reload to verify PostgreSQL persistence
    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect(page).toHaveURL(/\/enrolment$/);
    await searchInput.fill(generatedId);
    await page.getByRole('button', { name: 'Search' }).click();

    await page.getByRole('button', { name: `Edit ${generatedId}` }).click();
    const editDialog = page.getByRole('dialog');
    await editDialog.getByLabel('Enrolment status').selectOption('DEFERRED');
    await editDialog.getByRole('button', { name: 'Save Changes' }).click();
    await expect(editDialog).toBeHidden();

    await page.reload();
    await expect(page.getByRole('cell', { name: generatedId, exact: true })).toBeVisible();
    await expect(page.getByRole('row', { name: new RegExp(generatedId) }).getByText('Deferred')).toBeVisible();
  });
});
