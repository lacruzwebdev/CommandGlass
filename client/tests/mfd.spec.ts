import { expect, test, type Page } from '@playwright/test';

const prefix = 'spaceship_power.v_engineering_assignment_';
const ids = ['weapons_increase', 'weapons_decrease', 'engine_increase', 'engine_decrease', 'shields_increase', 'shields_decrease', 'reset'];
const vehicle = {
  name: 'Test ship', className: 'ANVL Arrow', speed: 123, hydrogen: 0.75,
  power: [true, false, true, true, true, true, true, true, false],
};

async function setup(page: Page, bindings = false, hold = false) {
  const state = {
    telemetry: { link: 'live', blocks: { vehicle: 10 }, vehicle: vehicle as typeof vehicle | null },
    failed: false, focused: true, error: '', reads: 0, requests: [] as unknown[],
  };
  await page.setViewportSize({ width: 2560, height: 720 });
  await page.addInitScript(() => localStorage.setItem('cg-mandos', JSON.stringify({ mode: 'nave', auto: false })));
  await page.route('**/api/**', (route) => route.fulfill({ json: {} }));
  await page.route('**/api/settings', (route) => route.fulfill({ json: { lang: 'en', theme: 'Anvil' } }));
  await page.route('**/api/stream', (route) => route.fulfill({
    contentType: 'text/event-stream',
    body: 'retry: 100\nevent: settings\ndata: {"lang":"en","theme":"Anvil"}\n\n',
  }));
  await page.route('**/api/controls', (route) => route.fulfill({ json: {
    available: true, catalog: { maps: [{ actions: ids.filter((id) => !bindings || id !== 'weapons_increase').map((id) => ({
      id: prefix + id, label: id, keys: bindings && id === 'engine_increase' ? null : ['f1'],
      sendable: !(bindings && id === 'shields_increase'), mode: hold ? 'hold' : 'press', plan: { holdMs: 50 },
    })) }] },
  } }));
  await page.route('**/api/controls/focus', (route) => route.fulfill({ json: { focused: state.focused, foreground: 'StarCitizen.exe' } }));
  await page.route('**/api/controls/send', (route) => {
    state.requests.push(route.request().postDataJSON());
    return route.fulfill({ json: state.error ? { ok: false, reason: 'error', message: state.error } : { ok: true } });
  });
  await page.route('**/api/telemetry', (route) => {
    state.reads++;
    return state.failed ? route.abort() : route.fulfill({ json: state.telemetry });
  });
  await page.goto('/#mandos');
  return state;
}

test('Ship and Combat operate Energy without changing observed electrical power', async ({ page }) => {
  const state = await setup(page);
  await expect(page.getByRole('heading', { name: 'Energy', exact: true })).toBeVisible();
  const engines = page.getByRole('region', { name: 'Engines', exact: true });
  await expect(engines).toContainText('Unpowered');
  await page.getByRole('button', { name: 'Increase Engines', exact: true }).click();
  await expect.poll(() => state.requests).toEqual([{ id: prefix + 'engine_increase', phase: 'tap', confirm: false }]);
  await expect(engines).toContainText('Unpowered');
  await expect(page.getByRole('status')).toContainText('Input sent');
  for (const system of ['Weapons', 'Engines', 'Shields']) {
    await page.getByRole('button', { name: `Decrease ${system}`, exact: true }).click();
  }
  await page.getByRole('button', { name: 'Reset allocation', exact: true }).click();
  await expect.poll(() => state.requests.length).toBe(5);
  await page.getByRole('tab', { name: 'Combat', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Energy', exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Ship summary' })).toContainText('ANVL Arrow');
  await expect(page.getByRole('region', { name: 'Ship summary' })).toContainText('123 m/s');
  await expect(page.getByRole('region', { name: 'Ship summary' })).toContainText('75%');
  await expect(page.getByRole('navigation', { name: 'Sections' }).getByRole('button')).toHaveCount(10);
});

