import { expect, test, type Page } from '@playwright/test';
import { mockMfd } from './fixtures/mfd';
import { telemetry } from './telemetry-fixture';

const prefix = 'spaceship_power.v_engineering_assignment_';
const ids = ['weapons_increase', 'weapons_decrease', 'engine_increase', 'engine_decrease', 'shields_increase', 'shields_decrease', 'reset'];
const powerIds = ['weapons', 'thrusters', 'shields'].map(system => `spaceship_power.v_power_toggle_${system}`);
const vehicle = {
  name: 'Test ship', className: 'ANVL Arrow', speed: 123, hydrogen: 0.75,
  power: [true, false, true, true, true, true, true, true, false],
};

async function setup(page: Page, bindings = false, hold = false) {
  const state = {
    telemetry: { link: 'live', blocks: { vehicle: 10 }, vehicle: vehicle as typeof vehicle | null },
    failed: false, focused: true, error: '', reads: 0, requests: [] as unknown[],
  };
  await mockMfd(page, state);
  await page.route('**/api/controls', (route) => route.fulfill({ json: {
    available: true, catalog: { maps: [{ actions: [...ids.map(id => prefix + id), ...powerIds].filter((id) => !bindings || (id !== prefix + 'weapons_increase' && id !== powerIds[0])).map((id) => ({
      id, label: id, keys: bindings && (id === prefix + 'engine_increase' || id === powerIds[1]) ? null : ['f1'],
      sendable: !(bindings && (id === prefix + 'shields_increase' || id === powerIds[2])), mode: hold ? 'hold' : 'press', plan: { holdMs: 50 },
    })) }] },
  } }));
  await page.goto('/#mandos');
  return state;
}

for (const mode of ['Ship', 'Combat']) test(`action feedback does not move or resize ${mode} panels`, async ({ page }) => {
  const state = await setup(page);
  await page.getByRole('tab', { name: mode, exact: true }).click();
  await page.evaluate(() => document.fonts.ready);
  const panels = [
    mode === 'Ship' ? page.getByRole('region', { name: 'Power', exact: true }) : page.getByRole('complementary', { name: 'Ship systems' }),
    page.getByRole('region', { name: mode === 'Ship' ? 'Flight' : 'Energy MFD page', exact: true }),
    page.getByRole('button', { name: 'Increase Engines', exact: true }),
    mode === 'Ship' ? page.getByRole('region', { name: 'Ship Systems', exact: true }) : page.getByRole('complementary', { name: 'Game shortcuts' }),
    page.getByRole('navigation', { name: 'Sections' }),
  ];
  await expect(panels[2]).toBeVisible();
  const before = await Promise.all(panels.map(panel => panel.boundingBox()));
  await panels[2].click();
  await expect(page.getByRole('status')).toContainText('Input sent');
  expect(await Promise.all(panels.map(panel => panel.boundingBox()))).toEqual(before);
  state.error = 'Input could not be sent';
  await panels[2].click();
  await expect(page.getByRole('status')).toContainText(state.error);
  expect(await Promise.all(panels.map(panel => panel.boundingBox()))).toEqual(before);
  await page.getByRole('button', { name: 'Dismiss message', exact: true }).click();
  await expect(page.getByRole('status')).toHaveCount(0);
  expect(await Promise.all(panels.map(panel => panel.boundingBox()))).toEqual(before);
});

