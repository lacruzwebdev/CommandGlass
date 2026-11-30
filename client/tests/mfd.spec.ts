import { expect, test, type Page } from '@playwright/test';
import { mockMfd } from './fixtures/mfd';
import { telemetry } from './telemetry-fixture';

const vehicle = { name: 'Test ship', className: 'ANVL Arrow', speed: 123, hydrogen: .75, power: [true, false, true, true, true, true, true, true, false] };
async function setup(page: Page) {
  const state = { telemetry: { link: 'live', blocks: { vehicle: 10 }, vehicle: vehicle as typeof vehicle | null }, reads: 0, requests: [] as unknown[] };
  await mockMfd(page, state);
  await page.goto('/#mandos');
  return state;
}

test('expired vehicle blocks retain stale values while the global link is still live', async ({ page }) => {
  const state = await setup(page);
  const engines = page.getByRole('button', { name: /^Toggle power: Engines/ });
  await expect(page.getByRole('region', { name: 'Flight instruments' })).toContainText(/123\s*m\/s/);
  state.telemetry = { link: 'live', blocks: { vehicle: 1700 }, vehicle: null };
  await expect(engines).toHaveAccessibleName(/Unpowered · Stale reading/);
  await expect(page.getByRole('region', { name: 'Flight instruments' })).toContainText(/123\s*m\/s/);
  await page.reload();
  await expect(engines).toHaveAccessibleName(/No data/);
  state.telemetry = { link: 'live', blocks: { vehicle: 0 }, vehicle: { ...vehicle, speed: 42 } };
  await expect(page.getByRole('region', { name: 'Flight instruments' })).toContainText(/42\s*m\/s/);
  await expect(engines).not.toHaveAccessibleName(/Stale/);
});

test('hung telemetry ages, retries, recovers and aborts on navigation', async ({ page }) => {
  await setup(page);
  const engines = page.getByRole('button', { name: /^Toggle power: Engines/ });
  await expect(page.getByRole('region', { name: 'Flight instruments' })).toContainText(/123\s*m\/s/);
  let reads = 0;
  await page.route('**/api/telemetry', () => { reads++; });
  await expect.poll(() => reads).toBe(1);
  await expect(engines).toHaveAccessibleName(/Stale reading/, { timeout: 1800 });
  expect(reads).toBe(1);
  await expect(page.getByRole('region', { name: 'Flight instruments' })).toContainText(/123\s*m\/s/);
  await expect.poll(() => reads).toBeGreaterThan(1);
  await page.route('**/api/telemetry', route => route.fulfill({ json: {
    link: 'live', blocks: { vehicle: 0 }, vehicle: { ...telemetry().vehicle, ...vehicle, speed: 42 },
  } }));
  await expect(page.getByRole('region', { name: 'Flight instruments' })).toContainText(/42\s*m\/s/);
  await expect(engines).not.toHaveAccessibleName(/Stale/);
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  let started = 0;
  await page.route('**/api/telemetry', async route => {
    started++;
    await pending;
    await route.fulfill({ json: { link: 'live', blocks: { vehicle: 0 }, vehicle: { ...vehicle, speed: 999 } } });
  });
  await expect.poll(() => started).toBe(1);
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Archive', exact: true }).click();
  release();
  await expect(page.getByRole('region', { name: 'Recent sessions' })).toBeVisible();
  await expect(page.getByText('999 m/s')).toHaveCount(0);
  expect(started).toBe(1);
});

test('telemetry polling pauses when hidden and stops outside Controls', async ({ page }) => {
  const state = await setup(page);
  await expect.poll(() => state.reads).toBeGreaterThan(1);
  await page.evaluate(() => Object.defineProperty(document, 'hidden', { configurable: true, value: true }));
  await page.waitForTimeout(400);
  const hiddenReads = state.reads;
  await page.waitForTimeout(750);
  expect(state.reads).toBe(hiddenReads);
  await page.evaluate(() => Object.defineProperty(document, 'hidden', { configurable: true, value: false }));
  await expect.poll(() => state.reads).toBeGreaterThan(hiddenReads);
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Now', exact: true }).click();
  await page.waitForTimeout(400);
  const stoppedReads = state.reads;
  await page.waitForTimeout(750);
  expect(state.reads).toBe(stoppedReads);
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Controls', exact: true }).click();
  await expect.poll(() => state.reads).toBeGreaterThan(stoppedReads);
});