test('unavailable bindings keep their positions and explain why; server focus and send failures are visible', async ({ page }) => {
  const state = await setup(page, true);
  for (const [system, reason] of [['Weapons', 'Unavailable'], ['Engines', 'Unbound'], ['Shields', 'Mouse only']]) {
    const button = page.getByRole('button', { name: `Increase ${system}, ${reason}`, exact: true });
    await expect(button).toBeDisabled();
    await expect(button).toContainText(reason);
  }
  expect(state.requests).toEqual([]);
  state.focused = false;
  state.error = 'Star Citizen is not focused';
  await expect(page.getByText('Game not focused', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Reset allocation', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Star Citizen is not focused');
  await expect(page.getByRole('region', { name: 'Engines', exact: true })).toContainText('Unpowered');
  state.error = 'Input could not be sent';
  await page.getByRole('button', { name: 'Decrease Weapons', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Input could not be sent');
});

test('held allocation is released when leaving the MFD', async ({ page }) => {
  const state = await setup(page, false, true);
  await page.getByRole('button', { name: 'Increase Engines, While held', exact: true }).dispatchEvent('pointerdown');
  await expect.poll(() => state.requests).toEqual([{ id: prefix + 'engine_increase', phase: 'down', confirm: false }]);
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Archive', exact: true }).click({ timeout: 5000 });
  await expect.poll(() => state.requests).toEqual([
    { id: prefix + 'engine_increase', phase: 'down', confirm: false },
    { id: prefix + 'engine_increase', phase: 'up', confirm: false },
  ]);
});

test('block age, interrupted reads and recovery keep observations honest', async ({ page }) => {
  const state = await setup(page);
  const summary = page.getByRole('region', { name: 'Ship summary' });
  await expect(summary).toContainText('Live');
  state.telemetry.blocks.vehicle = 9000;
  await expect(summary).toContainText('Outdated');
  await expect(summary).toContainText('123 m/s');
  state.telemetry = { link: 'off', blocks: { vehicle: 0 }, vehicle: null };
  const reads = state.reads;
  await expect.poll(() => state.reads).toBeGreaterThan(reads + 1);
  await expect(summary).toContainText('Outdated');
  await expect(summary).toContainText('ANVL Arrow');
  await page.getByRole('button', { name: 'Increase Weapons', exact: true }).click();
  await expect.poll(() => state.requests.length).toBe(1);
  state.telemetry = { link: 'live', blocks: { vehicle: 0 }, vehicle: { ...vehicle, speed: 42 } };
  await expect(summary).toContainText('42 m/s');
  await expect(summary).toContainText('Live');
  state.failed = true;
  await expect(summary).toContainText('Outdated');
  await expect(summary).toContainText('42 m/s');
  state.failed = false;
  state.telemetry.vehicle = null;
  await expect(summary).toContainText('No ship data');
  await expect(summary).toContainText('No data');
  await expect(page.getByRole('region', { name: 'Engines', exact: true })).not.toContainText('Unpowered');
  state.telemetry.vehicle = { ...vehicle, power: [true] };
  await expect(summary).toContainText('Live');
  await expect(page.getByRole('region', { name: 'Weapons', exact: true })).toContainText('No data');
});

test('telemetry polling pauses when hidden and stops outside integrated modes', async ({ page }) => {
  const state = await setup(page);
  await expect.poll(() => state.reads).toBeGreaterThan(1);
  await page.evaluate(() => Object.defineProperty(document, 'hidden', { configurable: true, value: true }));
  // Allow an already dispatched read to settle before measuring the quiet interval.
  await page.waitForTimeout(400);
  const hiddenReads = state.reads;
  await page.waitForTimeout(750);
  expect(state.reads).toBe(hiddenReads);
  await page.evaluate(() => Object.defineProperty(document, 'hidden', { configurable: true, value: false }));
  await expect.poll(() => state.reads).toBeGreaterThan(hiddenReads);
  for (const mode of ['On foot', 'Mining', 'Salvage', 'Social']) {
    await page.getByRole('tab', { name: mode, exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Energy', exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Emergency: lift the cover' })).toBeVisible();
  }
  await page.waitForTimeout(400);
  const stoppedReads = state.reads;
  await page.waitForTimeout(750);
  expect(state.reads).toBe(stoppedReads);
  await page.getByRole('tab', { name: 'Ship', exact: true }).click();
  await expect.poll(() => state.reads).toBeGreaterThan(stoppedReads);
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Telemetry', exact: true }).click();
  await expect(page.getByRole('tab', { name: 'Panel', exact: true })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Debug', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Energy', exact: true })).toHaveCount(0);
});

test('the 2560×720 layout keeps touch targets and all section navigation within view', async ({ page }) => {
  await setup(page);
  await expect(page.getByRole('heading', { name: 'Energy', exact: true })).toBeVisible();
  await expect(page.locator('.app')).toHaveAttribute('data-theme', 'Anvil');
  const controls = page.getByRole('region', { name: 'Energy MFD page' }).getByRole('button');
  const navigation = page.getByRole('navigation', { name: 'Sections' }).getByRole('button');
  for (const button of [...await controls.all(), ...await navigation.all()]) {
    const box = await button.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.height).toBeGreaterThanOrEqual(48);
    expect(box!.width).toBeGreaterThanOrEqual(48);
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.y + box!.height).toBeLessThanOrEqual(720);
    expect(box!.x + box!.width).toBeLessThanOrEqual(2560);
    await button.click({ trial: true });
  }
  await expect(page.getByRole('region', { name: 'Weapons', exact: true }).getByRole('heading')).toHaveCSS('font-size', '22px');
  await expect(page.getByRole('tab', { name: 'Ship', exact: true })).toHaveCSS('font-size', '20px');
  await expect(page.getByText('Game ready', { exact: true })).toHaveCSS('font-size', '18px');
});

test('automatic mode follows Game.log context, not telemetry, and manual Combat stays pinned', async ({ page }) => {
  await setup(page);
  await page.getByRole('button', { name: 'Mode pinned by hand: tap to follow the game' }).click();
  await expect(page.getByRole('tab', { name: /^On foot/ })).toHaveAttribute('aria-selected', 'true');
  let ship: { name: string } | null = { name: 'Game.log ship' };
  await page.route('**/api/stream', (route) => route.fulfill({
    contentType: 'text/event-stream',
    body: `retry: 100\nevent: state\ndata: ${JSON.stringify({ state: { ship } })}\n\n`,
  }));
  await expect(page.getByRole('tab', { name: /^Ship/ })).toHaveAttribute('aria-selected', 'true');
  ship = null;
  await expect(page.getByRole('tab', { name: /^On foot/ })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('tab', { name: 'Combat', exact: true }).click();
  ship = { name: 'Another Game.log ship' };
  await page.waitForTimeout(500);
  await expect(page.getByRole('tab', { name: 'Combat', exact: true })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('heading', { name: 'Energy', exact: true })).toBeVisible();
});
