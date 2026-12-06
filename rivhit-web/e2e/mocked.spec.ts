import { expect, test, type Page } from '@playwright/test';
import { CLOCK_IN_AT, MockApi } from './mockApi';

// Real UI in real Chrome; /api is answered by MockApi. Runs in both the desktop and the mobile project.

let api: MockApi;

test.beforeEach(async ({ page }) => {
  api = new MockApi();
  await api.install(page);
});

const clockIn = (page: Page) => page.getByRole('button', { name: 'Clock In', exact: true });
const clockOut = (page: Page) => page.getByRole('button', { name: 'Clock Out', exact: true });
const statusHeading = (page: Page) => page.getByRole('heading', { level: 1 });

test('clock in then clock out, with the server times shown', async ({ page }) => {
  await page.goto('/');
  await expect(statusHeading(page)).toHaveText('Ready to start');
  await expect(clockOut(page)).toBeDisabled();

  await clockIn(page).click();
  await expect(page.getByText('Clocked in at 08:02:14 CET')).toBeVisible();
  await expect(statusHeading(page)).toHaveText("You're clocked in");
  await expect(page.getByText('08:02:14', { exact: true })).toBeVisible();
  await expect(page.getByText('Europe/Zurich · CET (UTC+1)')).toBeVisible();

  await clockOut(page).click();
  await expect(page.getByText('Clocked out at 17:08:40 CET')).toBeVisible();
  await expect(statusHeading(page)).toHaveText('Shift complete');

  // The client never sends a time: both POSTs have no body.
  expect(api.requests.filter((request) => request.startsWith('POST'))).toEqual(['POST clock-in', 'POST clock-out']);
});

test('409 on Clock In shows the existing shift after a status refresh', async ({ page }) => {
  api.overrides.set('POST clock-in', () => {
    api.shifts.set(1, { attendanceId: 5, clockInAt: CLOCK_IN_AT }); // clocked in from another device
    return { status: 409, body: { attendanceId: 5, status: 30, clockInAt: CLOCK_IN_AT, clockOutAt: null } };
  });
  await page.goto('/');
  await clockIn(page).click();

  await expect(page.getByText("You're already clocked in.")).toBeVisible();
  await expect(clockIn(page)).toBeDisabled();
  await expect(clockOut(page)).toBeEnabled();
});

test('503 says nothing was recorded and offers a manual retry', async ({ page }) => {
  let failures = 1;
  api.overrides.set('POST clock-in', () =>
    failures-- > 0 ? { status: 503, body: { title: 'Time service unavailable', status: 503 } } : undefined,
  );
  await page.goto('/');
  await clockIn(page).click();

  await expect(page.getByText('The official time service is unavailable.')).toBeVisible();
  await expect(page.getByText('Nothing was recorded.')).toBeVisible();

  await page.getByRole('button', { name: 'Retry Clock In' }).click();
  await expect(page.getByText('Clocked in at 08:02:14 CET')).toBeVisible();
});

test('no response: only "Refresh status" is offered until the server answers', async ({ page }) => {
  api.overrides.set('POST clock-in', () => 'abort');
  await page.goto('/');
  await clockIn(page).click();

  await expect(page.getByText('Your request may or may not have been recorded.')).toBeVisible();
  await expect(clockIn(page)).toBeDisabled();
  await expect(clockOut(page)).toBeDisabled();

  await page.getByRole('button', { name: 'Refresh status' }).click();
  await expect(statusHeading(page)).toHaveText('Ready to start');
  await expect(clockIn(page)).toBeEnabled();
});

test('403 shows no access and hides the history', async ({ page }) => {
  api.overrides.set('POST clock-in', () => ({ status: 403 }));
  await page.goto('/');
  await clockIn(page).click();

  await expect(page.getByText("You don't have access to Zurich Demo AG.")).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Recent attendance' })).toHaveCount(0);
});

test('switching company reloads status and history for the new company', async ({ page }) => {
  api.shifts.set(1, { attendanceId: 5, clockInAt: CLOCK_IN_AT });
  await page.goto('/');
  await expect(statusHeading(page)).toHaveText("You're clocked in");

  await page.getByRole('combobox', { name: 'Company' }).selectOption({ label: 'Alpine Demo GmbH' });

  await expect(statusHeading(page)).toHaveText('Ready to start');
  await expect(page.getByText('No open shift at Alpine Demo GmbH.')).toBeVisible();
  expect(api.requests).toContain('GET current');
  expect(api.requests.some((request) => request.startsWith('GET history?page=1'))).toBe(true);
});

test('history pages with Previous / Next', async ({ page }) => {
  api.historyTotal = 23;
  await page.goto('/');
  await expect(page.getByText('Page 1 of 3')).toBeVisible();

  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByText('Page 2 of 3')).toBeVisible();
  await page.getByRole('button', { name: 'Previous' }).click();
  await expect(page.getByText('Page 1 of 3')).toBeVisible();
});

test('signing in, then a 401 on the next request returns to sign-in with a notice', async ({ page }) => {
  api.signedIn = false;
  await page.goto('/');
  await page.getByLabel('Email').fill('daniel@example.test');
  await page.getByLabel('Password', { exact: true }).fill('fixture-value');
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(statusHeading(page)).toHaveText('Ready to start');

  api.overrides.set('POST clock-in', () => ({ status: 401 }));
  await clockIn(page).click();
  await expect(page.getByText('Your session has expired.')).toBeVisible();
});

test('layout fits the viewport without horizontal scrolling', async ({ page }) => {
  await page.goto('/');
  await expect(statusHeading(page)).toHaveText('Ready to start');

  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBe(0);

  const inBox = await clockIn(page).boundingBox();
  const outBox = await clockOut(page).boundingBox();
  expect(inBox && outBox).toBeTruthy();
  const viewport = page.viewportSize()!;
  if (viewport.width <= 640) {
    // Mobile: full-width buttons, Clock In stacked above Clock Out, at least 44px tall.
    expect(inBox!.y).toBeLessThan(outBox!.y);
    expect(inBox!.height).toBeGreaterThanOrEqual(44);
    await expect(page.getByRole('table', { name: 'Recent attendance' })).toBeHidden();
    await expect(page.getByRole('list', { name: 'Recent attendance' })).toBeVisible();
  } else {
    // Desktop: side by side, Clock In on the left.
    expect(Math.abs(inBox!.y - outBox!.y)).toBeLessThan(1);
    expect(inBox!.x).toBeLessThan(outBox!.x);
    await expect(page.getByRole('table', { name: 'Recent attendance' })).toBeVisible();
  }
});
