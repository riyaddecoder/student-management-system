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
    await prisma.user.deleteMany({
      where: { email: { in: createdEmails } },
    });
  }
  await prisma.$disconnect();
});

test.describe('Phase 0: Core Foundation E2E', () => {
  test('redirects unauthenticated / to /login and guards /api/files and /api/health', async ({
    page,
    request,
  }) => {
    const health = await request.get('/api/health');
    expect(health.status()).toBe(200);
    expect(await health.json()).toMatchObject({ status: 'ok', db: 'connected' });

    const files = await request.get('/api/files/submissions/sample.pdf');
    expect(files.status()).toBe(401);

    await page.goto('/');
    await expect(page).toHaveURL(/\/login$/);
  });

  test('enforces per-role left-sidebar nav and access isolation for STUDENT and STAFF', async ({
    page,
  }) => {
    await signIn(page, 'student@registry.local', 'Password123!');
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('navigation', { name: 'Primary sidebar navigation' })).toBeVisible();
    await expect(
      page
        .getByRole('navigation', { name: 'Primary sidebar navigation' })
        .getByRole('link', { name: 'Account Security' })
    ).toHaveCount(0);
    await expect(page.locator('aside').getByRole('link', { name: 'Change password' })).toBeVisible();
    await expect(page.locator('header').getByText('STUDENT', { exact: true })).toHaveCount(0);
    await expect(page.locator('aside').getByText('STUDENT', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Users & Access' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Fees', exact: true })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Payments', exact: true })).toHaveCount(0);

    await page.goto('/admin/users');
    await expect(page.getByText('403 — Access Denied')).toBeVisible();
    await page.goto('/payments');
    await expect(page.getByText('403 — Access Denied')).toBeVisible();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/login/);

    await signIn(page, 'staff@registry.local', 'Password123!');
    await expect(page).toHaveURL(/\/$/);
    await page.goto('/admin/users');
    await expect(page.getByText('403 — Access Denied')).toBeVisible();
  });

  test('supports Admin invite setup link and forced temporary password change end-to-end', async ({
    browser,
    page,
  }) => {
    const uniqueEmail = `e2e-staff-${Date.now()}@registry.local`;
    createdEmails.push(uniqueEmail);

    await signIn(page, 'admin@registry.local', 'Password123!');
    await expect(page).toHaveURL(/\/$/);

    await page
      .getByRole('navigation', { name: 'Primary sidebar navigation' })
      .getByRole('link', { name: 'Users & Access' })
      .click();
    await expect(page).toHaveURL(/\/admin\/users/);

    // 1. Create Staff with one-time setup link
    await page.getByRole('button', { name: 'Add Staff / Admin' }).click();
    const createDialog = page.getByRole('dialog');
    await createDialog.getByLabel('Full name').fill('E2E Staff Member');
    await createDialog.getByLabel('Email address').fill(uniqueEmail);
    await createDialog.getByRole('button', { name: 'Create account' }).click();

    const setupInput = createDialog.getByTestId('created-secret-value');
    await expect(setupInput).toBeVisible();
    const setupUrl = await setupInput.inputValue();
    expect(setupUrl).toContain('/setup?token=');
    await createDialog.getByRole('button', { name: 'Done' }).click();

    // 2. Staff completes setup link in an isolated browser context and signs in
    const staffCtx = await browser.newContext();
    const staffPage = await staffCtx.newPage();
    await staffPage.goto(setupUrl);
    await staffPage.getByLabel('New password').fill('StaffInit123');
    await staffPage.getByLabel('Confirm password').fill('StaffInit123');
    await staffPage.getByRole('button', { name: 'Complete account setup' }).click();
    await expect(staffPage).toHaveURL(/\/login\?setup=complete/);

    await signIn(staffPage, uniqueEmail, 'StaffInit123');
    await expect(staffPage).toHaveURL(/\/$/);
    await staffCtx.close();

    // 3. Admin issues temporary password and Staff is forced to rotate it on next login
    const row = page.locator('tr', { hasText: uniqueEmail });
    await row.getByRole('button', { name: 'Temp password' }).click();
    const tempInput = page.getByTestId('action-secret-value');
    await expect(tempInput).toBeVisible();
    const tempPassword = await tempInput.inputValue();
    await page.getByRole('button', { name: 'Done' }).click();

    const rotatedCtx = await browser.newContext();
    const rotatedPage = await rotatedCtx.newPage();
    await signIn(rotatedPage, uniqueEmail, tempPassword);
    await expect(rotatedPage).toHaveURL(/\/change-password/);
    await expect(
      rotatedPage.getByRole('navigation', { name: 'Primary sidebar navigation' }).getByRole('link')
    ).toHaveCount(0);

    await rotatedPage.getByLabel('New password').fill('StaffRotated456');
    await rotatedPage.getByLabel('Confirm password').fill('StaffRotated456');
    await rotatedPage.getByRole('button', { name: 'Update password' }).click();
    await expect(rotatedPage).toHaveURL(/\/$/);
    await rotatedCtx.close();
  });
});