test('Energy exposes ten native actions and shares engine observations with startup', async ({ page }) => {
  const state = await setup(page);
  await page.getByRole('tab', { name: 'Combat', exact: true }).click();
  const energy = page.getByRole('region', { name: 'Energy MFD page' });
  await expect(energy.getByRole('button')).toHaveCount(10);
  for (const system of ['Weapons', 'Engines', 'Shields']) {
    await energy.getByRole('button', { name: `Increase ${system}`, exact: true }).click();
    await energy.getByRole('button', { name: `Decrease ${system}`, exact: true }).click();
  }
  await energy.getByRole('button', { name: 'Reset allocation', exact: true }).click();
  for (const name of ['Weapons power', 'Engine power', 'Shields power']) {
    await energy.getByRole('button', { name, exact: true }).click();
  }
  await expect.poll(() => state.requests).toEqual([...ids.map(id => prefix + id), ...powerIds].map(id => ({ id, phase: 'tap', confirm: false })));
  const engines = energy.getByRole('region', { name: 'Engines', exact: true });
  await expect(engines).toContainText('Unpowered');
  await page.getByRole('complementary', { name: 'Ship systems' }).getByRole('button', { name: 'Engine power', exact: true }).click();
  await expect.poll(() => state.requests.at(-1)).toEqual({ id: powerIds[1], phase: 'tap', confirm: false });
  state.error = 'Input could not be sent';
  await energy.getByRole('button', { name: 'Engine power', exact: true }).click();
  await expect(page.getByRole('status')).toContainText(state.error);
  await expect(engines).toContainText('Unpowered');
  state.telemetry.vehicle = { ...vehicle, power: Array(9).fill(true) };
  await expect(engines).toContainText('Powered');
});

