import { expect, test } from '@playwright/test';
import { controlsFixture } from './mandos-fixture';
import { contractsFixture } from './contracts-fixture';
import { telemetryFixture } from './telemetry-fixture';
import { combatFixture } from './combat-review-fixture';
import { tradeFixture } from './trade-review-fixture';
import { archiveFixture } from './archive-24-fixture';
import { setPreferences, snapshot } from './edge-fixture';

test.use({ hasTouch: true, reducedMotion: 'reduce' });

for (const layout of [
  { width: 2560, height: 720, lang: 'en', theme: 'Anvil' },
  { width: 1440, height: 900, lang: 'es', theme: 'RSI' },
]) for (const section of ['ahora', 'telemetria', 'contratos', 'combate', 'comercio', 'mapa', 'archivo']) {
  test(`all ${section} card headings meet their outer edges at ${layout.width}/${layout.lang}`, async ({ page }) => {
    await page.setViewportSize({ width: layout.width, height: layout.height });
    if (section === 'ahora') await controlsFixture(page);
    if (section === 'telemetria') await telemetryFixture(page);
    if (section === 'contratos') await contractsFixture(page, true);
    if (section === 'combate') await combatFixture(page);
    if (section === 'comercio') await tradeFixture(page);
    if (section === 'archivo') await archiveFixture(page);
    if (section === 'mapa') {
      await controlsFixture(page);
      await page.route('**/api/map', route => route.fulfill({ json: {
        starmap: { source: 'fixture', build: 'test', fetchedAt: null, error: null },
        gameBuild: 'test', systems: [{ name: 'Stanton', belts: [], bodies: [
          { id: 'star', name: 'Stanton', kind: 'star', parent: null, x: 0, y: 0 },
          { id: 'arc', name: 'ArcCorp', kind: 'planet', parent: 'star', x: 1000, y: 100 },
        ] }], places: [], route: [], routeSessionId: null, current: null, jumps: [],
      } }));
    }
    await page.goto(`/#${section}`);
    await setPreferences(page, { lang: layout.lang, theme: layout.theme });
    await expect(page.locator('.panel .block-header').first()).toBeVisible();
    if (section === 'ahora') await expect(page.getByRole('region').getByRole('heading', { level: 2 })).toHaveCount(6);
    if (section === 'comercio') {
      await expect(page.getByRole('region', { name: layout.lang === 'en' ? 'Search commodity' : 'Buscar mercancía' })).toBeVisible();
    }
    if (section === 'archivo' && layout.lang === 'en') {
      await expect(page.getByRole('region', { name: 'Session summary' }).getByRole('heading', { name: /Your last session/ })).toBeVisible();
    }
    for (const heading of await page.locator('.panel > .block-header, .panel > .block-header-row').all()) {
      const geometry = await heading.evaluate(el => {
        const card = el.parentElement!.getBoundingClientRect();
        const head = el.getBoundingClientRect();
        return { left: head.left - card.left, top: head.top - card.top,
          right: card.left + el.parentElement!.clientLeft + el.parentElement!.clientWidth - head.right };
      });
      expect(geometry.left).toBeLessThanOrEqual(2);
      expect(geometry.top).toBeLessThanOrEqual(2);
      expect(geometry.right).toBeLessThanOrEqual(2);
      if (section === 'ahora') {
        await heading.scrollIntoViewIfNeeded();
        const corners = await heading.evaluate(el => {
          const card = el.parentElement!;
          const box = card.getBoundingClientRect();
          const header = el.getBoundingClientRect();
          return {
            topLeft: card.contains(document.elementFromPoint(box.left + 1, box.top + 1)),
            bottomRight: card.contains(document.elementFromPoint(box.right - 1, box.bottom - 1)),
            separator: el.contains(document.elementFromPoint(header.right - 2, header.bottom - 2)),
          };
        });
        expect(corners).toEqual({ topLeft: false, bottomRight: false, separator: true });
      }
    }
  });
}

