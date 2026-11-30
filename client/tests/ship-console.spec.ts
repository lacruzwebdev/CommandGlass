import { expect, test } from '@playwright/test';
import { mockMfd } from './fixtures/mfd';

test('Ship presents four permanent columns and native Power controls beside observed supply', async ({ page }) => {
  const state = { requests: [] as unknown[], telemetry: { link: 'live', blocks: { vehicle: 0 }, vehicle: {
    name: 'Aurora', speed: 42, heading: 90, altitude: 120, hydrogen: .5, power: Array(9).fill(false),
  } } };
  await mockMfd(page, state);
  const ids = [
    ...['weapons', 'engine', 'shields'].flatMap(system => ['increase', 'decrease'].map(direction => `spaceship_power.v_engineering_assignment_${system}_${direction}`)),
    'spaceship_power.v_engineering_assignment_reset', 'spaceship_power.v_power_toggle',
    'spaceship_power.v_power_toggle_thrusters', 'spaceship_general.v_flightready',
    'spaceship_power.v_power_toggle_weapons', 'spaceship_power.v_power_toggle_shields',
  ];
  const labels = ['Increase Weapons', 'Decrease Weapons', 'Increase Engines', 'Decrease Engines', 'Increase Shields', 'Decrease Shields',
    'Reset allocation', 'Main power', 'Toggle power: Engines · Unpowered', 'Flight Ready',
    'Toggle power: Weapons · Unpowered', 'Toggle power: Shields · Unpowered'];
  const limits = ['weapons_max', 'weapons_min', 'engine_max', 'engine_min', 'shields_max', 'shields_min']
    .map(suffix => `spaceship_power.v_engineering_assignment_${suffix}`);
  await page.route('**/api/controls', route => route.fulfill({ json: { available: true, catalog: { maps: [{ actions: [...ids, ...limits].map((id, index) => ({
    id, label: labels[index], keys: 'a', sendable: true, mode: 'tap', plan: { holdMs: 50 },
  })) }] } } }));
  await page.goto('/#mandos');
  const columns = ['Power', 'Flight', 'Ship Systems', 'MFD', 'Emergency'];
  let right = 0;
  for (const name of columns) {
    const region = page.getByRole('region', { name, exact: true });
    await expect(region).toBeVisible();
    const box = (await region.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(right);
    expect(box.y + box.height).toBeLessThanOrEqual(720);
    right = box.x + box.width;
  }
  const power = page.getByRole('region', { name: 'Power', exact: true });
  for (const label of labels) {
    const button = power.getByRole('button', { name: label, exact: true });
    const box = (await button.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(48);
    expect(box.width).toBeGreaterThanOrEqual(48);
    await button.click();
  }
  expect(state.requests).toEqual(ids.map(id => ({ id, phase: 'tap', confirm: false })));
  for (const [index, label] of labels.slice(0, 6).entries()) {
    const id = limits[index];
    const button = power.getByRole('button', { name: label, exact: true });
    await button.click({ delay: 600 });
    await expect.poll(() => state.requests.slice(ids.length)).toEqual([{ id, phase: 'tap', confirm: false }]);
    state.requests.splice(ids.length);
  }
  // A custom profile may bind only the limit, not the single step.
  await page.route('**/api/controls', route => route.fulfill({ json: { available: true, catalog: { maps: [{ actions: [
    { id: limits[0], label: 'Maximum weapons', keys: 'a', sendable: true, mode: '', plan: { holdMs: 400 } },
  ] }] } } }));
  await page.reload();
  const holdOnly = power.getByRole('button', { name: 'Increase Weapons, Hold 0.5 s' });
  await holdOnly.focus();
  await page.keyboard.down('Space');
  await expect.poll(() => state.requests.slice(ids.length)).toEqual([{ id: limits[0], phase: 'tap', confirm: false }]);
  await page.keyboard.up('Space');
  await expect(power.getByRole('button', { name: /Toggle power: Engines · Unpowered/ })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Flight instruments' })).toContainText(/42\s*m\/s/);
});

test('Ship unavailable Power remains legible and emergency covers retain native confirmation', async ({ page }) => {
  const state = { requests: [] as unknown[], telemetry: { link: 'off', blocks: { vehicle: 0 }, vehicle: null } };
  await mockMfd(page, state);
  await page.route('**/api/controls', route => route.fulfill({ json: { available: true, catalog: { maps: [{ actions: [
    { id: 'spaceship_power.v_power_toggle', label: 'Main power', keys: null, sendable: false },
    { id: 'spaceship_power.v_power_toggle_thrusters', label: 'Engine power', keys: ['mouse1'], sendable: false },
    ...['seat_general.v_eject', 'spaceship_general.v_self_destruct'].map(id => ({ id, label: id, keys: ['a'], sendable: true })),
  ].map(action => ({ ...action, mode: 'press', plan: { holdMs: 50 } })) }] } } }));
  await page.goto('/#mandos');
  const power = page.getByRole('region', { name: 'Power', exact: true });
  for (const name of ['Main power, Unbound', 'Toggle power: Engines · No data, Mouse only', 'Flight Ready, Unavailable']) {
    await expect(power.getByRole('button', { name, exact: true })).toBeDisabled();
  }
  const bottom = (await power.boundingBox())!;
  for (const button of await power.getByRole('button').all()) {
    const box = (await button.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(bottom.y + bottom.height);
  }
  await power.getByRole('button', { name: 'Main power, Unbound', exact: true }).dispatchEvent('click');
  await expect(page.getByRole('alert', { name: 'Notice' })).toContainText('no key in your profile');
  expect(state.requests).toEqual([]);
  const emergency = page.getByRole('region', { name: 'Emergency', exact: true });
  for (const [label, id] of [['Ejection', 'seat_general.v_eject'], ['Self-destruct', 'spaceship_general.v_self_destruct']]) {
    await emergency.getByRole('button', { name: `${label}: lift the cover` }).click();
    const action = emergency.getByRole('button', { name: `${label}, Hold 1.5 s`, exact: true });
    await action.dispatchEvent('pointerdown');
    await page.waitForTimeout(200);
    await action.dispatchEvent('pointerup');
    await page.waitForTimeout(1500);
    expect(state.requests).toEqual([]);
    await action.dispatchEvent('pointerdown');
    await emergency.getByRole('button', { name: `${label}: close the cover` }).click();
    await page.waitForTimeout(1600);
    expect(state.requests).toEqual([]);
    await emergency.getByRole('button', { name: `${label}: lift the cover` }).click();
    await action.dispatchEvent('pointerdown');
    await expect.poll(() => state.requests).toEqual([{ id, phase: 'tap', confirm: true }]);
    await action.dispatchEvent('pointerup');
    state.requests.length = 0;
    await emergency.getByRole('button', { name: `${label}: close the cover` }).click();
  }
});

for (const lang of ['en', 'es']) {
  test(`Ship Power fits the Edge with missing bindings in ${lang} across manufacturer themes`, async ({ page }) => {
    await mockMfd(page, { requests: [], telemetry: { link: 'off', blocks: { vehicle: 0 }, vehicle: null } });
    for (const theme of ['RSI', 'Anvil', 'Grey', 'Drake']) {
      await page.route('**/api/settings', route => route.fulfill({ json: { lang, theme } }));
      await page.route('**/api/stream', route => route.fulfill({ contentType: 'text/event-stream',
        body: `event: settings\ndata: ${JSON.stringify({ lang, theme })}\n\n` }));
      await page.goto('/#mandos');
      const power = page.getByRole('region', { name: lang === 'en' ? 'Power' : 'Energía', exact: true });
      await expect(power).toBeVisible();
      const box = (await power.boundingBox())!;
      for (const button of await power.getByRole('button').all()) {
        const rect = (await button.boundingBox())!;
        expect(rect.y + rect.height).toBeLessThanOrEqual(box.y + box.height);
        expect(rect.height).toBeGreaterThanOrEqual(48);
        expect(rect.width).toBeGreaterThanOrEqual(48);
        for (const text of await button.locator('span').all()) {
          const metrics = await text.evaluate(el => ({
            size: parseFloat(getComputedStyle(el).fontSize),
            width: el.getBoundingClientRect().width,
            scroll: el.scrollWidth, client: el.clientWidth,
          }));
          // The +/- controls retain a visually hidden accessible action name.
          if (metrics.width > 1 && await text.innerText()) {
            expect(metrics.size).toBeGreaterThanOrEqual(18);
            expect(metrics.scroll).toBeLessThanOrEqual(metrics.client + 1);
          }
        }
      }
    }
  });
}
