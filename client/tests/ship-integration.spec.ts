import { expect, test } from '@playwright/test';
import { mockMfd } from './fixtures/mfd';

test.use({ hasTouch: true });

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
  for (const state of ['loading', 'error', 'toast']) {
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
      await expect(page.getByRole('status')).toContainText("doesn't exist");
    }
  }
});

const holds = [
  ['Increase Weapons', 'spaceship_power.v_engineering_assignment_weapons_increase'],
  ['Landing gear', 'spaceship_movement.v_toggle_landing_system'],
  ['Weapons power', 'spaceship_power.v_power_toggle_weapons'],
  ['Gimbals', 'spaceship_weapons.v_weapon_gimbals_state_toggle'],
] as const;

test('both emergencies cancel on every local navigation, overlay, blur and mode change', async ({ page }) => {
  const state = { requests: [] as unknown[], telemetry: { link: 'off', blocks: {}, vehicle: null } };
  await mockMfd(page, state);
  await page.route('**/api/controls', route => route.fulfill({ json: { available: true, catalog: { maps: [{ actions:
    ['seat_general.v_eject', 'spaceship_general.v_self_destruct'].map(id => ({ id, label: id, keys: ['a'], sendable: true, mode: 'press', plan: { holdMs: 50 } })),
  }] } } }));
  await page.clock.install();
  await page.goto('/#mandos');
  await expect(page.getByText('Game ready', { exact: true })).toBeVisible();
  for (const label of ['Ejection', 'Self-destruct']) {
    for (const cancel of ['flight', 'systems', 'mfd', 'secondary', 'search', 'blur', 'mode']) {
      await page.getByRole('tab', { name: 'Ship', exact: true }).click();
      await page.getByRole('tab', { name: 'Operations', exact: true }).click();
      await page.getByRole('tab', { name: 'Screens', exact: true }).click();
      const nav = page.getByRole('navigation', { name: 'Ship MFD pages' });
      await nav.getByRole('button', { name: 'Salvage', exact: true }).click();
      const close = page.getByRole('button', { name: `${label}: close the cover` });
      if (await close.count()) await close.click();
      await page.getByRole('button', { name: `${label}: lift the cover` }).click();
      await page.getByRole('button', { name: `${label}, Hold 1.5 s`, exact: true }).dispatchEvent('pointerdown');
      await page.clock.runFor(500);
      if (cancel === 'flight') await page.getByRole('tab', { name: 'Assists' }).click();
      if (cancel === 'systems') await page.getByRole('tab', { name: 'Vision' }).click();
      if (cancel === 'mfd') await nav.getByRole('button', { name: 'Mining', exact: true }).click();
      if (cancel === 'secondary') await page.getByRole('button', { name: 'Next settings' }).click();
      if (cancel === 'search') await page.getByRole('button', { name: 'Search any action' }).click();
      if (cancel === 'blur') await page.evaluate(() => window.dispatchEvent(new Event('blur')));
      if (cancel === 'mode') await page.getByRole('tab', { name: 'Combat', exact: true }).click();
      await page.clock.runFor(2000);
      expect(state.requests).toEqual([]);
      if (cancel === 'search') await page.keyboard.press('Escape');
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
    for (const cancel of ['pointerup', 'pointercancel', 'blur', 'systems', 'flight', 'mfd', 'search', 'mode']) {
      await page.getByRole('tab', { name: 'Ship', exact: true }).click();
      await page.getByRole('tab', { name: 'Operations', exact: true }).click();
      await page.getByRole('navigation', { name: 'Ship MFD pages' }).getByRole('button', { name: 'Configuration' }).click();
      const button = page.getByRole('button', { name: `${label}, While held`, exact: true });
      state.requests.length = 0;
      await button.dispatchEvent('pointerdown');
      await expect.poll(() => state.requests).toEqual([{ id, phase: 'down', confirm: false }]);
      if (cancel === 'blur') await page.evaluate(() => window.dispatchEvent(new Event('blur')));
      else if (cancel === 'systems') {
        const tabs = page.getByRole('tablist', { name: 'Systems shortcuts' });
        const next = await tabs.getByRole('tab', { name: 'Utilities' }).getAttribute('aria-selected') === 'true' ? 'Screens' : 'Utilities';
        await tabs.getByRole('tab', { name: next }).click();
      } else if (cancel === 'flight') await page.getByRole('tab', { name: 'Assists' }).click();
      else if (cancel === 'mfd') await page.getByRole('navigation', { name: 'Ship MFD pages' }).getByRole('button', { name: 'Mining' }).click();
      else if (cancel === 'mode') await page.getByRole('tab', { name: 'Combat', exact: true }).click();
      else if (cancel === 'search') await page.getByRole('button', { name: 'Search any action' }).click();
      else await button.dispatchEvent(cancel);
      await expect.poll(() => state.requests).toEqual([{ id, phase: 'down', confirm: false }, { id, phase: 'up', confirm: false }]);
      if (cancel === 'search') await page.keyboard.press('Escape');
    }
  }
  await page.getByRole('tab', { name: 'Ship', exact: true }).click();
  await page.getByRole('tab', { name: 'Vision', exact: true }).click();
  await page.getByRole('tab', { name: 'Assists' }).click();
  await expect(page.getByRole('tab', { name: 'Vision' })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('navigation', { name: 'Ship MFD pages' }).getByRole('button', { name: 'Mining' }).click();
  await expect(page.getByRole('tab', { name: 'Vision' })).toHaveAttribute('aria-selected', 'true');
});

for (const lang of ['en', 'es']) {
  for (const theme of ['RSI', 'Anvil', 'Grey', 'Drake', 'Auto']) {
    test(`integrated Edge geometry and permanent observations: ${lang}/${theme}`, async ({ page }, info) => {
      const state = { requests: [], telemetry: { link: 'live', blocks: { vehicle: 0 }, vehicle: {
        className: 'DRAK_Cutlass_Black', name: 'Cutlass Black', speed: 0, heading: 0, altitude: 0, hydrogen: 0,
        power: [false, true, null, false, true, false, true, false, true],
      } } };
      await mockMfd(page, state);
      await page.route('**/api/settings', route => route.fulfill({ json: { lang, theme } }));
      await page.route('**/api/stream', route => route.fulfill({ contentType: 'text/event-stream',
        body: `event: settings\ndata: ${JSON.stringify({ lang, theme })}\n\n` }));
      await page.goto('/#mandos');
      await expect(page.locator('.app')).toHaveAttribute('data-theme', theme === 'Auto' ? 'Drake' : theme);
      await page.evaluate(() => document.fonts.ready);
      const names = lang === 'en' ? ['Power', 'Flight', 'Ship Systems', 'MFD', 'Emergency']
        : ['Energía', 'Vuelo', 'Sistemas de nave', 'MFD', 'Emergencia'];
      const summary = page.getByRole('region', { name: lang === 'en' ? 'Ship summary' : 'Resumen de nave' });
      await expect(summary).toContainText('DRAK_Cutlass_Black');
      await expect(summary).toContainText('0%');
      const nav = page.getByRole('navigation', { name: lang === 'en' ? 'Ship MFD pages' : 'Páginas del MFD de nave' });
      for (const entry of await nav.getByRole('button').all()) {
        await entry.tap();
        const mfd = page.getByRole('region', { name: 'MFD', exact: true });
        const title = (await mfd.getByRole('heading', { level: 1 }).boundingBox())!;
        expect((await nav.boundingBox())!.y).toBeGreaterThan(title.y + title.height);
        let right = 0;
        for (const name of names) {
          const region = page.getByRole('region', { name, exact: true });
          const box = (await region.boundingBox())!;
          expect(box.x).toBeGreaterThanOrEqual(right);
          expect(box.y + box.height).toBeLessThanOrEqual(720);
          right = box.x + box.width;
          for (const control of await region.getByRole('button').or(region.getByRole('tab')).all()) {
            const rect = (await control.boundingBox())!;
            expect(rect.width).toBeGreaterThanOrEqual(48);
            expect(rect.height).toBeGreaterThanOrEqual(48);
            expect(rect.y).toBeGreaterThanOrEqual(box.y);
            expect(rect.y + rect.height).toBeLessThanOrEqual(box.y + box.height);
            const icon = control.locator('..').locator(':scope > svg');
            if (await icon.count() === 1) {
              const glyph = (await icon.boundingBox())!;
              for (const label of await control.locator('span').all()) {
                const text = await label.boundingBox();
                if (!text || text.width <= 1 || !(await label.innerText())) continue;
                expect(glyph.x + glyph.width <= text.x || text.x + text.width <= glyph.x
                  || glyph.y + glyph.height <= text.y || text.y + text.height <= glyph.y,
                  `${await control.getAttribute('aria-label')}: ${await label.innerText()}`).toBe(true);
              }
            }
          }
          for (const text of await region.locator('span, strong, h1, h2').all()) {
            if (!(await text.isVisible())) continue;
            const m = await text.evaluate(el => {
              const r = el.getBoundingClientRect();
              return { width: r.width, bottom: r.bottom, size: parseFloat(getComputedStyle(el).fontSize),
                scroll: el.scrollWidth, client: el.clientWidth };
            });
            if (m.width <= 1) continue; // Accessible names of icon-only +/- controls.
            expect(m.size).toBeGreaterThanOrEqual(18);
            expect(m.scroll).toBeLessThanOrEqual(m.client + 1);
            expect(m.bottom).toBeLessThanOrEqual(box.y + box.height);
          }
        }
        await expect(summary).toBeInViewport({ ratio: 1 });
        const global = page.locator('.app > .rail').getByRole('button');
        await expect(global).toHaveCount(10);
        for (const button of await global.all()) await expect(button).toBeInViewport({ ratio: 1 });
        expect(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight
          && document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      }
      await page.screenshot({ path: info.outputPath(`ship-${lang}-${theme}.png`) });
    });
  }
}
