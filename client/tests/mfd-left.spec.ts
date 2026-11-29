import { expect, test, type Page } from '@playwright/test';
import { mockMfd } from './fixtures/mfd';

const ids = [
  'spaceship_power.v_power_toggle', 'spaceship_power.v_power_toggle_thrusters',
  'spaceship_general.v_flightready', 'seat_general.v_eject', 'spaceship_general.v_self_destruct',
];
async function setup(page: Page, unavailable = false, hold = false) {
  const state = {
    requests: [] as { id: string; phase: string; confirm: boolean }[],
    telemetry: { link: 'live', blocks: { vehicle: 0 }, vehicle: {
      className: 'ANVL Arrow', speed: 123, hydrogen: 0.75, power: [true, false],
    } as { className: string; speed: number; hydrogen: number; power: boolean[] } | null },
    failed: false, error: '', focused: true,
  };
  await mockMfd(page, state);
  await page.route('**/api/controls', route => route.fulfill({ json: {
    available: true, catalog: { maps: [{ actions: ids.filter((_, i) => !unavailable || i !== 2).map((id, i) => ({
      id, label: ['Main power', 'Engine power', 'Flight Ready', 'Ejection', 'Self-destruct'][ids.indexOf(id)], keys: unavailable && i === 0 ? null : ['f1'],
      sendable: !(unavailable && i === 1), mode: hold ? 'hold' : 'press', plan: { holdMs: 650, taps: 1 },
    })) }] },
  } }));
  await page.goto('/#mandos');
  return state;
}

