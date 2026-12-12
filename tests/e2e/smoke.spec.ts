import { expect, test, type Page } from '@playwright/test';

/** Collect page errors and console errors (map tiles may fail offline; those are ignored). */
function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/tile|openstreetmap|Failed to load resource/i.test(m.text())) errors.push(m.text());
  });
  return errors;
}

const PAGES = [
  { path: '/', heading: 'Mission control' },
  { path: '/planner', heading: '3D Load Planner' },
  { path: '/cold-chain', heading: 'Cold Chain' },
  { path: '/green-corridor', heading: 'Green Corridor' },
  { path: '/inventory', heading: 'Inventory' },
  { path: '/learn', heading: 'Learn' },
  { path: '/settings', heading: 'Settings' },
  { path: '/about', heading: 'About LoadLens 3D' },
];

for (const p of PAGES) {
  test(`${p.path} renders without errors`, async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto(p.path);
    await expect(page.getByRole('heading', { level: 2, name: p.heading })).toBeVisible();
    await page.waitForTimeout(1500);
    expect(errors).toEqual([]);
  });
}

test('planner produces a plan and shows the 3D view', async ({ page }) => {
  await page.goto('/planner');
  await expect(page.locator('[data-plan-canvas] canvas')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText('Savings vs manual loading')).toBeVisible({ timeout: 30_000 });
});

test('full-screen button expands the 3D view', async ({ page }) => {
  await page.goto('/planner');
  await page.getByRole('button', { name: 'Full screen' }).first().click();
  await expect(page.getByRole('button', { name: 'Exit full screen' }).first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Full screen' }).first()).toBeVisible();
});

test('command bar navigates', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Control+k');
  await page.getByRole('textbox', { name: 'Command' }).fill('open inventory');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/inventory$/);
});

test('demo mode starts, advances and can be stopped', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'Demo mode' }).click();
  const tour = page.getByRole('region', { name: 'Demo tour' });
  await expect(tour).toContainText('Demo 1 / 10');
  await tour.getByRole('button', { name: 'Next' }).click();
  await tour.getByRole('button', { name: 'Next' }).click();
  await expect(page).toHaveURL(/\/planner$/);
  await expect(tour).toContainText('vaccine reefer');
  await page.keyboard.press('Escape');
  await expect(tour).toBeHidden();
  expect(errors).toEqual([]);
});

test('about page credits the developer', async ({ page }) => {
  await page.goto('/about');
  await expect(page.getByText('ARYAN KALE').first()).toBeVisible();
});
