import { expect, test, type Page } from '@playwright/test';

async function signIn(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

test.describe('Change Phase 1: Login, Account Security & Role Dashboards E2E', () => {
  test('renders centered simplified /login without old email hint copy', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
    await expect(page.getByText(/Use your assigned Registry email/i)).toHaveCount(0);
    await expect(page.getByText(/Focused Registry workflows, enforced by role/i)).toHaveCount(0);
    await expect(page.getByLabel('Email address')).toBeVisible();
    await expect(page.getByLabel('Password', { exact: true })).toBeVisible();
  });

  test('renders /change-password inside logged-in sidebar AppShell without Back to sign in', async ({
    page,
  }) => {
    await signIn(page, 'admin@registry.local', 'Password123!');
    await expect(page).toHaveURL(/\/$/);

    const primaryNav = page.getByRole('navigation', { name: 'Primary sidebar navigation' });
    await expect(primaryNav.getByRole('link', { name: 'Account Security' })).toHaveCount(0);
    await expect(page.locator('header').getByText('ADMIN', { exact: true })).toHaveCount(0);
    await expect(page.locator('aside').getByText('ADMIN', { exact: true })).toHaveCount(0);

    await page.locator('aside').getByRole('link', { name: 'Change password' }).click();
    await expect(page).toHaveURL(/\/change-password/);

    await expect(primaryNav).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Account Security' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Back to sign in' })).toHaveCount(0);
  });

  test('renders live Admin, Staff, and Student dashboard metrics on /', async ({ page }) => {
    // 1. Admin dashboard
    await signIn(page, 'admin@registry.local', 'Password123!');
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByText(/^Role: /)).toHaveCount(0);
    await expect(page.getByRole('main').getByRole('link', { name: 'Users & Access' })).toHaveCount(0);
    await expect(page.getByText('Total Students')).toBeVisible();
    await expect(page.getByText('Overdue Balance', { exact: true })).toBeVisible();
    await expect(page.getByText('Fees Remaining', { exact: true })).toBeVisible();
    await expect(page.getByText('Awaiting Fees')).toBeVisible();
    await expect(page.getByText('Fees Remaining (Last 5)')).toBeVisible();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/login/);

    // 2. Staff dashboard
    await signIn(page, 'staff@registry.local', 'Password123!');
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('header').getByText('STAFF', { exact: true })).toHaveCount(0);
    await expect(page.locator('aside').getByText('STAFF', { exact: true })).toHaveCount(0);
    await expect(page.getByText(/^Role: /)).toHaveCount(0);
    await expect(page.getByRole('main').getByRole('link', { name: 'Assessments', exact: true })).toHaveCount(0);
    await expect(page.getByText('Assessments Remaining')).toBeVisible();
    await expect(page.getByText('Pending Grading')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Unpublished Marksheets' })).toBeVisible();
    await expect(page.getByText('Published Marksheets', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/login/);

    // 3. Student dashboard
    await signIn(page, 'student@registry.local', 'Password123!');
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByText(/^Role: /)).toHaveCount(0);
    await expect(page.getByRole('main').getByRole('link', { name: 'Assessments', exact: true })).toHaveCount(0);
    await expect(page.getByText('Due Fees')).toBeVisible();
    await expect(page.getByText('Total Courses')).toBeVisible();
    await expect(page.getByText('Upcoming Assessments', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Marksheet Status')).toBeVisible();
    await expect(page.getByText('My Tuition Fee')).toBeVisible();
  });
});
