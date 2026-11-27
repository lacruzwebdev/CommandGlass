import { expect, test, type Locator } from '@playwright/test';
import { telemetry, telemetryFixture } from './telemetry-fixture';

test.use({ viewport: { width: 2560, height: 720 }, hasTouch: true, reducedMotion: 'reduce' });

async function readable(locator: Locator, size = 18) {
  await expect(locator).toBeInViewport({ ratio: 1 });
  expect(await locator.evaluate(el => ({
    size: parseFloat(getComputedStyle(el).fontSize),
    clipped: el.scrollWidth > el.clientWidth + 1,
  }))).toEqual({ size: expect.any(Number), clipped: false });
  expect(await locator.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(size);
}

test('ship instruments remain readable while the weapons list scrolls independently', async ({ page }) => {
  await telemetryFixture(page);
  await page.goto('/#telemetria');
  const character = page.getByRole('region', { name: 'Character', exact: true });
  const ship = page.getByRole('region', { name: 'Ship', exact: true });
  const power = page.getByRole('region', { name: 'Power', exact: true });
  await readable(character.getByText('Body temp.', { exact: true }));
  await readable(character.getByText('ANVL_Carrack_Expedition_Command_Pilot_Seat', { exact: true }));
  await expect(character.getByText('1,234,567', { exact: false })).toBeInViewport({ ratio: 1 });
  await readable(ship.getByText('Outside the atmosphere', { exact: true }));
  await readable(power.getByText('Shield emit.', { exact: true }));
  const first = page.getByText('Behring_Experimental_Long_Range_Laser_Cannon_Size_5_Mark_1', { exact: true });
  await readable(first, 20);
  const before = await ship.boundingBox();
  const list = page.getByRole('region', { name: 'Weapon list', exact: true });
  await list.focus();
  await page.keyboard.press('End');
  await expect(page.getByText('Behring_Experimental_Long_Range_Laser_Cannon_Size_5_Mark_24', { exact: true })).toBeInViewport();
  expect(await ship.boundingBox()).toEqual(before);
  await expect(page.getByText('Decoy', { exact: true })).toBeInViewport();
  await expect(character).toBeInViewport();
  await expect(power).toBeInViewport();
  for (const tab of await page.getByRole('tab').all()) {
    const box = await tab.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(48);
    expect(box!.width).toBeGreaterThanOrEqual(48);
  }
  await expect(page.getByRole('navigation').getByRole('button')).toHaveCount(10);
});

test('debug records scroll without losing stream context and can be paused and resumed', async ({ page }) => {
  await telemetryFixture(page);
  await page.goto('/#telemetria');
  await page.getByRole('tab', { name: 'Debug', exact: true }).tap();
  await readable(page.getByText('Telemetry record 1 with full unabridged value', { exact: true }), 20);
  await readable(page.getByText('Rate', { exact: true }));
  const stream = page.getByRole('region', { name: 'Stream', exact: true });
  const before = await stream.boundingBox();
  const records = page.getByRole('table', { name: 'Frame fields' });
  await records.focus();
  await page.keyboard.press('End');
  await expect(page.getByText('Telemetry record 80 with full unabridged value', { exact: true })).toBeInViewport({ ratio: 1 });
  expect(await stream.boundingBox()).toEqual(before);
  await page.getByRole('button', { name: 'Pause', exact: true }).tap();
  await expect(page.getByRole('button', { name: 'Resume', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Resume', exact: true }).tap();
  await expect(page.getByRole('button', { name: 'Pause', exact: true })).toHaveAttribute('aria-pressed', 'false');
});

test('on foot retains physical status, environment, balance and readable shared context', async ({ page }) => {
  const value = telemetry();
  await telemetryFixture(page, { ...value, vehicle: null, weapons: null, actor: { ...value.actor, locomotion: 1 } });
  await page.goto('/#telemetria');
  await readable(page.getByText('Outside temperature', { exact: true }));
  await readable(page.getByText('No ship', { exact: true }), 20);
  await readable(page.getByRole('region', { name: 'Physical status' }).getByText('Health', { exact: true }));
  await expect(page.getByRole('region', { name: 'Balance', exact: true }).getByText('1,234,567', { exact: false })).toBeInViewport({ ratio: 1 });
  const context = page.getByRole('contentinfo');
  await readable(context.getByText('New Babbage Interstellar Spaceport', { exact: true }), 20);
  await readable(context.getByText('EU Persistent Universe 001', { exact: true }), 20);
  await expect(page.getByText('New Babbage Interstellar Spaceport', { exact: true })).toHaveCount(1);
});

test('loading, waiting, stale data and transport errors are distinct without losing the last instruments', async ({ page }) => {
  await telemetryFixture(page);
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  let mode = 'loading';
  await page.route('**/api/telemetry*', async route => {
    if (mode === 'loading') await pending;
    if (mode === 'error') return route.fulfill({ status: 503, json: { error: 'unavailable' } });
    const value = telemetry();
    if (mode === 'waiting') return route.fulfill({ json: { ...value, link: 'waiting', actor: null, vehicle: null, weapons: null, waitingMs: 65000 } });
    return route.fulfill({ json: { ...value, link: mode === 'stale' ? 'stale' : 'live', lastFrameAgoMs: 12000 } });
  });
  await page.goto('/#telemetria');
  await expect(page.getByText('Loading telemetry…', { exact: true })).toBeVisible();
  await expect(page.getByText('Off', { exact: true })).toHaveCount(0);
  mode = 'waiting';
  release();
  await readable(page.getByText("Connected. The game isn't sending data yet", { exact: true }), 20);
  await expect(page.getByText('1 min 5 s', { exact: true })).toBeInViewport();
  mode = 'stale';
  await expect(page.getByText('No data for 12 s', { exact: true })).toBeVisible();
  const ship = page.getByRole('region', { name: 'Ship', exact: true });
  await expect(ship).toBeVisible();
  expect(await ship.evaluate(el => {
    let opacity = 1;
    for (let node: Element | null = el; node; node = node.parentElement) opacity *= Number(getComputedStyle(node).opacity);
    return opacity;
  })).toBe(1);
  mode = 'error';
  await expect(page.getByText('No connection to CommandGlass on the PC', { exact: true })).toBeVisible();
  await expect(ship.getByText('ANVL_Carrack_Expedition', { exact: true })).toBeVisible();
  mode = 'live';
  await expect(page.getByText('Receiving · 18 Hz', { exact: true })).toBeVisible();
});

test('empty weapons and disabled telemetry retain readable context and activation instructions', async ({ page }) => {
  const value = telemetry();
  await telemetryFixture(page, { ...value, weapons: null });
  await page.goto('/#telemetria');
  await readable(page.getByText('No weapons on this ship, or they have not arrived yet.', { exact: true }), 20);
  await page.route('**/api/telemetry*', route => route.fulfill({ json: { ...value, link: 'off', actor: null, vehicle: null, weapons: null } }));
  const help = page.getByRole('region', { name: 'Turn on telemetry', exact: true });
  await expect(help).toBeVisible();
  await expect(page.getByText('Off', { exact: true })).toBeVisible();
  await readable(help.getByText('Or do it by hand:', { exact: true }), 20);
  await readable(page.getByText('What arrives and when', { exact: true }));
  await help.focus();
  await page.keyboard.press('End');
  await expect(help.getByText('Nothing changes on your PC or in the game. When you close the launcher, everything goes back to how it was.', { exact: true })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('region', { name: 'Experimental feature', exact: true })).toBeInViewport();
});

for (const viewport of [{ width: 2560, height: 720 }, { width: 2048, height: 576 }, { width: 1707, height: 480 }]) {
  test(`telemetry preserves language, manufacturer theme and unclipped regions at ${viewport.width}×${viewport.height}${viewport.width < 2560 ? ' (stress only)' : ''}`, async ({ page }, info) => {
    await page.setViewportSize(viewport);
    await telemetryFixture(page);
    await page.goto('/#telemetria');
    for (const theme of ['Anvil', 'RSI']) {
      const selector = page.getByRole('combobox', { name: /Manufacturer theme|Tema de fabricante/ });
      await selector.selectOption(theme);
      await page.getByRole('button', { name: theme === 'Anvil' ? 'ES' : 'EN', exact: true }).tap();
      const names = theme === 'Anvil' ? ['Personaje', 'Nave', 'Energía', 'Armas'] : ['Character', 'Ship', 'Power', 'Weapons'];
      const boxes = [];
      for (const name of names) {
        const region = page.getByRole('region', { name, exact: true });
        await expect(region).toBeInViewport({ ratio: 1 });
        expect(await region.evaluate(el => el.scrollWidth - el.clientWidth), name).toBeLessThanOrEqual(1);
        boxes.push((await region.boundingBox())!);
      }
      for (let i = 1; i < boxes.length; i++) expect(boxes[i].x).toBeGreaterThanOrEqual(boxes[i - 1].x + boxes[i - 1].width);
      const ship = page.getByRole('region', { name: names[1], exact: true });
      await readable(ship.getByText(names[1], { exact: true }));
      if (viewport.width === 2560) {
        await expect(ship.getByRole('img', { name: theme === 'Anvil' ? / · Apagado$/ : / · Off$/ }).last()).toBeInViewport();
        await readable(page.getByRole('region', { name: names[3], exact: true }).getByText(theme === 'Anvil' ? 'Energía' : 'Power', { exact: true }));
      }
      const title = (await ship.getByText(names[1], { exact: true }).boundingBox())!;
      const powered = (await ship.getByText(theme === 'Anvil' ? 'Encendida' : 'Powered', { exact: true }).boundingBox())!;
      expect(title.x + title.width <= powered.x || title.y + title.height <= powered.y).toBe(true);
      for (const button of await page.getByRole('navigation').getByRole('button').all()) {
        await expect(button).toBeInViewport({ ratio: 1 });
        expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(48);
      }
      const warning = page.getByRole('img', { name: theme === 'Anvil' ? / · Aviso$/ : / · Caution$/ }).last().getByText('WPN', { exact: true });
      await expect(warning).toHaveCSS('color', 'rgb(245, 194, 107)');
      const list = page.getByRole('region', { name: /^(Weapon list|Lista de armas)$/ });
      await list.focus();
      await page.keyboard.press('End');
      await expect(list).toHaveCSS('outline-style', 'solid');
      await expect(page.getByText('Behring_Experimental_Long_Range_Laser_Cannon_Size_5_Mark_24', { exact: true })).toBeInViewport();
      await page.getByRole('navigation').getByRole('button', { name: /^(Now|Ahora)$/ }).tap();
      await page.getByRole('navigation').getByRole('button', { name: /^(Telemetry|Telemetría)$/ }).tap();
      await expect(selector).toHaveValue(theme);
      await expect(page.getByRole('region', { name: names[0], exact: true })).toBeVisible();
      await info.attach(`telemetry-${theme}`, { body: await page.screenshot({ path: info.outputPath(`telemetry-${theme}.png`) }), contentType: 'image/png' });
    }
  });
}
