import { expect, test } from '@playwright/test';
import { controlsFixture, holdId } from './mandos-fixture';
import { snapshot } from './edge-fixture';
import { telemetry } from './telemetry-fixture';

test.use({ viewport: { width: 2560, height: 720 } });

for (const change of ['ship', 'session'] as const) {
  test(`${change} from the log cancels holds and arming without resetting MFD selection`, async ({ page }) => {
    const sent = await controlsFixture(page);
    await page.clock.install();
    await page.goto('/#mandos');
    await expect(page.getByRole('img', { name: 'Game ready' })).toBeVisible();
    await page.getByRole('navigation', { name: 'Ship MFD pages' }).getByRole('button', { name: 'Salvage' }).click();
    await page.getByRole('button', { name: 'Next settings' }).click();
    await page.getByRole('button', { name: 'Ejection: lift the cover' }).click();
    await page.getByRole('button', { name: 'Ejection, Hold 1.5 s', exact: true }).dispatchEvent('pointerdown');
    await page.getByRole('button', { name: 'Increase Engines, While held', exact: true }).dispatchEvent('pointerdown');
    await expect.poll(() => sent.map(x => x.phase)).toEqual(['down']);
    const next = structuredClone(snapshot);
    if (change === 'ship') next.state!.ship!.name = 'Other log ship';
    else next.state!.sessionKey = 'other-session';
    await page.evaluate(next => window.dispatchEvent(new CustomEvent('fixture-state', { detail: next })), next);
    await expect.poll(() => sent).toEqual(['down', 'up'].map(phase => ({ id: holdId, phase, confirm: false })));
    await page.clock.runFor(2000);
    expect(sent).toHaveLength(2);
    await expect(page.getByRole('heading', { name: 'Salvage', exact: true })).toBeVisible();
    await expect(page.getByText('2 / 2', { exact: true })).toBeVisible();
    // Existing policy: log/focus cancellation disarms, local navigation closes covers.
    await expect(page.getByRole('button', { name: 'Ejection: close the cover' })).toBeVisible();
  });
}

test('a cancelled interaction cannot publish a late delivery result into the current console', async ({ page }) => {
  await controlsFixture(page);
  let finish!: () => void;
  const pending = new Promise<void>(resolve => { finish = resolve; });
  let received = false;
  await page.route('**/api/controls/send', async route => {
    received = true;
    await pending;
    await route.fulfill({ json: { ok: false, message: 'Old interaction failed' } });
  });
  await page.goto('/#mandos');
  await expect(page.getByRole('img', { name: 'Game ready' })).toBeVisible();
  await page.getByRole('button', { name: 'ATC', exact: true }).click();
  await expect.poll(() => received).toBe(true);
  await page.getByRole('tab', { name: 'Assists' }).click();
  const response = page.waitForResponse('**/api/controls/send');
  finish();
  await (await response).finished();
  await page.getByRole('tab', { name: 'Operations' }).click();
  await expect(page.getByRole('button', { name: 'ATC', exact: true })).toBeVisible();
  await expect(page.getByRole('alert', { name: 'Notice' })).toHaveCount(0);
});

test('pointer cancellation releases a pending down and ignores its late failure', async ({ page }) => {
  await controlsFixture(page);
  const phases: string[] = [];
  let finish!: () => void;
  const pending = new Promise<void>(resolve => { finish = resolve; });
  await page.route('**/api/controls/send', async route => {
    const { phase } = route.request().postDataJSON();
    phases.push(phase);
    if (phase === 'down') await pending;
    await route.fulfill({ json: phase === 'down' ? { ok: false, message: 'Old hold failed' } : { ok: true } });
  });
  await page.goto('/#mandos');
  await expect(page.getByRole('img', { name: 'Game ready' })).toBeVisible();
  const hold = page.getByRole('button', { name: 'Increase Engines, While held', exact: true });
  await hold.dispatchEvent('pointerdown');
  await expect.poll(() => phases).toEqual(['down']);
  await hold.dispatchEvent('pointercancel');
  finish();
  await expect.poll(() => phases).toEqual(['down', 'up']);
  await expect(page.getByRole('alert', { name: 'Notice' })).toHaveCount(0);
});

test('a previous ejection reply cannot replace the timer of a newly armed cover', async ({ page }) => {
  await controlsFixture(page);
  let finish!: () => void;
  const delayed = new Promise<void>(resolve => { finish = resolve; });
  let deliveries = 0;
  await page.route('**/api/controls/send', async route => {
    deliveries++;
    await delayed;
    await route.fulfill({ json: { ok: false, message: 'First ejection failed' } });
  });
  await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') });
  await page.goto('/#mandos');
  await expect(page.getByRole('img', { name: 'Game ready' })).toBeVisible();
  await page.getByRole('button', { name: 'Ejection: lift the cover' }).click();
  const eject = page.getByRole('button', { name: 'Ejection, Hold 1.5 s', exact: true });
  await page.clock.pauseAt(new Date('2026-01-01T12:01:00Z'));
  await eject.dispatchEvent('pointerdown');
  await page.clock.runFor(1501);
  await expect.poll(() => deliveries).toBe(1);
  await eject.dispatchEvent('pointerup');
  await eject.dispatchEvent('pointerdown');
  const reply = page.waitForResponse('**/api/controls/send');
  finish();
  await (await reply).finished();
  await page.clock.runFor(10);
  await expect(page.getByText('Ejection: First ejection failed')).toHaveCount(0);
  await eject.dispatchEvent('pointercancel');
  await page.clock.runFor(2000);
  expect(deliveries).toBe(1);
});

test('a telemetry-only vehicle change does not replace the log cancellation context', async ({ page }) => {
  const sent = await controlsFixture(page);
  const observed = telemetry();
  observed.vehicle!.className = 'Initial telemetry ship';
  await page.route('**/api/telemetry', route => route.fulfill({ json: observed }));
  await page.goto('/#mandos');
  await expect(page.getByRole('img', { name: 'Game ready' })).toBeVisible();
  await expect(page.getByText('Initial telemetry ship', { exact: true })).toBeVisible();
  const hold = page.getByRole('button', { name: 'Increase Engines, While held', exact: true });
  await hold.dispatchEvent('pointerdown');
  await expect.poll(() => sent.map(x => x.phase)).toEqual(['down']);
  observed.vehicle!.className = 'Replacement telemetry ship';
  await expect(page.getByText('Replacement telemetry ship', { exact: true })).toBeVisible();
  expect(sent.map(x => x.phase)).toEqual(['down']);
  await hold.dispatchEvent('pointerup');
  await expect.poll(() => sent.map(x => x.phase)).toEqual(['down', 'up']);
});
