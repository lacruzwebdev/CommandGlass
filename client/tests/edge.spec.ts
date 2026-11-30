import { expect, test } from '@playwright/test';
import { events, isolate, liveFixture, snapshot, setPreferences } from './edge-fixture';

test.use({ viewport: { width: 2560, height: 720 }, hasTouch: true, reducedMotion: 'reduce' });

for (const populated of [false, true]) {
  test(`right navigation stays fixed through entering and leaving Controls (${populated ? 'live sample' : 'minimal'})`, async ({ page }, info) => {
    await isolate(page);
    if (populated) await liveFixture(page);
    await page.goto('/');
    await page.evaluate(() => document.fonts.ready);
    const nav = page.getByRole('navigation', { name: 'Sections' });
    const geometry = () => nav.evaluate(el => [el, ...el.querySelectorAll('button')].map(node => {
      const { x, y, width, height } = node.getBoundingClientRect();
      return { x, y, width, height };
    }));
    const baseline = await geometry();
    for (const name of ['Controls', 'Now']) {
      const frames = nav.evaluate(el => new Promise<{ x: number; y: number; width: number; height: number; pressed: boolean }[][]>(resolve => {
        const frames: { x: number; y: number; width: number; height: number; pressed: boolean }[][] = [];
        const capture = () => {
          frames.push([el, ...el.querySelectorAll('button')].map(node => {
            const { x, y, width, height } = node.getBoundingClientRect();
            return { x, y, width, height, pressed: node.matches('button:active') };
          }));
          if (frames.length < 40) requestAnimationFrame(capture);
          else resolve(frames);
        };
        requestAnimationFrame(capture);
      }));
      await nav.getByRole('button', { name, exact: true }).tap();
      await expect(nav.getByRole('button', { name, exact: true })).toHaveAttribute('aria-current', 'page');
      const captured = await frames;
      const settled = await geometry();
      await info.attach(`${name} navigation geometry`, { body: JSON.stringify({ baseline, settled, frames: captured }), contentType: 'application/json' });
      expect(settled).toEqual(baseline);
      for (const frame of captured) {
        for (const [index, { x, y, width, height, pressed }] of frame.entries()) {
          // The pressed target intentionally scales for touch feedback; its neighbours must not move.
          if (!pressed) expect({ x, y, width, height }).toEqual(baseline[index]);
        }
      }
    }
  });
}

