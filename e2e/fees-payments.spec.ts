import { EnrolmentStatus, PrismaClient, Role } from '@prisma/client';
import { expect, test, type Page } from '@playwright/test';

const prisma = new PrismaClient();
const TEST_YEAR = 2031;
const createdUserIds: string[] = [];
let e2eStudentId = '';
let busProgrammeId = '';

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
  busProgrammeId = busProg.id;

  const uniqueEmail = `e2e-fees-${Date.now()}@registry.local`;
  const created = await prisma.$transaction(async (tx) => {
    const seq = await tx.studentSequence.upsert({
      where: { year: TEST_YEAR },
      update: { lastValue: { increment: 1 } },
      create: { year: TEST_YEAR, lastValue: 1 },
    });
    const studentCode = `SMS-${TEST_YEAR}-${String(seq.lastValue).padStart(4, '0')}`;

    const user = await tx.user.create({
      data: {
        email: uniqueEmail,
        name: 'E2E Katherine Fees',
        role: Role.STUDENT,
        isActive: true,
      },
    });

    const student = await tx.student.create({
      data: {
        studentId: studentCode,
        userId: user.id,
        fullName: 'E2E Katherine Fees',
        email: uniqueEmail,
        dateOfBirth: new Date('2003-08-26T00:00:00.000Z'),
        programmeId: busProgrammeId,
        academicYear: TEST_YEAR,
        status: EnrolmentStatus.ENROLLED,
      },
    });

    return { userId: user.id, studentId: student.studentId };
  });

  createdUserIds.push(created.userId);
  e2eStudentId = created.studentId;
});

test.afterAll(async () => {
  if (createdUserIds.length > 0) {
    await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  }
  await prisma.programmeFee.deleteMany({
    where: { academicYear: TEST_YEAR, programmeId: busProgrammeId },
  });
  await prisma.studentSequence.deleteMany({ where: { year: TEST_YEAR } });
  await prisma.$disconnect();
});

