import { expect, test } from '@playwright/test';
import { mockMfd } from './fixtures/mfd';

test('Systems shows ten warning lights in five columns and only the approved light controls', async ({ page }) => {
  const state = { requests: [] as unknown[], telemetry: {
    link: 'live', blocks: { vehicle: 0 },
    vehicle: { annunciators: [1, 4, 6, 1, 1, 2, 1, 1, 1, 1] },
  } };
  await mockMfd(page, state);
  const actions = [
    ['Headlights · No reading', 'lights_controller.v_lights'],
    ['Light amplification · No reading', 'seat_general.v_light_amplification_toggle'],
  ];
  await page.route('**/api/controls', route => route.fulfill({ json: { available: true, catalog: { maps: [{ actions:
    actions.map(([label, id]) => ({ id, label, keys: ['a'], sendable: true, mode: 'press', plan: { holdMs: 50 } })),
  }] } } }));
  await page.goto('/#mandos');
  const systems = page.getByRole('region', { name: 'Ship Systems', exact: true });
  await expect(systems.getByRole('heading', { name: 'Warning lights' })).toHaveCount(0);
  const lights = systems.getByRole('img');
  await expect(lights).toHaveCount(10);
  // Measure the whole grid in one frame, including during the section transition.
  const boxes = await lights.evaluateAll(nodes => nodes.map(node => {
    const { x, y } = node.getBoundingClientRect();
    return { x, y };
  }));
  expect(new Set(boxes.map(box => box.x)).size).toBe(5);
  expect(new Set(boxes.map(box => box.y)).size).toBe(2);
  await expect(systems.getByRole('tab')).toHaveCount(0);
  await expect(systems.getByRole('button')).toHaveCount(2);
  for (const [name, id] of actions) {
    await systems.getByRole('button', { name, exact: true }).click();
    await expect.poll(() => state.requests.at(-1)).toEqual({ id, phase: 'tap', confirm: false });
    await expect(systems.getByRole('button', { name, exact: true })).toBeVisible();
  }
  state.telemetry.link = 'off';
  await expect(systems).toContainText('Stale reading');
  await expect(lights).toHaveCount(10);
});

test('Power switches moved from Systems await observation and auxiliary indicators have no hover', async ({ page }) => {
  const state = { requests: [] as unknown[], telemetry: {
    link: 'live', blocks: { vehicle: 0 },
    vehicle: { power: [true, true, false, null, true, false, true, false, true] },
  } };
  await mockMfd(page, state);
  await page.route('**/api/controls', route => route.fulfill({ json: { available: true, catalog: { maps: [{ actions:
    ['weapons', 'shields'].map(name => ({ id: `spaceship_power.v_power_toggle_${name}`, label: name, keys: ['a'], sendable: true, mode: 'press', plan: { holdMs: 50 } })),
  }] } } }));
  await page.goto('/#mandos');
  const power = page.getByRole('region', { name: 'Power', exact: true });
  for (const [name, field, index] of [['Weapons', 'weapons', 2], ['Shields', 'shields', 7]] as const) {
    const button = power.getByRole('button', { name: `Toggle power: ${name} · Unpowered`, exact: true });
    await button.click();
    await expect.poll(() => state.requests.at(-1)).toEqual({ id: `spaceship_power.v_power_toggle_${field}`, phase: 'tap', confirm: false });
    await expect(button).toBeVisible();
    state.telemetry.vehicle.power[index] = true;
    await expect(power.getByRole('button', { name: `Toggle power: ${name} · Powered`, exact: true })).toBeVisible();
  }
  await expect(power.getByRole('img', { name: 'Coolers · No data', exact: true })).toBeVisible();
  await expect(power.getByRole('img', { name: 'Life support · Powered', exact: true })).toBeVisible();
  await expect(power.getByRole('img', { name: 'Radar (sensors) · Powered', exact: true })).toBeVisible();
  await expect(power.locator('[title]')).toHaveCount(0);
});

test('Systems unavailable inputs explain their reason without sending and held lights release on cancellation', async ({ page }) => {
  const state = { requests: [] as unknown[], telemetry: { link: 'off', blocks: {}, vehicle: null } };
  await mockMfd(page, state);
  const id = 'lights_controller.v_lights';
  let available = false;
  await page.route('**/api/controls', route => route.fulfill({ json: { available: true, catalog: { maps: [{ actions: [
    { id, label: 'Headlights', keys: available ? ['a'] : null, sendable: available, mode: 'hold', plan: { holdMs: 50 } },
  ] }] } } }));
  await page.goto('/#mandos');
  const systems = page.getByRole('region', { name: 'Ship Systems', exact: true });
  const unbound = systems.getByRole('button', { name: 'Headlights · No reading, Unbound', exact: true });
  await expect(unbound).toBeDisabled();
  await unbound.dispatchEvent('click');
  await expect(page.getByRole('alert', { name: 'Notice' })).toContainText('no key in your profile');
  const missing = systems.getByRole('button', { name: 'Light amplification · No reading, Unavailable', exact: true });
  await missing.dispatchEvent('click');
  await expect(page.getByRole('alert', { name: 'Notice' })).toContainText("doesn't exist");
  expect(state.requests).toEqual([]);
  available = true;
  await page.reload();
  for (const event of ['pointerup', 'pointercancel', 'blur', 'flight', 'mfd', 'mode']) {
    state.requests.length = 0;
    const button = systems.getByRole('button', { name: 'Headlights · No reading, While held', exact: true });
    await button.dispatchEvent('pointerdown');
    await expect.poll(() => state.requests.length).toBe(1);
    if (event === 'blur') await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    else if (event === 'flight') await page.getByRole('tab', { name: 'Assists' }).click();
    else if (event === 'mfd') await page.getByRole('navigation', { name: 'Ship MFD pages' }).getByRole('button', { name: 'Mining' }).click();
    else if (event === 'mode') await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Combat', exact: true }).click();
    else await button.dispatchEvent(event);
    await expect.poll(() => state.requests).toEqual([{ id, phase: 'down', confirm: false }, { id, phase: 'up', confirm: false }]);
  }
});
