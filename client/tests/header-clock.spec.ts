import { expect, test } from '@playwright/test';
import { controlsFixture } from './mandos-fixture';

test.use({ viewport: { width: 2560, height: 720 }, hasTouch: true });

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
