import { expect, test } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import { controlsFixture } from './mandos-fixture';
import { setPreferences } from './edge-fixture';

test.use({ viewport: { width: 2560, height: 720 }, hasTouch: true });

for (const viewport of [{ width: 2560, height: 720 }, { width: 2048, height: 576 }, { width: 1707, height: 480 }]) {
for (const lang of ['en', 'es']) {
  test(`five mode tabs center on the full screen and compact clock ink stays beside the sidebar (${lang}, ${viewport.width})`, async ({ page }, info) => {
    await page.setViewportSize(viewport);
    await controlsFixture(page);
    await page.route('**/api/settings', route => route.fulfill({ json: { lang } }));
    await page.goto('/#mandos');
    await setPreferences(page, { lang });
    const modes = page.getByRole('tablist', { name: lang === 'es' ? 'Modo' : 'Mode', exact: true });
    await expect(modes.getByRole('tab')).toHaveCount(5);
    await page.evaluate(() => document.fonts.ready);
    const measure = () => modes.evaluate(tabs => {
      const header = tabs.parentElement!;
      const clock = header.querySelector('strong')!.parentElement!;
      const box = (el: Element) => {
        const { x, y, width, height } = el.getBoundingClientRect();
        return { x, y, width, height };
      };
      const ink = (el: Node) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        const { x, y, width, height } = range.getBoundingClientRect();
        return { x, y, width, height };
      };
      return { viewportWidth: innerWidth, sidebar: box(document.querySelector('.app > .rail')!),
        header: box(header), body: box(header.parentElement!.querySelector('.mx-body')!),
        tabs: [...tabs.querySelectorAll('[role="tab"]')].map(box), clock: box(clock),
        digitBox: box(clock.querySelector('strong')!), digits: ink(clock.querySelector('strong')!.lastChild!),
        label: ink(clock.querySelector('small')!), search: box(header.querySelector('[aria-label*="action"], [aria-label*="acción"]')!),
        controls: [header.querySelector('.mx-back')!, tabs, header.querySelector('.mx-icon-btn')!, clock].map(box) };
    });
    let baseline: Awaited<ReturnType<typeof measure>> | undefined;
    for (const focused of [true, false, null, 'unavailable']) {
      await page.route('**/api/controls/focus', route => route.fulfill({ json: { focused: focused === 'unavailable' ? true : focused, foreground: 'Fixture' } }));
      if (focused === 'unavailable') await page.route('**/api/controls', route => route.fulfill({ json: { available: false, catalog: null } }));
      if (focused !== true) {
        await page.getByRole('navigation').getByRole('button', { name: lang === 'es' ? 'Ahora' : 'Now', exact: true }).tap();
        await page.getByRole('navigation').getByRole('button', { name: lang === 'es' ? 'Mandos' : 'Controls', exact: true }).tap();
      }
      await expect(page.getByText(focused === 'unavailable' ? (lang === 'es' ? 'Envío no disponible' : 'Sending unavailable') : focused === null ? (lang === 'es' ? 'Comprobando…' : 'Checking…') : focused ? (lang === 'es' ? 'Juego listo' : 'Game ready') : (lang === 'es' ? 'Juego sin foco' : 'Game not focused'), { exact: true })).toBeVisible();
      const geometry = await measure();
      await info.attach(`geometry-${focused}`, { body: JSON.stringify(geometry, null, 2), contentType: 'application/json' });
      await page.screenshot({ path: info.outputPath(`header-${lang}-${focused}.png`) });
      await writeFile(info.outputPath(`geometry-${lang}-${focused}.json`), JSON.stringify(geometry, null, 2));
      const first = geometry.tabs[0]!;
      const last = geometry.tabs.at(-1)!;
      expect.soft(Math.abs((first.x + last.x + last.width) / 2 - geometry.viewportWidth / 2)).toBeLessThanOrEqual(1);
      expect.soft(Math.min(geometry.digits.x, geometry.label.x) - geometry.clock.x).toBeLessThanOrEqual(16);
      const sharedGap = geometry.sidebar.x - (geometry.header.x + geometry.header.width);
      expect.soft(geometry.sidebar.x - (geometry.digits.x + geometry.digits.width)).toBeLessThanOrEqual(sharedGap + 2);
      expect.soft(geometry.sidebar.x - (geometry.label.x + geometry.label.width)).toBeLessThanOrEqual(sharedGap + 2);
      expect(geometry.label.x + geometry.label.width).toBeLessThanOrEqual(geometry.clock.x + geometry.clock.width);
      baseline ??= geometry;
      expect(geometry.clock.x + geometry.clock.width).toEqual(baseline.clock.x + baseline.clock.width);
      expect(geometry.digitBox).toEqual(baseline.digitBox);
      expect(geometry.search).toEqual(baseline.search);
      expect(geometry.tabs).toEqual(baseline.tabs);
      for (const tab of await modes.getByRole('tab').all()) await expect(tab).toBeInViewport({ ratio: 1 });
      for (let i = 0; i < geometry.controls.length; i++) for (let j = i + 1; j < geometry.controls.length; j++) {
        const a = geometry.controls[i]!, b = geometry.controls[j]!;
        expect(a.x + a.width <= b.x + 1 || b.x + b.width <= a.x + 1 || a.y + a.height <= b.y + 1 || b.y + b.height <= a.y + 1).toBe(true);
      }
    }
  });
}
}

