import { expect, test, type Page } from '@playwright/test';

// Real UI against the real API (Vite proxy → https://localhost:7131) and the development database.
//
// RIVHIT_E2E_PASSWORD  the demo users' development password, read at run time from user-secrets
//                      (see README). Never stored in the repository. Without it these tests are skipped.
// RIVHIT_E2E_WRITE=1   also run the test that records one real Clock In / Clock Out pair per demo
//                      company. Off by default so normal runs do not add rows to the database.
//
// Runs only in the desktop project, so each test touches the backend once per run.

const PASSWORD = process.env.RIVHIT_E2E_PASSWORD ?? '';
const WRITE = process.env.RIVHIT_E2E_WRITE === '1';

test.skip(PASSWORD === '', 'RIVHIT_E2E_PASSWORD is not set');
test.skip(({ viewport }) => (viewport?.width ?? 0) <= 640, 'real-API tests run once, in the desktop project');

const statusHeading = (page: Page) => page.getByRole('heading', { level: 1 });

async function signIn(page: Page, email: string) {
  await page.goto('/');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(page.getByRole('heading', { name: 'Recent attendance' })).toBeVisible();
  await expect(statusHeading(page)).toHaveText(/Ready to start|You're clocked in/);
}

test('unknown account gets the generic error', async ({ page }) => {
  // An address that does not exist, so no demo account moves towards lockout.
  await page.goto('/');
  await page.getByLabel('Email').fill('nobody@demo.example');
  await page.getByLabel('Password', { exact: true }).fill('not-the-password');
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(page.getByText('Email or password is incorrect.')).toBeVisible();
});

test('sign in, reload keeps the session, log out ends it', async ({ page }) => {
  await signIn(page, 'alice@demo.example');
  await expect(page.getByText('Zurich Demo AG').first()).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Company' })).toHaveCount(0); // one company: no selector

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Recent attendance' })).toBeVisible();

  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  const me = await page.request.get('/api/auth/me');
  expect(me.status()).toBe(401);
});

test('the server refuses another company\'s data (tenant isolation)', async ({ page }) => {
  await signIn(page, 'alice@demo.example');
  // Alice belongs only to tenant 1. The page shares the browser's auth cookie.
  const other = await page.request.get('/api/tenants/2/attendance/current');
  expect(other.status()).toBe(403);
});

test('a user with two companies can switch between them', async ({ page }) => {
  await signIn(page, 'manager@demo.example');
  const selector = page.getByRole('combobox', { name: 'Company' });
  await expect(selector.locator('option')).toHaveText(['Alpine Demo GmbH', 'Zurich Demo AG']); // API order: by name

  // The first company is selected on sign-in; switch to the other one and back.
  for (const company of ['Zurich Demo AG', 'Alpine Demo GmbH']) {
    await selector.selectOption({ label: company });
    await expect(statusHeading(page)).toHaveText(/Ready to start|You're clocked in/);
    await expect(page.getByText(new RegExp(`at ${company}`))).toBeVisible();
  }
});

for (const { email, company } of [
  { email: 'alice@demo.example', company: 'Zurich Demo AG' },
  { email: 'bob@demo.example', company: 'Alpine Demo GmbH' },
]) {
  test(`records one real Clock In / Clock Out pair at ${company}`, async ({ page }) => {
    test.skip(!WRITE, 'RIVHIT_E2E_WRITE is not 1');
    test.setTimeout(90_000);
    await signIn(page, email);
    await expect(statusHeading(page), 'expected no open shift before the test').toHaveText('Ready to start');

    await page.getByRole('button', { name: 'Clock In', exact: true }).click();
    const clockedIn = page.getByText(/^Clocked in at \d{2}:\d{2}:\d{2} CES?T$/);
    await expect(clockedIn).toBeVisible({ timeout: 30_000 });
    await expect(statusHeading(page)).toHaveText("You're clocked in");

    // The database requires clock out ≥ clock in (official time); give it a moment.
    await page.waitForTimeout(2_000);

    await page.getByRole('button', { name: 'Clock Out', exact: true }).click();
    await expect(page.getByText(/^Clocked out at \d{2}:\d{2}:\d{2} CES?T$/)).toBeVisible({ timeout: 30_000 });
    await expect(statusHeading(page)).toHaveText('Shift complete');

    const firstRow = page.getByRole('table', { name: 'Recent attendance' }).getByRole('row').nth(1);
    await expect(firstRow).toContainText('Completed');
  });
}
