import { expect, test } from '@playwright/test';
import { mockMfd } from './fixtures/mfd';
import { checkShipGeometry } from './fixtures/ship-geometry';
import { telemetry } from './telemetry-fixture';

test.use({ hasTouch: true, reducedMotion: 'reduce' });

test('catalogue loading and failure preserve the complete console and readable feedback', async ({ page }, info) => {
  await mockMfd(page, { requests: [], telemetry: { link: 'off', blocks: {}, vehicle: null } });
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/controls', async route => {
    await gate;
    await route.fulfill({ status: 500, json: { error: 'Catalogue unavailable' } });
  });
  await page.goto('/#mandos');
  await expect(page.getByRole('status')).toHaveText('Loading controls…');
  await page.evaluate(() => document.fonts.ready);
  await page.getByRole('main').evaluate(view => Promise.all(view.getAnimations().map(animation => animation.finished)).then(() => undefined));
  const geometry = () => page.locator('.ship-column button').evaluateAll(buttons =>
    buttons.map(button => button.getBoundingClientRect().toJSON()));
  const before = await geometry();
  expect(before.length).toBeGreaterThan(0);
  for (const state of ['loading', 'error', 'toast']) {
    expect(await geometry()).toEqual(before);
    for (const name of ['Power', 'Flight', 'Ship Systems', 'MFD', 'Emergency']) {
      const region = page.getByRole('region', { name, exact: true });
      const box = (await region.boundingBox())!;
      for (const control of await region.getByRole('button').all()) {
        const rect = (await control.boundingBox())!;
        expect(rect.y + rect.height).toBeLessThanOrEqual(box.y + box.height);
      }
    }
    await page.screenshot({ path: info.outputPath(`ship-${state}.png`) });
    if (state === 'loading') {
      release();
      await expect(page.getByRole('alert')).toContainText("Couldn't load");
    } else if (state === 'error') {
      await page.getByRole('button', { name: 'Flight Ready, Unavailable', exact: true }).dispatchEvent('click');
      await expect(page.getByRole('alert', { name: 'Notice' })).toContainText("doesn't exist");
    }
  }
});

const holds = [
  ['Increase Weapons', 'spaceship_power.v_engineering_assignment_weapons_increase'],
  ['Landing gear, No reading', 'spaceship_movement.v_toggle_landing_system'],
  ['Headlights · No reading', 'lights_controller.v_lights'],
  ['Gimbals', 'spaceship_weapons.v_weapon_gimbals_state_toggle'],
] as const;

test('both emergencies cancel on every local navigation, overlay, blur and mode change', async ({ page }) => {
  const state = { requests: [] as unknown[], telemetry: { link: 'off', blocks: {}, vehicle: null } };
  await mockMfd(page, state);
  await page.route('**/api/controls', route => route.fulfill({ json: { available: true, catalog: { maps: [{ actions:
    ['seat_general.v_eject', 'spaceship_general.v_self_destruct'].map(id => ({ id, label: id, keys: ['a'], sendable: true, mode: 'press', plan: { holdMs: 50 } })),
  }] } } }));
  await page.clock.install({ time: new Date('2026-11-28T12:00:00Z') });
  await page.clock.pauseAt(new Date('2026-11-28T12:01:00Z'));
  await page.goto('/#mandos');
  await expect(page.getByRole('img', { name: 'Game ready', exact: true })).toBeVisible();
  for (const label of ['Ejection', 'Self-destruct']) {
    for (const cancel of ['flight', 'mfd', 'secondary', 'blur', 'section']) {
      await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Controls', exact: true }).click();
      await page.getByRole('tab', { name: 'Operations', exact: true }).click();
      const nav = page.getByRole('navigation', { name: 'Ship MFD pages' });
      await nav.getByRole('button', { name: 'Salvage', exact: true }).click();
      const close = page.getByRole('button', { name: `${label}: close the cover` });
      if (await close.count()) await close.click();
      await page.getByRole('button', { name: `${label}: lift the cover` }).click();
      await page.getByRole('button', { name: `${label}, Hold 1.5 s`, exact: true }).dispatchEvent('pointerdown');
      await page.clock.runFor(500);
      if (cancel === 'flight') await page.getByRole('tab', { name: 'Assists' }).click();
      if (cancel === 'mfd') await nav.getByRole('button', { name: 'Mining', exact: true }).click();
      if (cancel === 'secondary') await page.getByRole('button', { name: 'Next settings' }).click();
      if (cancel === 'blur') await page.evaluate(() => window.dispatchEvent(new Event('blur')));
      if (cancel === 'section') {
        await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Combat', exact: true }).click();
        await expect(page.getByRole('heading', { name: 'Combat', exact: true })).toBeVisible();
      }
      await page.clock.runFor(2000);
      expect(state.requests).toEqual([]);
    }
  }
});