test.describe('Phase 2 & Change Phase 2: Separate Fees & Payments E2E', () => {
  test('restricts /fees and /payments and hides overdue financial alerts from STAFF and STUDENT', async ({
    page,
  }) => {
    await signIn(page, 'student@registry.local', 'Password123!');
    await expect(page).toHaveURL(/\/$/);
    const studentNav = page.getByRole('navigation', { name: 'Primary sidebar navigation' });
    await expect(studentNav.getByRole('link', { name: 'Fees', exact: true })).toHaveCount(0);
    await expect(studentNav.getByRole('link', { name: 'Payments', exact: true })).toHaveCount(0);
    await expect(page.getByText(/Overdue Balances/)).toHaveCount(0);

    await page.goto('/fees');
    await expect(page.getByText('403 — Access Denied')).toBeVisible();
    await page.goto('/payments');
    await expect(page.getByText('403 — Access Denied')).toBeVisible();
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/login/);

    await signIn(page, 'staff@registry.local', 'Password123!');
    await expect(page).toHaveURL(/\/$/);
    const staffNav = page.getByRole('navigation', { name: 'Primary sidebar navigation' });
    await expect(staffNav.getByRole('link', { name: 'Fees', exact: true })).toHaveCount(0);
    await expect(staffNav.getByRole('link', { name: 'Payments', exact: true })).toHaveCount(0);
    await expect(page.getByText(/Overdue Balances/)).toHaveCount(0);

    await page.goto('/fees');
    await expect(page.getByText('403 — Access Denied')).toBeVisible();
    await page.goto('/payments');
    await expect(page.getByText('403 — Access Denied')).toBeVisible();
  });

  test('allows ADMIN to configure & assign fees on /fees, flag overdue on /, and record payments + view ledger on /payments', async ({
    page,
  }) => {
    const ts = Date.now();
    const ref1 = `E2E-PAY-${ts}-1`;
    const ref2 = `E2E-PAY-${ts}-2`;

    await signIn(page, 'admin@registry.local', 'Password123!');
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByText('Fees Remaining', { exact: true })).toBeVisible();

    await page
      .getByRole('navigation', { name: 'Primary sidebar navigation' })
      .getByRole('link', { name: 'Fees', exact: true })
      .click();
    await expect(page).toHaveURL(/\/fees/);

    // 1. Configure BUS-BBA fee + past due date on /fees (only programme fee table, no payment portion)
    await expect(page.getByRole('button', { name: /Record Payment/ })).toHaveCount(0);
    await expect(page.getByRole('region', { name: 'Recent payment transactions' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Configure Programme Fee' }).click();
    const feeDialog = page.getByRole('dialog');
    const progSelect = feeDialog.getByLabel('Programme');
    await progSelect.selectOption(busProgrammeId);
    await feeDialog.getByLabel('Academic year').fill(String(TEST_YEAR));
    await feeDialog.getByLabel('Fee amount (USD)').fill('2000.00');
    await feeDialog.getByLabel('Payment due date').fill('2026-01-15');
    await feeDialog.getByRole('button', { name: 'Save Programme Fee' }).click();
    await expect(feeDialog).toBeHidden();
    await expect(
      page.getByRole('row', { name: new RegExp(`BUS-BBA.*${TEST_YEAR}`) })
    ).toBeVisible();

    // 2. Open /payments, search E2E student, assign fee, verify OVERDUE status
    await page
      .getByRole('navigation', { name: 'Primary sidebar navigation' })
      .getByRole('link', { name: 'Payments', exact: true })
      .click();
    await expect(page).toHaveURL(/\/payments/);

    const paymentSearchInput = page.getByLabel(
      'Search payments by student name, Student ID, or reference'
    );
    await paymentSearchInput.fill(e2eStudentId);
    await page.getByRole('button', { name: 'Search' }).click();

    const studentAssignRow = page
      .getByRole('region', { name: /Showing .* students/ })
      .getByRole('row', { name: new RegExp(e2eStudentId) });
    await expect(studentAssignRow).toBeVisible();
    await studentAssignRow.getByRole('button', { name: /Assign Fee/ }).click();

    await expect(studentAssignRow.getByText('Overdue', { exact: true })).toBeVisible();
    await expect(studentAssignRow.getByText('$2,000.00').first()).toBeVisible();

    // 3. Verify overdue alert appears on / and links directly to /payments?query=...
    await page
      .getByRole('navigation', { name: 'Primary sidebar navigation' })
      .getByRole('link', { name: 'Overview' })
      .click();
    await expect(page).toHaveURL(/\/$/);

    const overdueRow = page
      .getByRole('region', { name: 'Overdue student fee balances' })
      .getByRole('row', { name: new RegExp(e2eStudentId) });
    await expect(overdueRow).toBeVisible();
    await expect(overdueRow.getByText('$2,000.00')).toBeVisible();
    await overdueRow.getByRole('link', { name: 'Open Ledger' }).click();
    await expect(page).toHaveURL(new RegExp(`/payments\\?query=${e2eStudentId}`));

    // 4. On /payments, record partial payment and confirm persistence + transaction history
    const ledgerRow = page
      .getByRole('region', { name: /Showing .* students/ })
      .getByRole('row', { name: new RegExp(e2eStudentId) });
    await expect(ledgerRow.getByText('Overdue', { exact: true })).toBeVisible();
    await ledgerRow.getByRole('button', { name: `Manage payments for ${e2eStudentId}` }).click();
    const payDialog = page.getByRole('dialog');
    await payDialog.getByLabel('Payment amount (USD)').fill('750.00');
    await payDialog.getByLabel('Payment date').fill('2026-02-01');
    await payDialog.getByLabel('Reference number').fill(ref1);
    await payDialog.getByLabel('Notes (optional)').fill('E2E First Installment');
    await payDialog.getByRole('button', { name: 'Record Payment' }).click();
    await expect(payDialog).toBeHidden();

    await expect(ledgerRow.getByText('$750.00')).toBeVisible();
    await expect(ledgerRow.getByText('$1,250.00')).toBeVisible();
    await expect(
      page
        .getByRole('region', { name: 'Recent payment transactions' })
        .getByRole('row', { name: new RegExp(ref1) })
    ).toBeVisible();

    await page.reload();
    await expect(ledgerRow.getByText('$750.00')).toBeVisible();
    await expect(ledgerRow.getByText('$1,250.00')).toBeVisible();

    // 5. Inspect history and pay remaining balance in full
    await ledgerRow.getByRole('button', { name: `Manage payments for ${e2eStudentId}` }).click();
    const settleDialog = page.getByRole('dialog');
    await expect(settleDialog.getByText(ref1)).toBeVisible();
    await settleDialog.getByRole('button', { name: 'Fill remaining' }).click();
    await expect(settleDialog.getByLabel('Payment amount (USD)')).toHaveValue('1250.00');
    await settleDialog.getByLabel('Reference number').fill(ref2);
    await settleDialog.getByRole('button', { name: 'Record Payment' }).click();
    await expect(settleDialog).toBeHidden();

    await expect(ledgerRow.getByText('Paid', { exact: true })).toBeVisible();
    await expect(ledgerRow.getByText('$0.00')).toBeVisible();
    await expect(
      page
        .getByRole('region', { name: 'Recent payment transactions' })
        .getByRole('row', { name: new RegExp(ref2) })
    ).toBeVisible();

    // 6. Verify overdue flag is cleared from /
    await page
      .getByRole('navigation', { name: 'Primary sidebar navigation' })
      .getByRole('link', { name: 'Overview' })
      .click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('row', { name: new RegExp(e2eStudentId) })).toHaveCount(0);
  });
});