test('Ship Power and Combat Energy do not change observed electrical power', async ({ page }) => {
  const state = await setup(page);
  await expect(page.getByRole('heading', { name: 'Configuration', exact: true })).toBeVisible();
  const engines = page.getByRole('button', { name: /^Toggle power: Engines/ });
  await expect(engines).toHaveAccessibleName(/Unpowered/);
  await page.getByRole('button', { name: 'Increase Engines', exact: true }).click();
  await expect.poll(() => state.requests).toEqual([{ id: prefix + 'engine_increase', phase: 'tap', confirm: false }]);
  await expect(engines).toHaveAccessibleName(/Unpowered/);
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
  await page.getByRole('tab', { name: 'Combat', exact: true }).click();
  for (const [name, reason] of [['Weapons power', 'Unavailable'], ['Engine power', 'Unbound'], ['Shields power', 'Mouse only']]) {
    const button = page.getByRole('region', { name: 'Energy MFD page' }).getByRole('button', { name: `${name}, ${reason}`, exact: true });
    await expect(button).toBeDisabled();
    await expect(button).toContainText(reason);
  }
  await page.getByRole('tab', { name: 'Ship', exact: true }).click();
  state.focused = false;
  state.error = 'Star Citizen is not focused';
  await expect(page.getByText('Game not focused', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Reset allocation', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Star Citizen is not focused');
  await expect(page.getByRole('button', { name: /^Toggle power: Engines/ })).toHaveAccessibleName(/Unpowered/);
  state.error = 'Input could not be sent';
  await page.getByRole('button', { name: 'Decrease Weapons', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Input could not be sent');
});

test('power holds release on cancellation and page navigation; keyboard sends native power', async ({ page }) => {
  const state = await setup(page, false, true);
  await page.getByRole('tab', { name: 'Combat', exact: true }).click();
  const power = page.getByRole('region', { name: 'Energy MFD page' }).getByRole('button', { name: 'Engine power, While held', exact: true });
  await power.focus();
  await page.keyboard.down('Space');
  await page.keyboard.up('Space');
  await expect.poll(() => state.requests.length).toBe(2);
  await power.dispatchEvent('pointerdown');
  await power.dispatchEvent('pointercancel');
  await expect.poll(() => state.requests.length).toBe(4);
  await power.dispatchEvent('pointerdown');
  await page.getByRole('button', { name: 'Next MFD page' }).click();
  await expect.poll(() => state.requests).toEqual(['down', 'up', 'down', 'up', 'down', 'up'].map(phase => ({ id: powerIds[1], phase, confirm: false })));
});

for (const theme of ['RSI', 'Anvil', 'Grey', 'Drake']) {
  test(`Energy composition and observations remain legible in ${theme}`, async ({ page }, testInfo) => {
    const state = await setup(page);
    await page.route('**/api/settings', route => route.fulfill({ json: { lang: 'en', theme } }));
    await page.route('**/api/stream', route => route.fulfill({ contentType: 'text/event-stream', body: `event: settings\ndata: ${JSON.stringify({ lang: 'en', theme })}\n\n` }));
    await page.reload();
    await page.getByRole('tab', { name: 'Combat', exact: true }).click();
    await expect(page.locator('.app')).toHaveAttribute('data-theme', theme);
    const energy = page.getByRole('region', { name: 'Energy MFD page' });
    const columns = await Promise.all(['Weapons', 'Engines', 'Shields'].map(name => energy.getByRole('region', { name, exact: true }).boundingBox()));
    expect(columns[0]!.width).toBeCloseTo(columns[1]!.width, 0);
    expect(columns[1]!.width).toBeCloseTo(columns[2]!.width, 0);
    const footer = (await page.getByRole('navigation', { name: 'MFD pages', exact: true }).boundingBox())!;
    expect(footer.y).toBeGreaterThanOrEqual(columns[0]!.y + columns[0]!.height);
    await page.keyboard.press('Tab');
    for (const name of ['Weapons power', 'Engine power', 'Shields power']) {
      const button = energy.getByRole('button', { name, exact: true });
      await button.focus();
      await expect(button).toBeFocused();
      await expect(button).toHaveCSS('outline-style', 'solid');
    }
    const shields = energy.getByRole('region', { name: 'Shields', exact: true });
    await expect(shields).toContainText('Generator');
    await expect(shields).toContainText('Emitter');
    await expect(shields).toContainText('Powered');
    await expect(shields).toContainText('Unpowered');
    await page.screenshot({ path: testInfo.outputPath(`energy-${theme}.png`) });
    state.telemetry.blocks.vehicle = 9000;
    await expect(shields.getByText('Outdated', { exact: true })).toHaveCount(2);
    state.telemetry = { link: 'live', blocks: { vehicle: 0 }, vehicle: null };
    await expect(shields.locator('.mfd-electrical strong')).toHaveText(['—', '—']);
  });
}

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

test('Ship and Combat release holds and close covers while retaining independent pages', async ({ page }) => {
  const state = await setup(page, false, true);
  const action = prefix + 'engine_increase';
  for (const destination of ['Combat', 'Ship']) {
    await page.getByRole('button', { name: 'Increase Engines, While held', exact: true }).dispatchEvent('pointerdown');
    await expect.poll(() => state.requests.at(-1)).toEqual({ id: action, phase: 'down', confirm: false });
    await page.getByRole('tab', { name: destination, exact: true }).click();
    await expect.poll(() => state.requests.at(-1)).toEqual({ id: action, phase: 'up', confirm: false });
    await expect(page.getByRole('region', { name: destination === 'Ship' ? 'Flight' : 'Ship summary', exact: true })).toContainText('ANVL Arrow');
    if (destination === 'Ship') await expect(page.getByRole('button', { name: /^Toggle power: Engines/ })).toHaveAccessibleName(/Unpowered/);
    else await expect(page.getByRole('region', { name: 'Engines', exact: true })).toContainText('Unpowered');
  }
  expect(state.requests).toHaveLength(4);
  await page.getByRole('navigation', { name: 'Ship MFD pages' }).getByRole('button', { name: 'Mining', exact: true }).click();
  await page.getByRole('button', { name: 'Ejection: lift the cover', exact: true }).click();
  await page.getByRole('tab', { name: 'Combat', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Energy', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ejection: lift the cover', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Previous MFD page' }).click();
  await page.getByRole('tab', { name: 'Ship', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Mining', exact: true })).toBeVisible();
  expect(state.requests).toHaveLength(4);
});

test('block age, interrupted reads and recovery keep observations honest', async ({ page }) => {
  const state = await setup(page);
  await page.getByRole('tab', { name: 'Combat', exact: true }).click();
  const summary = page.getByRole('region', { name: 'Ship summary' });
  const left = page.getByRole('complementary', { name: 'Ship systems' });
  const engines = page.getByRole('region', { name: 'Engines', exact: true });
  await expect(summary).toContainText('Live');
  await expect(left.getByRole('region', { name: 'Engine power', exact: true })).toContainText('Unpowered');
  await expect(left.getByRole('region', { name: 'Main power', exact: true })).toContainText('Powered');
  await expect(engines).toContainText('Unpowered');
  state.telemetry.blocks.vehicle = 9000;
  await expect(summary).toContainText('Outdated');
  await expect(left.getByText('Outdated', { exact: true })).toHaveCount(2);
  await expect(engines).toContainText('Outdated');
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
  state.telemetry.vehicle!.power = Array(9).fill(true);
  await expect(left.getByRole('region', { name: 'Engine power', exact: true })).toContainText('Powered');
  await expect(left.getByRole('region', { name: 'Main power', exact: true })).toContainText('Powered');
  await expect(engines.getByText('Powered', { exact: true })).toBeVisible();
  await expect(left.getByText('Outdated', { exact: true })).toHaveCount(0);
  await expect(engines.getByText('Outdated', { exact: true })).toHaveCount(0);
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
  await expect(page.getByRole('region', { name: 'Weapons', exact: true }).locator('.mfd-electrical strong')).toHaveText('—');
});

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
  // Freshness expires before the 2 s request timeout; it cannot depend on a response.
  await expect(engines).toHaveAccessibleName(/Stale reading/, { timeout: 1800 });
  expect(reads).toBe(1);
  await expect(page.getByRole('region', { name: 'Flight instruments' })).toContainText(/123\s*m\/s/);
  await expect.poll(() => reads).toBeGreaterThan(1);
  await page.route('**/api/telemetry', route => route.fulfill({ json: {
    link: 'live', blocks: { vehicle: 0 }, vehicle: { ...telemetry().vehicle, ...vehicle, speed: 42 },
  } }));
  await expect(page.getByRole('region', { name: 'Flight instruments' })).toContainText(/42\s*m\/s/);
  await expect(engines).not.toHaveAccessibleName(/Stale/);
  let started = false;
  let aborted = false;
  page.on('requestfailed', request => { if (request.url().endsWith('/api/telemetry')) aborted = true; });
  await page.route('**/api/telemetry', () => { started = true; });
  await expect.poll(() => started).toBe(true);
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Archive', exact: true }).click();
  await expect.poll(() => aborted, { timeout: 1000 }).toBe(true);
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
  for (const mode of ['Mining', 'Salvage', 'Social']) {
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
  await page.getByRole('tab', { name: 'Combat', exact: true }).click();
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

test('manual Ship and Combat stay pinned when Game.log context changes', async ({ page }) => {
  await setup(page);
  await expect(page.getByRole('tab', { name: /^On foot/ })).toHaveCount(0);
  let ship: { name: string } | null = { name: 'Game.log ship' };
  await page.route('**/api/stream', (route) => route.fulfill({
    contentType: 'text/event-stream',
    body: `retry: 100\nevent: state\ndata: ${JSON.stringify({ state: { ship } })}\n\n`,
  }));
  await expect(page.getByRole('tab', { name: /^Ship/ })).toHaveAttribute('aria-selected', 'true');
  ship = null;
  await page.waitForTimeout(500);
  await expect(page.getByRole('tab', { name: /^Ship/ })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('tab', { name: 'Combat', exact: true }).click();
  ship = { name: 'Another Game.log ship' };
  await page.waitForTimeout(500);
  await expect(page.getByRole('tab', { name: 'Combat', exact: true })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('heading', { name: 'Energy', exact: true })).toBeVisible();
});

for (const size of [{ width: 2560, height: 720 }, { width: 2048, height: 576 }, { width: 1707, height: 480 }]) {
  test(`integrated panels preserve global navigation and reachable controls at ${size.width}×${size.height}`, async ({ page }, testInfo) => {
    test.setTimeout(120000);
    const state = await setup(page);
    state.telemetry.blocks.vehicle = 9000;
    await page.setViewportSize(size);
    await expect(page.getByRole('button', { name: /^Toggle power: Engines/ })).toHaveAccessibleName(/Stale reading/);
    for (const mode of ['Combat']) {
      await page.getByRole('tab', { name: mode, exact: true }).click();
      for (const view of ['Energy', 'Flight', 'Weapons', 'HUD']) {
        if (view === 'Energy') {
          if (await page.getByRole('heading', { name: 'Configuration', exact: true }).count()) {
            await page.getByRole('button', { name: 'Next MFD page' }).click();
          }
        } else {
          if (view === 'Flight') await page.getByRole('button', { name: 'Next MFD page' }).click();
          await page.getByRole('region', { name: 'Configuration MFD page' }).getByRole('tab', { name: view, exact: true }).click();
        }
        const nav = page.getByRole('navigation', { name: 'Sections' });
        await expect(nav.getByRole('button')).toHaveCount(10);
        for (const button of await nav.getByRole('button').all()) {
          const box = (await button.boundingBox())!;
          expect(box.y).toBeGreaterThanOrEqual(0);
          expect(box.y + box.height).toBeLessThanOrEqual(size.height);
          await button.click({ trial: true, timeout: 5000 });
        }
        const summary = page.getByRole('region', { name: 'Ship summary' });
        await expect(summary).toContainText('123 m/s');
        const panels = [
          page.getByRole('complementary', { name: 'Ship systems' }),
          page.getByRole('complementary', { name: 'Game shortcuts' }),
          page.getByRole('region', { name: `${view === 'Energy' ? 'Energy' : 'Configuration'} MFD page` }),
        ];
        for (const panel of panels) {
          if (size.width === 2560) {
            expect(await panel.evaluate(el => el.scrollHeight - el.clientHeight), `${mode}/${view}: ${await panel.getAttribute('aria-label')}`).toBeLessThanOrEqual(1);
          }
          for (const button of await panel.getByRole('button').all()) {
            await button.scrollIntoViewIfNeeded();
            const box = (await button.boundingBox())!;
            expect(box.width).toBeGreaterThanOrEqual(48);
            expect(box.height).toBeGreaterThanOrEqual(48);
            expect(box.x).toBeGreaterThanOrEqual(0);
            expect(box.x + box.width).toBeLessThanOrEqual(size.width);
            expect(box.y).toBeGreaterThanOrEqual(0);
            expect(box.y + box.height).toBeLessThanOrEqual(size.height);
            expect(box.x + box.width).toBeLessThanOrEqual((await nav.boundingBox())!.x);
            if (size.width === 2560) {
              for (const text of await button.locator('span').all()) {
                expect(await text.evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
              }
            }
          }
        }
        await page.screenshot({ path: testInfo.outputPath(`${mode}-${view}.png`) });
      }
    }
  });
}

test.describe('emulated touch integration', () => {
  test.use({ hasTouch: true });
  test('touch navigation cancels a covered emergency and keeps allocation available', async ({ page }) => {
    const state = await setup(page);
    await page.getByRole('tab', { name: 'Combat', exact: true }).tap();
    await page.getByRole('button', { name: 'Ejection: lift the cover', exact: true }).tap();
    await page.getByRole('button', { name: 'Next MFD page' }).tap();
    await expect(page.getByRole('button', { name: 'Ejection: lift the cover', exact: true })).toBeVisible();
    await page.getByRole('region', { name: 'Configuration MFD page' }).getByRole('tab', { name: 'HUD', exact: true }).tap();
    await page.getByRole('tab', { name: 'Ship', exact: true }).tap();
    await page.getByRole('tab', { name: 'Combat', exact: true }).tap();
    await page.getByRole('button', { name: 'Previous MFD page' }).tap();
    await page.getByRole('button', { name: 'Increase Engines', exact: true }).tap();
    await expect.poll(() => state.requests).toEqual([{ id: prefix + 'engine_increase', phase: 'tap', confirm: false }]);
    await expect(page.getByRole('region', { name: 'Engines', exact: true })).toContainText('Unpowered');
  });
});