for (const viewport of [{ width: 2560, height: 720 }, { width: 1440, height: 900 }]) {
  test(`notices retain intrinsic geometry across sections at ${viewport.width}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await controlsFixture(page);
    await page.goto('/#telemetria');
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('fixture-stream', { detail: {
      type: 'alerts', data: [{ id: 'geometry', level: 'danger', kind: 'crime', title: 'Persistent warning' }],
    } })));
    const notice = page.getByRole('alert', { name: 'Notice' });
    await expect(notice).toBeVisible();
    await page.waitForTimeout(300);
    const original = (await notice.boundingBox())!;
    expect(original.height).toBeLessThan(150);
    for (const section of ['mandos', 'contratos', 'combate', 'comercio', 'mapa', 'archivo', 'telemetria']) {
      await page.evaluate(section => { location.hash = section; }, section);
      await expect(page.getByRole('heading', { name: ({
        mandos: 'Controls', contratos: 'Contracts', combate: 'Combat', comercio: 'Trade', mapa: 'Map', archivo: 'Archive', telemetria: 'Telemetry',
      } as Record<string, string>)[section], exact: true }).first()).toBeVisible();
      await expect.poll(() => notice.boundingBox()).toEqual(original);
    }
  });
}

test('Your history heading meets the card edges while the body stays inset', async ({ page }) => {
  await page.setViewportSize({ width: 2560, height: 720 });
  await contractsFixture(page, true);
  await page.goto('/#contratos');
  const card = page.getByRole('region', { name: 'Summary', exact: true });
  const heading = card.getByRole('heading', { name: 'Your history' });
  await expect(heading).toBeVisible();
  const outer = (await card.boundingBox())!;
  const head = (await heading.boundingBox())!;
  expect(head.x - outer.x).toBeLessThanOrEqual(2);
  expect(head.y - outer.y).toBeLessThanOrEqual(2);
  expect(outer.width - head.width).toBeLessThanOrEqual(4);
  const body = (await card.getByText('accepted', { exact: true }).boundingBox())!;
  expect(body.x).toBeGreaterThan(head.x + 6);
});

test('rich and long notices fit the useful area and keep their actions reachable', async ({ page }) => {
  await page.setViewportSize({ width: 1707, height: 480 });
  await controlsFixture(page);
  await page.goto('/#mandos');
  await expect(page.getByRole('heading', { name: 'Power', exact: true })).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('fixture-stream', { detail: {
    type: 'alerts', data: [{ id: 'brief', level: 'danger', kind: 'crime', title: 'Brief warning' }],
  } })));
  const brief = (await page.getByRole('alert', { name: 'Notice' }).boundingBox())!;
  const next = structuredClone(snapshot);
  next.state!.missions.push({ ...next.state!.missions[0]!, id: 'rich', title: 'Rescue expedition briefing' });
  await page.evaluate(data => window.dispatchEvent(new CustomEvent('fixture-stream', { detail: { type: 'state', data } })), next);
  const rich = page.getByRole('status', { name: 'Notice' });
  await expect(rich).toContainText('Rescue expedition briefing');
  expect((await rich.boundingBox())!.height).toBeGreaterThan(brief.height);
  await page.getByRole('link', { name: 'View briefing' }).click();
  await expect(page.getByRole('heading', { name: 'Contracts', exact: true })).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('fixture-stream', { detail: {
    type: 'alerts', data: [{ id: 'long', level: 'danger', kind: 'crime', title: 'Long warning',
      body: 'Información de emergencia / emergency information. '.repeat(100) }],
  } })));
  const long = page.getByRole('alert', { name: 'Notice' });
  await expect(long).toContainText('Long warning');
  const box = (await long.boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual(456);
  expect(box.x).toBeGreaterThan(0);
  const dismiss = page.getByRole('button', { name: 'Dismiss alert' });
  await dismiss.scrollIntoViewIfNeeded();
  await dismiss.tap();
  await expect(long).toContainText('Brief warning');
});

test('contract records retain bevelled corners and expansion without header stripes', async ({ page }) => {
  await page.setViewportSize({ width: 2560, height: 720 });
  await contractsFixture(page, true);
  await page.goto('/#contratos');
  const record = page.getByRole('region', { name: 'Contract records' }).getByRole('button').first();
  await expect(record).toBeVisible();
  expect(await record.evaluate(el => getComputedStyle(el, '::after').backgroundImage)).toBe('none');
  expect(await record.evaluate(el => getComputedStyle(el).getPropertyValue('corner-shape'))).toMatch(/bevel|superellipse\(0\)/);
  await record.click();
  await expect(record).toHaveAttribute('aria-expanded', 'true');
  await record.click();
  await expect(record).toHaveAttribute('aria-expanded', 'false');
  expect(await page.getByRole('heading', { name: 'Your history' }).evaluate(el => getComputedStyle(el, '::after').backgroundImage)).toBe('none');
});

test('open emergency covers stay above notices and accept touch and keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 2560, height: 720 });
  const sent = await controlsFixture(page);
  await page.goto('/#mandos');
  const emergency = page.getByRole('region', { name: 'Emergency', exact: true });
  const power = page.getByRole('region', { name: 'Power', exact: true });
  await expect(power).toBeVisible();
  const original = await power.boundingBox();
  await emergency.getByRole('button', { name: 'Ejection: lift the cover' }).click();
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('fixture-stream', { detail: {
    type: 'alerts', data: [{ id: 'emergency', level: 'danger', kind: 'crime', title: 'Emergency warning',
      body: 'A long warning must not intercept open emergency controls. '.repeat(20) }],
  } })));
  const notice = page.getByRole('alert', { name: 'Notice' });
  await expect(notice).toBeVisible();
  const close = emergency.getByRole('button', { name: 'Ejection: close the cover' });
  expect(await close.evaluate(el => {
    const box = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
  })).toBe(true);
  await close.tap();
  await emergency.getByRole('button', { name: 'Ejection: lift the cover' }).focus();
  await page.keyboard.press('Enter');
  const action = emergency.getByRole('button', { name: 'Ejection, Hold 1.5 s', exact: true });
  await action.focus();
  await page.keyboard.down('Space');
  await expect.poll(() => sent).toEqual([{ id: 'seat_general.v_eject', phase: 'tap', confirm: true }]);
  await page.keyboard.up('Space');
  expect(await power.boundingBox()).toEqual(original);
  await close.tap();
  await page.getByRole('button', { name: 'Dismiss alert' }).click();
  expect(await power.boundingBox()).toEqual(original);
});
