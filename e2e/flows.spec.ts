import { type Page, expect, test } from '@playwright/test';

// Run against the real data file, so assertions stay on behaviour and stable facts, not exact scores.
const box = (page: Page) => page.getByRole('combobox', { name: 'Your job' });
const verdict = (page: Page) => page.locator('.verdict h1');

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Programmer' })).toBeEnabled();
  expect(errors).toEqual([]);
});

test('type a job, read the result, open the report', async ({ page }) => {
  await box(page).fill('nurse');
  await page.getByRole('option', { name: /^Nurse/ }).first().click();
  await expect(verdict(page)).toContainText('of this job');
  await expect(page).toHaveURL(/\?job=registered-nurses/);
  await page.getByRole('button', { name: 'See the full report' }).click();
  await expect(page.getByRole('heading', { name: 'Registered Nurses: the full report' })).toBeInViewport();
  await expect(page.getByRole('heading', { name: 'Where the AI number comes from' })).toBeVisible();
  await expect(page.getByRole('heading', { name: /tasks are already going|Nothing is going yet/ })).toBeVisible();
});

for (const name of ['Programmer', 'Teacher', 'Nurse', 'Marketer', 'Accountant', 'Designer', 'Customer support', 'Lawyer']) {
  test(`example job: ${name}`, async ({ page }, info) => {
    test.skip(info.project.name === 'phone', 'the same buttons; one size is enough');
    await page.getByRole('button', { name, exact: true }).click();
    await expect(verdict(page)).toContainText('of this job');
    await page.goBack();
    await expect(page.getByRole('button', { name: 'Check' })).toBeVisible();
  });
}

test('a job left out of the lists still has a result', async ({ page }) => {
  await page.getByRole('button', { name: /Highest risk/ }).click();
  await expect(page.getByRole('dialog').getByText('Taxi Drivers')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await box(page).fill('taxi driver');
  await box(page).press('Enter');
  await expect(verdict(page)).toContainText('work robots can already do');
});

test('lists open, and lead to a result', async ({ page }) => {
  await page.getByRole('button', { name: /Safest/ }).click();
  await expect(page.getByRole('dialog').getByRole('listitem').first()).toContainText(/\d%/);
  expect(await page.getByRole('dialog').getByRole('listitem').count()).toBeGreaterThan(20);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.getByRole('button', { name: /Where to go in/ }).click();
  const rows = page.getByRole('dialog').getByRole('listitem');
  const before = await rows.first().textContent();
  await expect(page.getByRole('button', { name: 'With a degree', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'No 4-year degree', exact: true }).click();
  await expect(rows.first()).not.toHaveText(before!);
  await rows.first().getByRole('button').click();
  await expect(verdict(page)).toContainText('of this job');
});

test('compare two jobs', async ({ page }) => {
  await page.goto('/?job=lawyers');
  const other = page.getByRole('combobox', { name: 'Job to compare with' });
  await other.fill('plumber');
  await other.press('Enter');
  await expect(page.getByRole('columnheader', { name: /Plumbers/ })).toBeVisible();
  await expect(page.getByRole('row', { name: /Median pay/ })).toContainText('$');
});

test('the share picture is drawn and can be saved', async ({ page }) => {
  await page.goto('/?job=computer-programmers');
  await page.getByRole('button', { name: 'Post my result' }).click();
  const image = page.getByRole('dialog').getByRole('img');
  await expect(image).toBeVisible({ timeout: 20_000 });
  expect(await image.evaluate((i: HTMLImageElement) => [i.naturalWidth, i.naturalHeight])).toEqual([1200, 675]);
  const download = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Save picture' }).click();
  expect((await download).suggestedFilename()).toBe('my-job.png');
});

test('nothing sticks out sideways', async ({ page }) => {
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(await overflow()).toBeLessThanOrEqual(0);
  await page.goto('/?job=computer-programmers');
  await expect(verdict(page)).toBeVisible();
  expect(await overflow()).toBeLessThanOrEqual(0);
});
