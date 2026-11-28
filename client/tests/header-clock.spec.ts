import { expect, test } from '@playwright/test';
import { controlsFixture } from './mandos-fixture';

test.use({ viewport: { width: 2560, height: 720 }, hasTouch: true });

for (const lang of ['en', 'es']) {
  test(`five mode tabs are geometrically centered and clock has no excessive leading space (${lang})`, async ({ page }, info) => {
    await controlsFixture(page);
    await page.route('**/api/settings', route => route.fulfill({ json: { lang } }));
    await page.goto('/#mandos');
    await expect(page.getByRole('tab')).toHaveCount(5);
    await page.evaluate(() => document.fonts.ready);
    const measure = () => page.getByRole('tablist').evaluate(tabs => {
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
      return { header: box(header), body: box(header.parentElement!.querySelector('.mx-body')!),
        tabs: [...tabs.querySelectorAll('[role="tab"]')].map(box), clock: box(clock),
        digitBox: box(clock.querySelector('strong')!), digits: ink(clock.querySelector('strong')!.lastChild!),
        label: ink(clock.querySelector('small')!), controls: [...header.children].map(box) };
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
      const first = geometry.tabs[0]!;
      const last = geometry.tabs.at(-1)!;
      expect.soft(Math.abs((first.x + last.x + last.width) / 2 - (geometry.header.x + geometry.header.width / 2))).toBeLessThanOrEqual(1);
      expect(Math.abs((first.x + last.x + last.width) / 2 - (geometry.body.x + geometry.body.width / 2))).toBeLessThanOrEqual(1);
      expect.soft(Math.min(geometry.digits.x, geometry.label.x) - geometry.clock.x).toBeLessThanOrEqual(16);
      expect(geometry.label.x + geometry.label.width).toBeLessThanOrEqual(geometry.clock.x + geometry.clock.width);
      baseline ??= geometry;
      expect(geometry.clock).toEqual(baseline.clock);
      expect(geometry.digitBox).toEqual(baseline.digitBox);
      expect(geometry.tabs).toEqual(baseline.tabs);
      for (const tab of await page.getByRole('tab').all()) await expect(tab).toBeInViewport({ ratio: 1 });
      for (let i = 1; i < geometry.controls.length; i++) {
        const previous = geometry.controls[i - 1]!;
        expect(previous.x + previous.width).toBeLessThanOrEqual(geometry.controls[i]!.x + 1);
      }
    }
  });
}

test('clock and status typography stay stable across Controls and minute ticks', async ({ page }, info) => {
  await controlsFixture(page);
  await page.route('**/api/settings', route => route.fulfill({ json: { lang: 'es' } }));
  await page.clock.setFixedTime(new Date(2026, 10, 28, 11, 11));
  await page.goto('/');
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
    return { clock: box(clock), value: box(value), label: box(label), valueStyle: style(value), labelStyle: style(label) };
  });
  const baseline = await capture();
  await info.attach('Ahora Spanish', { body: await page.screenshot(), contentType: 'image/png' });
  for (const name of ['Mandos', 'Ahora']) {
    const frames = page.evaluate(() => new Promise<{ x: number; y: number; width: number; height: number }[][]>(resolve => {
      const frames: { x: number; y: number; width: number; height: number }[][] = [];
      const sample = () => {
        const label = [...document.querySelectorAll('small')].find(el => /^(Hora local|Juego listo|Comprobando…)$/.test(el.textContent ?? ''))!;
        const clock = label.parentElement!;
        frames.push([clock, clock.querySelector('strong')!, label].map(el => {
          const { x, y, width, height } = el.getBoundingClientRect();
          return { x, y, width, height };
        }));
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
    for (const frame of captured) expect(frame).toEqual([baseline.clock, baseline.value, baseline.label]);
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
    expect(await capture()).toEqual(baseline);
  }
  await page.route('**/api/controls/focus', route => route.fulfill({ json: { focused: false, foreground: 'Fixture' } }));
  await page.getByRole('navigation').getByRole('button', { name: 'Mandos', exact: true }).tap();
  await expect(page.getByText('Juego sin foco', { exact: true })).toBeVisible();
  expect(await capture()).toEqual(baseline);
  await expect(page.getByText('Juego sin foco', { exact: true })).toHaveCSS('color', 'rgb(245, 194, 107)');
  await page.route('**/api/controls', route => route.fulfill({ json: { available: false, catalog: null } }));
  await page.getByRole('navigation').getByRole('button', { name: 'Ahora', exact: true }).tap();
  await page.getByRole('navigation').getByRole('button', { name: 'Mandos', exact: true }).tap();
  const unavailable = page.getByText('Envío no disponible', { exact: true });
  await expect(unavailable).toBeVisible();
  expect(await capture()).toEqual(baseline);
  expect(await unavailable.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
});