for (const viewport of [{ width: 2560, height: 720 }, { width: 1280, height: 1000 }]) {
  test(`Now removes Health without removing session statistics at ${viewport.width}×${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await isolate(page);
    const state = structuredClone(snapshot);
    state.state!.downedAt = new Date().toISOString();
    state.state!.lastDeathAt = new Date().toISOString();
    await liveFixture(page, state);
    await page.goto('/');
    const session = page.getByRole('region', { name: 'This session', exact: true });
    await expect(session).toBeVisible();
    await expect(page.getByRole('region', { name: 'Health', exact: true })).toHaveCount(0);
    await expect(page.getByText('Incapacitated', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Go to Controls' })).toHaveCount(0);
    await expect(page.getByText(/City hospitals heal everything|Last death at/)).toHaveCount(0);
    for (const label of ['Contracts completed', 'Contracts failed', 'Ships destroyed', 'Ships lost', 'Deaths', 'Quantum jumps', 'Kills', 'aUEC in rewards', 'aUEC spent']) {
      await expect(session.getByText(label, { exact: true })).toBeVisible();
    }
    await expect(session.getByText('2', { exact: true })).toBeVisible();
  });
}

test('all ten section targets remain simultaneously visible, including Controls', async ({ page }) => {
  await isolate(page);
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: 'Sections' });
  const names = ['Now', 'Controls', 'Logbook', 'Contacts', 'Telemetry', 'Contracts', 'Combat', 'Trade', 'Map', 'Archive'];
  for (const name of [...names, 'Controls', 'Now']) {
    for (const label of names) {
      const button = nav.getByRole('button', { name: label, exact: true });
      await expect(button).toBeInViewport({ ratio: 1 });
      const box = await button.boundingBox();
      expect(box!.width).toBeGreaterThanOrEqual(48);
      expect(box!.height).toBeGreaterThanOrEqual(48);
      expect(box!.x).toBeGreaterThan(2300);
      expect(await button.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(20);
    }
    const boxes = await nav.getByRole('button').evaluateAll(elements => elements.map(el => el.getBoundingClientRect().toJSON()));
    for (let i = 1; i < boxes.length; i++) {
      expect(boxes[i].x).toBe(boxes[0].x);
      expect(boxes[i].y).toBeGreaterThanOrEqual(boxes[i - 1].bottom + 4);
    }
    await nav.getByRole('button', { name, exact: true }).tap();
    await expect(nav.getByRole('button', { name, exact: true })).toHaveAttribute('aria-current', 'page');
  }
});

for (const viewport of [{ width: 2560, height: 720 }, { width: 2048, height: 576 }, { width: 1707, height: 480 }]) {
  test(`themes, language and focus at ${viewport.width}×${viewport.height}${viewport.width < 2560 ? ' (stress only)' : ''}`, async ({ page }, info) => {
    await page.setViewportSize(viewport);
    await isolate(page);
    const downed = structuredClone(snapshot);
    downed.state!.downedAt = new Date().toISOString();
    await liveFixture(page, downed);
    await page.goto('/');
    for (const theme of ['RSI', 'Anvil']) {
      await setPreferences(page, { theme, lang: theme === 'RSI' ? 'es' : 'en' });
      const selector = page.getByRole('navigation').getByRole('button').first();
      await page.keyboard.press('Tab');
      await selector.focus();
      await expect(selector).toBeFocused();
      await expect(selector).toHaveCSS('outline-style', 'solid');
      const box = await selector.boundingBox();
      expect(box!.height).toBeGreaterThanOrEqual(48);
      const nav = page.getByRole('navigation');
      await expect(nav.getByRole('button')).toHaveCount(10);
      for (const button of await nav.getByRole('button').all()) {
        await expect(button).toBeInViewport({ ratio: 1 });
      }
      const panels = page.getByRole('main').getByRole('region');
      await expect(panels).toHaveCount(6);
      const boxes = [];
      for (const panel of await panels.all()) {
        await expect(panel).toBeInViewport({ ratio: 1 });
        boxes.push((await panel.boundingBox())!);
        expect(await panel.evaluate(el => ({ name: el.getAttribute('aria-label'), overflow: el.scrollWidth - el.clientWidth }))).toEqual({
          name: await panel.getAttribute('aria-label'), overflow: 0,
        });
      }
      for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i], b = boxes[j];
        expect(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y).toBe(true);
      }
      await expect(page.getByRole('region', { name: /^(Health|Salud)$/ })).toHaveCount(0);
      await nav.getByRole('button', { name: /^(Controls|Mandos)$/ }).focus();
      await page.keyboard.press('Enter');
      await expect(nav.getByRole('button', { name: /^(Controls|Mandos)$/ })).toHaveAttribute('aria-current', 'page');
      await nav.getByRole('button', { name: /^(Now|Ahora)$/ }).tap();
      await expect(page.locator('.app')).toHaveAttribute('data-theme', theme);
    }
    await info.attach('Now panoramic', { body: await page.screenshot({ path: info.outputPath('now.png') }), contentType: 'image/png' });
  });
}

test('Now keeps context and variable lists visible without duplicated HUD data', async ({ page }) => {
  await isolate(page);
  await liveFixture(page);
  await page.route('**/api/events?**', route => route.fulfill({ json: events }));
  await page.goto('/');
  for (const name of ['Location', 'Jurisdiction', 'Ship', 'Active contracts', 'This session', 'Live logbook']) {
    await expect(page.getByRole('region', { name, exact: true })).toBeInViewport({ ratio: 1 });
  }
  await expect(page.getByText(snapshot.state!.location!.name, { exact: true }).filter({ visible: true })).toHaveCount(1);
  await expect(page.getByText(snapshot.state!.ship!.name, { exact: true }).filter({ visible: true })).toHaveCount(1);
  await expect(page.getByRole('region', { name: 'This session', exact: true }).getByText(snapshot.state!.shard!.label, { exact: false })).toBeVisible();
  await expect(page.getByRole('region', { name: 'This session', exact: true }).getByText('aUEC spent', { exact: true })).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('region', { name: 'This session', exact: true }).getByText('4,000', { exact: true })).toBeInViewport({ ratio: 1 });
  const session = (await page.getByRole('region', { name: 'This session', exact: true }).boundingBox())!;
  const contracts = (await page.getByRole('region', { name: 'Active contracts', exact: true }).boundingBox())!;
  const logbook = (await page.getByRole('region', { name: 'Live logbook', exact: true }).boundingBox())!;
  expect(session.y).toBe(contracts.y);
  expect(session.height).toBe(contracts.height);
  expect(session.y).toBe(logbook.y);
  expect(session.height).toBe(logbook.height);
  expect(session.x).toBeGreaterThanOrEqual(contracts.x + contracts.width);
  expect(session.x + session.width).toBeLessThanOrEqual(logbook.x);
  for (const [name, last] of [['Active contracts', 'Rescue contract 15'], ['Live logbook', 'Expedition event 1']]) {
    const region = page.getByRole('region', { name, exact: true });
    const before = await page.getByRole('region', { name: 'Location', exact: true }).boundingBox();
    await region.focus();
    await page.keyboard.press('End');
    await expect(region.getByText(last, { exact: false }).last()).toBeInViewport();
    expect(await page.getByRole('region', { name: 'Location', exact: true }).boundingBox()).toEqual(before);
  }
  const text = page.getByText(snapshot.state!.location!.name, { exact: true }).filter({ visible: true });
  expect(await text.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(20);
});

test('shared context sits beside the full-height view with every value readable once', async ({ page }, info) => {
  await isolate(page);
  await liveFixture(page);
  await page.goto('/#telemetria');
  const context = page.getByRole('contentinfo', { name: 'Status' });
  const main = page.getByRole('main');
  const view = (await main.boundingBox())!;
  const hud = (await context.boundingBox())!;
  expect(hud.x + hud.width).toBeLessThanOrEqual(view.x);
  expect(view.height).toBeGreaterThan(590);
  for (const text of [snapshot.state!.location!.name, snapshot.state!.jurisdiction!.name, snapshot.state!.ship!.name, '15 active', snapshot.state!.shard!.label]) {
    const value = page.getByText(text, { exact: true });
    await expect(value).toHaveCount(1);
    await expect(value).toBeInViewport({ ratio: 1 });
    expect(await value.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    expect(await value.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(20);
  }
  await expect(context.getByText('Session', { exact: true })).toBeInViewport({ ratio: 1 });
  await info.attach('shell geometry', { body: JSON.stringify({ view, context: hud, navigation: await page.getByRole('navigation').boundingBox() }, null, 2), contentType: 'application/json' });
  await info.attach('right navigation and context', { body: await page.screenshot(), contentType: 'image/png' });
});

test('Now distinguishes loading the logbook from an API error and can retry', async ({ page }) => {
  await isolate(page);
  await liveFixture(page);
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/events?**', async route => {
    await pending;
    await route.fulfill({ status: 503, json: { error: 'Unavailable' } });
  });
  await page.goto('/');
  await expect(page.getByText('Loading recent events…')).toBeVisible();
  release();
  await expect(page.getByRole('alert').filter({ hasText: 'Could not load recent events.' })).toBeVisible();
  await page.route('**/api/events?**', route => route.fulfill({ json: [] }));
  await page.getByRole('button', { name: 'Retry', exact: true }).tap();
  await expect(page.getByText('Nothing has happened this session yet.')).toBeVisible();
});

test('empty and waiting states, event text and secondary text meet Edge reading sizes', async ({ page }) => {
  await isolate(page);
  await page.addInitScript(() => sessionStorage.setItem('fixture-disconnected', '1'));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Waiting for the game' })).toBeInViewport();
  await expect(page.getByText('No connection to the PC', { exact: true })).toBeVisible();
  const empty = structuredClone(snapshot);
  empty.state!.missions = [];
  empty.state!.injuries = [];
  await liveFixture(page, empty);
  await page.reload();
  const message = page.getByText('No active contracts. Accept one from your in-game mobiGlas.');
  await expect(message).toBeVisible();
  expect(await message.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(18);
  await expect(page.getByText('No injuries', { exact: true })).toHaveCount(0);
  await page.route('**/api/events?**', route => route.fulfill({ json: events }));
  await page.reload();
  const event = page.getByText('Expedition event 14', { exact: true });
  await expect(event).toBeVisible();
  expect(await event.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(20);
  const time = page.getByRole('region', { name: 'Live logbook' }).getByText(/^\d\d:\d\d$/).first();
  expect(await time.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(18);
});