test('every Ship column releases held inputs across contexts and keeps independent selections', async ({ page }) => {
  const state = { requests: [] as unknown[], telemetry: { link: 'off', blocks: {}, vehicle: null } };
  await mockMfd(page, state);
  await page.route('**/api/controls', route => route.fulfill({ json: { available: true, catalog: { maps: [{ actions:
    holds.map(([label, id]) => ({ id, label, keys: ['a'], sendable: true, mode: 'hold', plan: { holdMs: 50 } })),
  }] } } }));
  await page.goto('/#mandos');
  for (const [label, id] of holds) {
    for (const cancel of ['pointerup', 'pointercancel', 'blur', 'flight', 'mfd', 'section']) {
      await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Controls', exact: true }).click();
      await page.getByRole('tab', { name: 'Operations', exact: true }).click();
      await page.getByRole('navigation', { name: 'Ship MFD pages' }).getByRole('button', { name: 'Configuration' }).click();
      const button = page.getByRole('button', { name: `${label}, While held`, exact: true });
      state.requests.length = 0;
      await button.dispatchEvent('pointerdown');
      await expect.poll(() => state.requests).toEqual([{ id, phase: 'down', confirm: false }]);
      if (cancel === 'blur') await page.evaluate(() => window.dispatchEvent(new Event('blur')));
      else if (cancel === 'flight') await page.getByRole('tab', { name: 'Assists' }).click();
      else if (cancel === 'mfd') await page.getByRole('navigation', { name: 'Ship MFD pages' }).getByRole('button', { name: 'Mining' }).click();
      else if (cancel === 'section') await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Combat', exact: true }).click();
      else await button.dispatchEvent(cancel);
      await expect.poll(() => state.requests).toEqual([{ id, phase: 'down', confirm: false }, { id, phase: 'up', confirm: false }]);
    }
  }
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Controls', exact: true }).click();
  await page.getByRole('tab', { name: 'Assists' }).click();
  await expect(page.getByRole('tab', { name: 'Assists' })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('navigation', { name: 'Ship MFD pages' }).getByRole('button', { name: 'Mining' }).click();
  await expect(page.getByRole('tab', { name: 'Assists' })).toHaveAttribute('aria-selected', 'true');
});

for (const lang of ['en', 'es']) {
  for (const theme of ['RSI', 'Anvil', 'Grey', 'Drake', 'Auto']) {
    test(`integrated Edge geometry and permanent observations: ${lang}/${theme}`, async ({ page }, info) => {
      const vehicle = { ...telemetry().vehicle,
        className: 'DRAK_Cutlass_Black', name: 'Cutlass Black', speed: 1234, heading: 0, altitude: null, hydrogen: 0,
        verticalSpeed: -123.4, gear: 3, vtol: 1, boost: { engaged: true, reserves: .8, output: 1 },
        power: [false, true, null, false, true, false, true, false, true],
      };
      const state = { requests: [], telemetry: { link: 'live', blocks: { vehicle: 0 }, vehicle: vehicle as typeof vehicle | null } };
      await mockMfd(page, state);
      await page.route('**/api/settings', route => route.fulfill({ json: { lang, theme } }));
      await page.route('**/api/stream', route => route.fulfill({ contentType: 'text/event-stream',
        body: `event: settings\ndata: ${JSON.stringify({ lang, theme })}\n\n` }));
      await page.goto('/#mandos');
      await expect(page.locator('.app')).toHaveAttribute('data-theme', theme === 'Auto' ? 'Drake' : theme);
      await page.evaluate(() => document.fonts.ready);
      const summary = page.getByRole('region', { name: lang === 'en' ? 'Flight' : 'Vuelo', exact: true });
      await expect(summary).toContainText('DRAK_Cutlass_Black');
      await expect(summary).toContainText(lang === 'en' ? '0.0%' : '0,0%');
      const nav = page.getByRole('navigation', { name: lang === 'en' ? 'Ship MFD pages' : 'Páginas del MFD de nave' });
      for (const entry of await nav.getByRole('button').all()) {
        await entry.tap();
        const mfd = page.getByRole('region', { name: 'MFD', exact: true });
        const title = (await mfd.getByRole('heading', { level: 1 }).boundingBox())!;
        expect((await nav.boundingBox())!.y).toBeGreaterThan(title.y + title.height);
        await checkShipGeometry(page);
        await expect(summary).toBeInViewport({ ratio: 1 });
      }
      for (const link of ['live', 'stale', 'missing']) {
        await summary.getByRole('tab').first().tap();
        state.telemetry = { link: link === 'missing' ? 'live' : link, blocks: { vehicle: 0 }, vehicle: link === 'missing' ? null : vehicle };
        if (link === 'stale') await expect(page.locator('.ship-flight .observation-stale').first()).toBeVisible();
        if (link === 'missing') await expect(summary).toContainText(lang === 'en' ? 'No ship data' : 'Sin datos de nave');
        for (const tab of await summary.getByRole('tab').all()) {
          await tab.tap();
          await checkShipGeometry(page);
        }
        await page.screenshot({ path: info.outputPath(`ship-${lang}-${theme}-${link}.png`) });
      }
    });
  }
}