test('left systems operate in Ship and Combat and keep observed power separate from input delivery', async ({ page }) => {
  const state = await setup(page);
  const left = page.getByRole('region', { name: 'Power', exact: true }).or(page.getByRole('complementary', { name: 'Ship systems' }));
  const engines = left.getByRole('button', { name: /^Toggle power: Engines/ });
  await expect(engines).toHaveAccessibleName('Toggle power: Engines · Unpowered');
  for (const label of ['Main power', 'Toggle power: Engines · Unpowered', 'Flight Ready']) {
    await left.getByRole('button', { name: label, exact: true }).click();
  }
  await expect.poll(() => state.requests).toEqual(ids.slice(0, 3).map(id => ({ id, phase: 'tap', confirm: false })));
  await expect(engines).toHaveAccessibleName('Toggle power: Engines · Unpowered');
  await expect(page.getByRole('status')).toContainText('Input sent');
  await expect(page.getByRole('button', { name: 'Ejection: lift the cover' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Self-destruct: lift the cover' })).toBeVisible();
  await page.getByRole('tab', { name: 'Combat', exact: true }).click();
  await expect(left.getByRole('button', { name: 'Flight Ready', exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Ship summary' })).toContainText('ANVL Arrow');
  await expect(page.getByRole('navigation', { name: 'Sections' }).getByRole('button')).toHaveCount(10);
  await expect(page.locator('.app')).toHaveAttribute('data-theme', 'Anvil');
  for (const button of await left.getByRole('button').all()) {
    const box = await button.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(48);
    expect(box!.y + box!.height).toBeLessThanOrEqual(720);
    await button.click({ trial: true });
  }
});

test('startup presents a vertical Engine beside Power, a wide Flight Ready and paired emergencies', async ({ page }) => {
  await setup(page);
  await page.getByRole('tab', { name: 'Combat', exact: true }).click();
  const left = page.getByRole('complementary', { name: 'Ship systems' });
  await expect(left.getByRole('heading', { name: 'Ship Startup' })).toBeVisible();
  const engine = left.getByRole('button', { name: 'Engine power', exact: true });
  const power = left.getByRole('button', { name: 'Main power', exact: true });
  const ready = left.getByRole('button', { name: 'Flight Ready', exact: true });
  const eject = left.getByRole('button', { name: 'Ejection: lift the cover' });
  const destruct = left.getByRole('button', { name: 'Self-destruct: lift the cover' });
  const [e, p, r, x, d] = await Promise.all([engine, power, ready, eject, destruct].map(b => b.boundingBox()));
  expect(e!.height).toBeGreaterThan(e!.width);
  expect(e!.x + e!.width).toBeLessThan(p!.x);
  expect(Math.abs(e!.y - p!.y)).toBeLessThan(2);
  expect(r!.y).toBeGreaterThan(e!.y + e!.height);
  expect(r!.width).toBeGreaterThan(p!.width);
  expect(x!.y).toBeGreaterThan(r!.y + r!.height);
  expect(Math.abs(x!.y - d!.y)).toBeLessThan(2);
  for (const button of [engine, power, ready, eject, destruct]) {
    const box = (await button.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(48);
    expect(box.height).toBeGreaterThanOrEqual(48);
  }
  await page.keyboard.press('Tab');
  await engine.focus();
  await expect(engine).toBeFocused();
  expect(await engine.evaluate(el => getComputedStyle(el).outlineStyle)).not.toBe('none');
});

test('covers require 1.5 seconds, cancel safely and send only the confirmed native emergency', async ({ page }) => {
  const state = await setup(page);
  const left = page.getByRole('region', { name: 'Emergency', exact: true });
  for (const [label, id] of [['Ejection', ids[3]!], ['Self-destruct', ids[4]!]]) {
    await left.getByRole('button', { name: `${label}: lift the cover`, exact: true }).click();
    const action = left.getByRole('button', { name: `${label}, Hold 1.5 s`, exact: true });
    await action.dispatchEvent('pointerdown');
    await page.waitForTimeout(300);
    await action.dispatchEvent('pointerup');
    await page.waitForTimeout(1300);
    expect(state.requests).toEqual([]);
    await action.dispatchEvent('pointerdown');
    await left.getByRole('button', { name: `${label}: close the cover` }).click();
    await page.waitForTimeout(1600);
    expect(state.requests).toEqual([]);
    await left.getByRole('button', { name: `${label}: lift the cover` }).click();
    await action.dispatchEvent('pointerdown');
    await page.waitForTimeout(1200);
    expect(state.requests).toEqual([]);
    await expect.poll(() => state.requests).toEqual([{ id, phase: 'tap', confirm: true }]);
    await action.dispatchEvent('pointerup');
    await page.waitForTimeout(200);
    expect(state.requests).toHaveLength(1);
    state.requests.length = 0;
    await left.getByRole('button', { name: `${label}: close the cover` }).click();
  }
});

test('mode and section changes cancel confirmation and release held startup input', async ({ page }) => {
  const state = await setup(page, false, true);
  const left = page;
  for (const target of ['Combat', 'Archive']) {
    await left.getByRole('button', { name: 'Ejection: lift the cover' }).click();
    await left.getByRole('button', { name: 'Ejection, Hold 1.5 s' }).dispatchEvent('pointerdown');
    const startup = target === 'Combat' ? page.getByRole('region', { name: 'Power', exact: true }) : page.getByRole('complementary', { name: 'Ship systems' });
    await startup.getByRole('button', { name: target === 'Combat' ? 'Toggle power: Engines · Unpowered, While held' : 'Engine power, While held' }).dispatchEvent('pointerdown');
    await expect.poll(() => state.requests.length).toBe(1);
    if (target === 'Combat') await page.getByRole('tab', { name: target, exact: true }).click();
    else await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: target, exact: true }).click();
    await expect.poll(() => state.requests).toEqual([
      { id: ids[1], phase: 'down', confirm: false },
      { id: ids[1], phase: 'up', confirm: false },
    ]);
    await page.waitForTimeout(1600);
    expect(state.requests).toHaveLength(2);
    state.requests.length = 0;
  }
});

test('bindings retain positions and reasons, and focus rejection is shown independently of observations', async ({ page }) => {
  const state = await setup(page, true);
  const left = page.getByRole('region', { name: 'Power', exact: true });
  for (const name of ['Main power, Unbound', 'Toggle power: Engines · Unpowered, Mouse only', 'Flight Ready, Unavailable']) {
    await expect(left.getByRole('button', { name, exact: true })).toBeDisabled();
  }
  expect(state.requests).toEqual([]);
  state.focused = false;
  state.error = 'Star Citizen is not focused';
  await expect(page.getByText('Game not focused', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Ejection: lift the cover' }).click();
  await page.getByRole('button', { name: 'Ejection, Hold 1.5 s' }).dispatchEvent('pointerdown');
  await expect(page.getByRole('status')).toContainText('Star Citizen is not focused');
  await expect(left.getByRole('button', { name: /^Toggle power: Engines/ })).toHaveAccessibleName(/Unpowered/);
});

test('missing, partial, outdated and recovered telemetry never invent power or disable startup', async ({ page }) => {
  const state = await setup(page);
  const engines = page.getByRole('button', { name: /^Toggle power: Engines/ });
  await expect(engines).toHaveAccessibleName(/Unpowered/);
  state.failed = true;
  await expect(engines).toHaveAccessibleName(/Unpowered · Stale reading/);
  await page.getByRole('button', { name: 'Flight Ready', exact: true }).click();
  await expect.poll(() => state.requests.length).toBe(1);
  state.failed = false;
  state.telemetry.vehicle = null;
  await expect(engines).toHaveAccessibleName(/No data/);
  state.telemetry.vehicle = { className: 'ANVL Arrow', speed: 20, hydrogen: 0.4, power: [false] };
  await expect(engines).toHaveAccessibleName(/No data/);
  state.telemetry.vehicle.power = [true, true];
  await expect(engines).toHaveAccessibleName('Toggle power: Engines · Powered');
});

test('keyboard startup and cancelled emergencies preserve observations even after send errors', async ({ page }) => {
  const state = await setup(page);
  await page.getByRole('tab', { name: 'Combat', exact: true }).click();
  const left = page.getByRole('complementary', { name: 'Ship systems' });
  state.error = 'Input delivery failed';
  const engine = left.getByRole('button', { name: 'Engine power', exact: true });
  await engine.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status')).toContainText('Input delivery failed');
  await expect(page.getByRole('region', { name: 'Engine power', exact: true })).toContainText('Unpowered');
  expect(state.requests).toEqual([{ id: ids[1], phase: 'tap', confirm: false }]);
  state.requests.length = 0;
  await left.getByRole('button', { name: 'Ejection: lift the cover' }).press('Enter');
  const eject = left.getByRole('button', { name: 'Ejection, Hold 1.5 s' });
  await eject.focus();
  await page.keyboard.down(' ');
  await page.keyboard.press('Escape');
  await page.keyboard.up(' ');
  await page.waitForTimeout(1600);
  expect(state.requests).toEqual([]);
});

for (const theme of ['Anvil', 'RSI']) {
  test(`startup visual review in ${theme}`, async ({ page }, testInfo) => {
    await setup(page);
    await page.route('**/api/settings', route => route.fulfill({ json: { lang: 'en', theme } }));
    await page.route('**/api/stream', route => route.fulfill({ contentType: 'text/event-stream', body: `event: settings\ndata: {"lang":"en","theme":"${theme}"}\n\n` }));
    await page.reload();
    await page.getByRole('tab', { name: 'Combat', exact: true }).click();
    await expect(page.locator('.app')).toHaveAttribute('data-theme', theme);
    const left = page.getByRole('complementary', { name: 'Ship systems' });
    await expect(left.getByRole('heading', { name: 'Ship Startup' })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath(`startup-${theme}.png`) });
    await left.getByRole('button', { name: 'Ejection: lift the cover' }).click();
    await left.getByRole('button', { name: 'Self-destruct: lift the cover' }).click();
    for (const button of await left.getByRole('button').all()) {
      const box = (await button.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(48);
      expect(box.y + box.height).toBeLessThanOrEqual(720);
      await button.click({ trial: true });
    }
    await page.screenshot({ path: testInfo.outputPath(`startup-${theme}-open.png`) });
    await page.setViewportSize({ width: 1707, height: 720 });
    for (const button of await left.getByRole('button').all()) {
      const box = (await button.boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(48);
      expect(box.height).toBeGreaterThanOrEqual(48);
      expect(box.y + box.height).toBeLessThanOrEqual(720);
      await button.click({ trial: true });
    }
    await page.screenshot({ path: testInfo.outputPath(`startup-${theme}-1707-open.png`) });
  });
}
