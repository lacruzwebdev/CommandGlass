import { expect, test, type Page } from '@playwright/test';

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
  await page.setViewportSize({ width: 2560, height: 720 });
  await page.addInitScript(() => localStorage.setItem('cg-mandos', JSON.stringify({ mode: 'nave', auto: false })));
  await page.route('**/api/**', route => route.fulfill({ json: {} }));
  await page.route('**/api/settings', route => route.fulfill({ json: { lang: 'en', theme: 'Anvil' } }));
  await page.route('**/api/stream', route => route.fulfill({
    contentType: 'text/event-stream', body: 'retry: 100\nevent: settings\ndata: {"lang":"en","theme":"Anvil"}\n\n',
  }));
  await page.route('**/api/controls', route => route.fulfill({ json: {
    available: true, catalog: { maps: [{ actions: ids.filter((_, i) => !unavailable || i !== 2).map((id, i) => ({
      id, label: id, keys: unavailable && i === 0 ? null : ['f1'],
      sendable: !(unavailable && i === 1), mode: hold ? 'hold' : 'press', plan: { holdMs: 650, taps: 1 },
    })) }] },
  } }));
  await page.route('**/api/controls/focus', route => route.fulfill({ json: { focused: state.focused } }));
  await page.route('**/api/controls/send', route => {
    state.requests.push(route.request().postDataJSON());
    return route.fulfill({ json: state.error ? { ok: false, message: state.error } : { ok: true } });
  });
  await page.route('**/api/telemetry', route => state.failed ? route.abort() : route.fulfill({ json: state.telemetry }));
  await page.goto('/#mandos');
  return state;
}

test('left systems operate in Ship and Combat and keep observed power separate from input delivery', async ({ page }) => {
  const state = await setup(page);
  const left = page.getByRole('complementary', { name: 'Ship systems' });
  await expect(left).toContainText('Powered');
  await expect(left).toContainText('Unpowered');
  for (const label of ['Main power', 'Engine power', 'Flight Ready']) {
    await left.getByRole('button', { name: label, exact: true }).click();
  }
  await expect.poll(() => state.requests).toEqual(ids.slice(0, 3).map(id => ({ id, phase: 'tap', confirm: false })));
  await expect(left).toContainText('Unpowered');
  await expect(page.getByRole('status')).toContainText('Input sent');
  await expect(left.getByRole('button', { name: 'Ejection: lift the cover' })).toBeVisible();
  await expect(left.getByRole('button', { name: 'Self-destruct: lift the cover' })).toBeVisible();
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

test('covers require 1.5 seconds, cancel safely and send only the confirmed native emergency', async ({ page }) => {
  const state = await setup(page);
  const left = page.getByRole('complementary', { name: 'Ship systems' });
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
  const left = page.getByRole('complementary', { name: 'Ship systems' });
  for (const target of ['Combat', 'Archive']) {
    await left.getByRole('button', { name: 'Ejection: lift the cover' }).click();
    await left.getByRole('button', { name: 'Ejection, Hold 1.5 s' }).dispatchEvent('pointerdown');
    await left.getByRole('button', { name: 'Engine power, While held' }).dispatchEvent('pointerdown');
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
  const left = page.getByRole('complementary', { name: 'Ship systems' });
  for (const name of ['Main power, Unbound', 'Engine power, Mouse only', 'Flight Ready, Unavailable']) {
    await expect(left.getByRole('button', { name, exact: true })).toBeDisabled();
  }
  expect(state.requests).toEqual([]);
  state.focused = false;
  state.error = 'Star Citizen is not focused';
  await expect(page.getByText('Game not focused', { exact: true })).toBeVisible();
  await left.getByRole('button', { name: 'Ejection: lift the cover' }).click();
  await left.getByRole('button', { name: 'Ejection, Hold 1.5 s' }).dispatchEvent('pointerdown');
  await expect(page.getByRole('status')).toContainText('Star Citizen is not focused');
  await expect(left).toContainText('Powered');
});

test('missing, partial, outdated and recovered telemetry never invent power or disable startup', async ({ page }) => {
  const state = await setup(page);
  const main = page.getByRole('region', { name: 'Main power', exact: true });
  const engines = page.getByRole('region', { name: 'Engine power', exact: true });
  await expect(main).toContainText('Powered');
  state.failed = true;
  await expect(main).toContainText('Outdated');
  await expect(engines).toContainText('Unpowered');
  await page.getByRole('button', { name: 'Flight Ready', exact: true }).click();
  await expect.poll(() => state.requests.length).toBe(1);
  state.failed = false;
  state.telemetry.vehicle = null;
  await expect(main).toContainText('No data');
  await expect(engines).not.toContainText('Unpowered');
  state.telemetry.vehicle = { className: 'ANVL Arrow', speed: 20, hydrogen: 0.4, power: [false] };
  await expect(main).toContainText('Unpowered');
  await expect(engines).toContainText('No data');
  state.telemetry.vehicle.power = [true, true];
  await expect(engines).toContainText('Powered');
  await expect(engines).not.toContainText('Outdated');
});
