import { expect, test } from '@playwright/test';
import { controlsFixture } from './mandos-fixture';
import { setPreferences } from './edge-fixture';

test.use({ hasTouch: true });
for (const viewport of [{ width: 2560, height: 720 }, { width: 2048, height: 576 }, { width: 1707, height: 480 }, { width: 1280, height: 960 }]) {
  for (const lang of ['en', 'es']) {
    test(`global clock and focus dot remain stable: ${lang}/${viewport.width}`, async ({ page }, info) => {
      await page.setViewportSize(viewport);
      await controlsFixture(page);
      await page.route('**/api/settings', route => route.fulfill({ json: { lang } }));
      let focus: boolean | null = true;
      let available = true;
      let failed = false;
      let reads = 0;
      await page.route('**/api/controls/focus', route => {
        reads++;
        return route.fulfill(failed ? { status: 503, json: {} } : { json: { focused: focus, available } });
      });
      await page.clock.install({ time: new Date(2026, 10, 28, 11, 10) });
      // install() alone still advances with wall time, including while assertions
      // and routed requests settle. Only explicit runFor() calls should tick.
      await page.clock.pauseAt(new Date(2026, 10, 28, 11, 11));
      await page.goto('/#mandos');
      await setPreferences(page, { lang });
      await page.evaluate(() => document.fonts.ready);
      const clock = page.getByText(lang === 'en' ? 'Local time' : 'Hora local', { exact: true }).locator('..');
      const value = clock.locator('strong');
      const baseline = await value.boundingBox();
      for (const state of ['live', 'warn', 'off', 'wait', 'error']) {
        focus = state === 'wait' ? null : state !== 'warn';
        available = state !== 'off';
        failed = state === 'error';
        // Timer callbacks start fetches; runFor() does not await their responses.
        await Promise.all([
          page.waitForResponse('**/api/controls/focus'),
          page.clock.runFor(3100),
        ]);
        const name = state === 'live' ? (lang === 'en' ? 'Game ready' : 'Juego listo')
          : state === 'warn' ? (lang === 'en' ? 'Game not focused' : 'Juego sin foco')
          : state === 'off' ? (lang === 'en' ? 'Sending unavailable' : 'Envío no disponible')
          : (lang === 'en' ? 'Game status unknown' : 'Estado del juego desconocido');
        const dot = page.getByRole('img', { name, exact: true });
        await expect(dot).toBeVisible();
        await expect(dot).toHaveText('');
        await expect(dot).not.toHaveAttribute('title');
        const indicator = (await dot.boundingBox())!;
        const bell = (await page.getByRole('button', { name: lang === 'en' ? 'Turn on alert sound' : 'Activar sonido de avisos' }).boundingBox())!;
        expect(indicator.x).toBeGreaterThanOrEqual(bell.x + bell.width);
        expect(indicator.x + indicator.width).toBeLessThanOrEqual(baseline!.x);
        const digitsLeft = await value.evaluate(el => {
          const range = document.createRange();
          range.selectNodeContents(el);
          return range.getBoundingClientRect().left;
        });
        expect(digitsLeft - indicator.x - indicator.width).toBeLessThanOrEqual(4);
        expect(await value.boundingBox()).toEqual(baseline);
        await expect(clock).toBeInViewport({ ratio: 1 });
      }
      const nav = page.getByRole('navigation', { name: lang === 'en' ? 'Sections' : 'Secciones' });
      for (const name of lang === 'en' ? ['Now', 'Controls', 'Combat'] : ['Ahora', 'Mandos', 'Combate']) {
        await nav.getByRole('button', { name, exact: true }).click();
        await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
        expect(await value.boundingBox()).toEqual(baseline);
      }
      const before = reads;
      await Promise.all([
        page.waitForResponse('**/api/controls/focus'),
        page.clock.runFor(3000),
      ]);
      await expect.poll(() => reads - before).toBe(1);
      const old = await value.innerText();
      await page.clock.runFor(60000);
      await expect(value).not.toHaveText(old);
      expect(await value.boundingBox()).toEqual(baseline);
      await info.attach('global-header', { body: await page.screenshot(), contentType: 'image/png' });
    });
  }
}