test('clock and status typography stay stable across Controls and minute ticks', async ({ page }, info) => {
  await controlsFixture(page);
  await page.route('**/api/settings', route => route.fulfill({ json: { lang: 'es' } }));
  await page.clock.setFixedTime(new Date(2026, 10, 28, 11, 11));
  await page.goto('/');
  await setPreferences(page, { lang: 'es' });
  await page.evaluate(() => document.fonts.ready);
  const capture = () => page.evaluate(() => {
    const label = [...document.querySelectorAll('small')].find(el => /^(Hora local|Juego listo|Comprobando…|Juego sin foco|Envío no disponible)$/.test(el.textContent ?? ''))!;
    const clock = label.parentElement!;
    const value = clock.querySelector('strong')!;
    const box = (el: Element) => {
      const { x, y, width, height } = el.getBoundingClientRect();
      return { x, y, width, height };
    };
    const style = (el: Element) => {
      const s = getComputedStyle(el);
      return { fontFamily: s.fontFamily, fontSize: s.fontSize, fontWeight: s.fontWeight, letterSpacing: s.letterSpacing, textTransform: s.textTransform, textAlign: s.textAlign, lineHeight: s.lineHeight };
    };
    const anchor = (el: Element) => {
      const { right, y, height } = el.getBoundingClientRect();
      return { right, y, height };
    };
    const range = document.createRange();
    range.selectNodeContents(value.lastChild!);
    const { x, y, width, height } = range.getBoundingClientRect();
    return { clock: anchor(clock), value: box(value), digits: { x, y, width, height },
      label: anchor(label), valueStyle: style(value), labelStyle: style(label) };
  });
  const baseline = await capture();
  const expectStableAfterTick = (current: Awaited<ReturnType<typeof capture>>) => {
    // Different glyphs can have different ink widths in the display font.
    // The right ink anchor, vertical position and allocated digit box must not move.
    expect({ ...current, digits: baseline.digits }).toEqual(baseline);
    expect(current.digits.x + current.digits.width).toEqual(baseline.digits.x + baseline.digits.width);
    expect(current.digits.y).toEqual(baseline.digits.y);
    expect(current.digits.height).toEqual(baseline.digits.height);
  };
  await info.attach('Ahora Spanish', { body: await page.screenshot(), contentType: 'image/png' });
  for (const name of ['Mandos', 'Ahora']) {
    const frames = page.evaluate(() => new Promise<object[][]>(resolve => {
      const frames: object[][] = [];
      const sample = () => {
        const label = [...document.querySelectorAll('small')].find(el => /^(Hora local|Juego listo|Comprobando…)$/.test(el.textContent ?? ''))!;
        const clock = label.parentElement!;
        const value = clock.querySelector('strong')!;
        const frame = [clock, value, label].map((el, i) => {
          const { x, y, width, height, right } = el.getBoundingClientRect();
          return i === 1 ? { x, y, width, height } : { right, y, height };
        });
        const range = document.createRange();
        range.selectNodeContents(value.lastChild!);
        const { x, y, width, height } = range.getBoundingClientRect();
        frames.push([...frame, { x, y, width, height }]);
        if (frames.length < 40) requestAnimationFrame(sample);
        else resolve(frames);
      };
      requestAnimationFrame(sample);
    }));
    await page.getByRole('navigation').getByRole('button', { name, exact: true }).tap();
    await expect(page.getByText(name === 'Mandos' ? 'Juego listo' : 'Hora local', { exact: true })).toBeVisible();
    const after = await capture();
    await info.attach(`${name} clock`, { body: JSON.stringify({ baseline, after }, null, 2), contentType: 'application/json' });
    await info.attach(`${name} Spanish`, { body: await page.screenshot(), contentType: 'image/png' });
    expect(after).toEqual(baseline);
    const captured = await frames;
    await info.attach(`${name} clock frames`, { body: JSON.stringify(captured), contentType: 'application/json' });
    for (const frame of captured) expect(frame).toEqual([baseline.clock, baseline.value, baseline.label, baseline.digits]);
  }
  await page.clock.install({ time: new Date(2026, 10, 28, 11, 11, 59) });
  for (const name of ['Mandos', 'Ahora']) {
    await page.getByRole('navigation').getByRole('button', { name, exact: true }).tap();
    const label = page.getByText(name === 'Mandos' ? 'Juego listo' : 'Hora local', { exact: true });
    await expect(label).toBeVisible();
    const value = label.locator('..').locator('strong');
    const previous = await value.innerText();
    await page.clock.fastForward(60_000);
    await expect(value).not.toHaveText(previous);
    expectStableAfterTick(await capture());
  }
  await page.route('**/api/controls/focus', route => route.fulfill({ json: { focused: false, foreground: 'Fixture' } }));
  await page.getByRole('navigation').getByRole('button', { name: 'Mandos', exact: true }).tap();
  await expect(page.getByText('Juego sin foco', { exact: true })).toBeVisible();
  expectStableAfterTick(await capture());
  await expect(page.getByText('Juego sin foco', { exact: true })).toHaveCSS('color', 'rgb(245, 194, 107)');
  await page.route('**/api/controls', route => route.fulfill({ json: { available: false, catalog: null } }));
  await page.getByRole('navigation').getByRole('button', { name: 'Ahora', exact: true }).tap();
  await page.getByRole('navigation').getByRole('button', { name: 'Mandos', exact: true }).tap();
  const unavailable = page.getByText('Envío no disponible', { exact: true });
  await expect(unavailable).toBeVisible();
  expectStableAfterTick(await capture());
  expect(await unavailable.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
});
