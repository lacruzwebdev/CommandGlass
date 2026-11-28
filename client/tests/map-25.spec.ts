import { expect, test, type Page } from '@playwright/test';
import { isolate, liveFixture } from './edge-fixture';

const ts = '2026-11-27T12:00:00Z';
const moonName = 'Wala — remote planetary research and emergency exploration station';
const places = Array.from({ length: 35 }, (_, i) => ({
  code: `p${i}`, name: `Research outpost ${i + 1} — long range exploration and emergency landing facility`,
  system: 'Stanton', body: 'ArcCorp', planet: 'ArcCorp', at: 'arc', exact: false, belt: null,
  visits: 2, first: ts, last: ts,
}));
const data = {
  starmap: { source: 'fixture', build: 'test', fetchedAt: ts, error: null }, gameBuild: 'test',
  systems: ['Stanton', 'Pyro'].map(name => ({ name, belts: [], bodies: [
    { id: 'star', name, kind: 'star', parent: null, x: 0, y: 0 },
    { id: 'arc', name: 'ArcCorp', kind: 'planet', parent: 'star', x: 1000, y: 100 },
    { id: 'hur', name: 'Hurston', kind: 'planet', parent: 'star', x: -900, y: -100 },
    { id: 'moon', name: moonName, kind: 'moon', parent: 'arc', x: 1100, y: 130 },
  ] })),
  places, route: places.map(p => ({ ...p, ts })), routeSessionId: 1,
  current: { ...places[0], since: ts }, jumps: [{ a: 'Stanton', b: 'Pyro', visits: 4 }],
};
async function fixture(page: Page, mapData = data) {
  await isolate(page);
  await liveFixture(page);
  await page.route('**/api/map', route => route.fulfill({ json: mapData }));
  await page.goto('/#mapa');
}
test.use({ viewport: { width: 2560, height: 720 }, hasTouch: true, reducedMotion: 'reduce' });
test('background refresh failure retains cartography and retries to fresh data', async ({ page }, info) => {
  await isolate(page);
  await liveFixture(page);
  await page.route('**/api/map', route => route.fulfill({ json: { ...data, starmap: { ...data.starmap, build: null } } }));
  await page.goto('/#mapa');
  const map = page.getByRole('img', { name: 'Stanton system map', exact: true });
  await expect(map).toBeVisible();
  await page.route('**/api/map', route => route.fulfill({ status: 503, json: {} }));
  await expect(page.getByRole('alert')).toContainText('Could not', { timeout: 10000 });
  await expect(page.getByRole('alert')).toHaveCSS('font-size', '20px');
  await expect(map).toBeVisible();
  await page.screenshot({ path: info.outputPath('map-refresh-error.png') });
  await page.setViewportSize({ width: 1707, height: 480 });
  await expect(page.getByRole('button', { name: 'Retry', exact: true })).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  await page.route('**/api/map', route => route.fulfill({ json: { ...data, systems: data.systems.map(s => ({ ...s, bodies: s.bodies.map(b => b.id === 'hur' ? { ...b, name: 'Refreshed Hurston' } : b) })) } }));
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(map.getByRole('button', { name: 'Refreshed Hurston' })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('drawn cartography occupies a useful dominant rectangle', async ({ page }, info) => {
  await fixture(page);
  const map = page.getByRole('img', { name: 'Stanton system map', exact: true });
  await expect(map).toBeVisible();
  await page.screenshot({ path: info.outputPath('map.png') });
  const main = (await page.getByRole('main').boundingBox())!;
  const drawn = await map.evaluate(el => {
    const svg = el as unknown as SVGSVGElement;
    const v = svg.viewBox.baseVal, m = svg.getScreenCTM()!;
    return { width: v.width * m.a, height: v.height * m.d };
  });
  expect(drawn.width / main.width).toBeGreaterThanOrEqual(.6);
  console.log('Map geometry', { main: main.width, ...drawn });
  expect(drawn.width / drawn.height).toBeGreaterThan(2);
  const left = (await map.getByRole('button', { name: 'Hurston' }).boundingBox())!;
  const right = (await map.getByRole('button', { name: /ArcCorp/ }).boundingBox())!;
  expect(right.x - left.x).toBeGreaterThan(drawn.width * .6);
  for (const label of await map.locator('text').all()) {
    const size = await label.evaluate(el => parseFloat(getComputedStyle(el).fontSize) * (el as unknown as SVGGraphicsElement).getScreenCTM()!.a);
    expect(size).toBeGreaterThanOrEqual(17.99);
  }
  await page.getByRole('button', { name: 'Route', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Route', exact: true })).toBeInViewport();
  await page.getByRole('button', { name: 'Jumps', exact: true }).click();
  const jumps = page.getByRole('region', { name: 'Jumps between systems', exact: true });
  await expect(jumps.getByRole('button', { name: 'Pyro', exact: true })).toBeInViewport({ ratio: 1 });
  await jumps.getByRole('button', { name: 'Pyro', exact: true }).click();
  await expect(page.getByRole('img', { name: 'Pyro system map', exact: true })).toBeVisible();
});

test('selection, breadcrumbs, current place, system changes and local scrolling remain usable', async ({ page }) => {
  await fixture(page);
  const map = page.getByRole('img', { name: 'Stanton system map', exact: true });
  await map.getByRole('button', { name: /ArcCorp/ }).click();
  const detail = page.getByRole('region', { name: 'ArcCorp', exact: true });
  await expect(detail.getByRole('heading', { name: /ArcCorp/ })).toBeVisible();
  const bounds = await map.boundingBox();
  await detail.focus();
  await page.keyboard.press('End');
  await expect(detail).toHaveCSS('outline-style', 'solid');
  await expect(detail.getByText(places[34].name, { exact: false })).toBeInViewport();
  expect(await map.boundingBox()).toEqual(bounds);
  await page.getByRole('button', { name: 'Route', exact: true }).press('Enter');
  const route = page.getByRole('region', { name: 'Route', exact: true });
  await expect(detail).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Route', exact: true })).toBeFocused();
  await expect(page.getByRole('button', { name: 'Route', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await route.focus();
  await page.keyboard.press('End');
  await expect(route).toHaveCSS('outline-style', 'solid');
  await expect(route.getByText(places[34].name, { exact: true })).toBeInViewport();
  expect(await map.boundingBox()).toEqual(bounds);
  await map.getByRole('button', { name: /ArcCorp/ }).click();
  await expect(page.getByRole('button', { name: 'Details', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(route).toHaveCount(0);
  await expect(detail).toBeVisible();
  const close = page.getByRole('img', { name: 'Map of ArcCorp', exact: true });
  await expect(close).toBeVisible();
  const moon = close.getByRole('button', { name: moonName });
  await page.getByRole('button', { name: 'Jumps', exact: true }).tap();
  await moon.press('Enter');
  await expect(page.getByRole('button', { name: 'Details', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('region', { name: 'Jumps between systems', exact: true })).toHaveCount(0);
  await expect(page.getByRole('region', { name: moonName, exact: true })).toBeVisible();
  const label = moon.locator('text');
  const labelBox = (await label.boundingBox())!, mapBox = (await close.boundingBox())!;
  expect(labelBox.x).toBeGreaterThanOrEqual(mapBox.x);
  expect(labelBox.x + labelBox.width).toBeLessThanOrEqual(mapBox.x + mapBox.width);
  await page.getByRole('navigation', { name: "Where you're looking" }).getByRole('button', { name: 'Stanton', exact: true }).click();
  await expect(map).toBeVisible();
  await page.getByRole('button', { name: /^Pyro 0$/ }).click();
  await expect(page.getByRole('img', { name: 'Pyro system map', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Route', exact: true }).tap();
  await page.getByRole('button', { name: /You're at/ }).click();
  await expect(page.getByRole('button', { name: 'Details', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(map).toBeVisible();
  await expect(page.getByRole('region', { name: 'ArcCorp', exact: true })).toBeVisible();
  await expect(page.getByText(/Recorded places, not your exact position/)).toBeVisible();
});

test('mouse pan, wheel, zoom controls and two-finger browser touch pinch move visible objects', async ({ page, context }) => {
  await fixture(page);
  const map = page.getByRole('img', { name: 'Stanton system map', exact: true });
  const planet = map.getByRole('button', { name: /ArcCorp/ });
  const original = (await planet.boundingBox())!;
  const bounds = (await map.boundingBox())!;
  const x = bounds.x + bounds.width / 2, y = bounds.y + bounds.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 70, y + 25, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => (await planet.boundingBox())!.x - original.x).toBeGreaterThan(60);
  await page.getByRole('button', { name: 'Reset view' }).click();
  await expect.poll(async () => Math.abs((await planet.boundingBox())!.x - original.x)).toBeLessThan(1);
  await page.mouse.move(x, y);
  await page.mouse.wheel(0, -100);
  await expect.poll(async () => (await planet.boundingBox())!.x - original.x).toBeGreaterThan(30);
  await page.getByRole('button', { name: 'Reset view' }).click();
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
  await page.getByRole('button', { name: 'Zoom out', exact: true }).click();
  await expect.poll(async () => Math.abs((await planet.boundingBox())!.x - original.x)).toBeLessThan(1);
  const cdp = await context.newCDPSession(page);
  const touches = (distance: number) => [{ x: x - distance, y, id: 1 }, { x: x + distance, y, id: 2 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: touches(70) });
  for (const distance of [75, 80, 85, 90]) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: touches(distance) });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect.poll(async () => (await planet.boundingBox())!.x - original.x).toBeGreaterThan(50);
  await page.getByRole('button', { name: 'Reset view' }).click();
  await expect.poll(async () => Math.abs((await planet.boundingBox())!.x - original.x)).toBeLessThan(1);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
  for (const dx of [15, 30, 45, 60]) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + dx, y, id: 1 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect.poll(async () => (await planet.boundingBox())!.x - original.x).toBeGreaterThan(50);
});

for (const viewport of [{ width: 2560, height: 720 }, { width: 2048, height: 576 }, { width: 1707, height: 480 }, { width: 1280, height: 960 }]) {
  test(`language/theme, readable content and navigation at ${viewport.width}×${viewport.height}`, async ({ page }, info) => {
    await page.setViewportSize(viewport);
    await fixture(page);
    for (const theme of ['RSI', 'Anvil']) for (const lang of ['EN', 'ES']) {
      await page.getByRole('combobox', { name: /Manufacturer theme|Tema de fabricante/ }).selectOption(theme);
      await page.getByRole('button', { name: lang, exact: true }).click();
      const map = page.getByRole('img', { name: lang === 'EN' ? 'Stanton system map' : 'Mapa del sistema Stanton', exact: true });
      await expect(map).toBeVisible();
      const main = page.getByRole('main');
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
      if (viewport.width >= 1600) {
        await expect(map).toBeInViewport({ ratio: 1 });
        const panels = lang === 'EN'
          ? [['Details', 'Places'], ['Route', 'Route'], ['Jumps', 'Jumps between systems']]
          : [['Detalle', 'Lugares'], ['Ruta', 'Ruta'], ['Saltos', 'Saltos entre sistemas']];
        for (const [selector, name] of panels) {
          const button = page.getByRole('group', { name: /Map information|Información del mapa/ }).getByRole('button', { name: selector, exact: true });
          await expect(button).toBeInViewport({ ratio: 1 });
          const b = (await button.boundingBox())!;
          expect(b.width).toBeGreaterThanOrEqual(48);
          expect(b.height).toBeGreaterThanOrEqual(48);
          await button.tap();
          await expect(button).toHaveAttribute('aria-pressed', 'true');
          const panel = page.getByRole('region', { name, exact: true });
          await expect(panel).toBeInViewport({ ratio: 1 });
          expect(await panel.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
          for (const [, other] of panels.filter(([, other]) => other !== name)) {
            await expect(page.getByRole('region', { name: other, exact: true })).toHaveCount(0);
          }
          await expect(map).toBeInViewport({ ratio: 1 });
          const small = await main.evaluate(el => Array.from(el.querySelectorAll('*'))
            .filter(n => n.children.length === 0 && n.textContent?.trim() && n.getBoundingClientRect().width && !(n instanceof SVGElement))
            .filter(n => parseFloat(getComputedStyle(n).fontSize) < 18).map(n => n.textContent));
          expect(small).toEqual([]);
        }
        for (const name of lang === 'EN' ? ['Zoom in', 'Zoom out', 'Reset view'] : ['Acercar', 'Alejar', 'Vista completa']) {
          const button = page.getByRole('button', { name, exact: true });
          await expect(button).toBeInViewport({ ratio: 1 });
          const b = (await button.boundingBox())!;
          expect(b.width).toBeGreaterThanOrEqual(48);
          expect(b.height).toBeGreaterThanOrEqual(48);
        }
      }
      if (viewport.width === 2560) await page.screenshot({ path: info.outputPath(`${theme}-${lang}.png`) });
      // The app rail is the navigation with ten destinations, separate from map breadcrumbs.
      const rail = page.getByRole('navigation').filter({ has: page.getByRole('button', { name: lang === 'EN' ? 'Now' : 'Ahora', exact: true }) });
      await expect(rail.getByRole('button')).toHaveCount(10);
      await rail.getByRole('button', { name: lang === 'EN' ? 'Now' : 'Ahora', exact: true }).click();
      await rail.getByRole('button', { name: lang === 'EN' ? 'Map' : 'Mapa', exact: true }).click();
      await expect(page.getByRole('combobox', { name: /Manufacturer theme|Tema de fabricante/ })).toHaveValue(theme);
      await expect(map).toBeVisible();
    }
  });
}

test('loading, request failure/retry and missing cartography keep understandable states', async ({ page }) => {
  await isolate(page);
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/map', async route => {
    await pending;
    await route.fulfill({ status: 503, json: { error: 'Unavailable' } });
  });
  await page.goto('/#mapa');
  const loading = page.getByText('Loading map…');
  await expect(loading).toBeVisible();
  expect(await loading.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(20);
  release();
  await expect(page.getByRole('alert')).toHaveText('Could not load map.');
  await page.route('**/api/map', route => route.fulfill({ json: {
    ...data, systems: [{ name: 'Stanton', bodies: [], belts: [] }],
    starmap: { ...data.starmap, error: 'Unavailable' }, route: [], jumps: [],
  } }));
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(page.getByText(/Couldn't download the game's starmap/)).toBeVisible();
  await page.getByRole('button', { name: 'Route', exact: true }).click();
  await expect(page.getByText('No travel in your last session.')).toBeVisible();
  await page.getByRole('button', { name: 'Jumps', exact: true }).click();
  await expect(page.getByText('No jump data yet.')).toBeVisible();
  await page.getByRole('button', { name: 'Details', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Places', exact: true }).getByText(places[0].name, { exact: true })).toBeVisible();
});

test('long jump lists scroll locally and unavailable destinations remain explained', async ({ page }) => {
  await fixture(page, { ...data, jumps: [
    ...Array.from({ length: 25 }, (_, i) => ({ a: 'Stanton', b: `Uncharted system ${i + 1}`, visits: i + 1 })),
    ...data.jumps,
  ] });
  const map = page.getByRole('img', { name: 'Stanton system map', exact: true });
  const bounds = await map.boundingBox();
  const selector = page.getByRole('group', { name: 'Map information' });
  await selector.getByRole('button', { name: 'Jumps', exact: true }).tap();
  const jumps = page.getByRole('region', { name: 'Jumps between systems', exact: true });
  await expect(jumps.getByRole('button', { name: 'Uncharted system 1 · no data', exact: true })).toBeDisabled();
  const pyro = jumps.getByRole('button', { name: 'Pyro', exact: true });
  await expect(pyro).not.toBeInViewport();
  await jumps.focus();
  await page.keyboard.press('End');
  await expect(jumps).toHaveCSS('outline-style', 'solid');
  await expect(pyro).toBeInViewport({ ratio: 1 });
  await expect(selector).toBeInViewport({ ratio: 1 });
  expect(await map.boundingBox()).toEqual(bounds);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await pyro.press('Enter');
  await expect(page.getByRole('img', { name: 'Pyro system map', exact: true })).toBeVisible();
  await expect(selector.getByRole('button', { name: 'Jumps', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('waiting for cartography keeps places and selector states available', async ({ page }) => {
  await isolate(page);
  await liveFixture(page);
  await page.route('**/api/map', route => route.fulfill({ json: {
    ...data, systems: [{ name: 'Stanton', bodies: [], belts: [] }],
    starmap: { ...data.starmap, build: null }, places: [], current: null, route: [], jumps: [],
  } }));
  await page.goto('/#mapa');
  await expect(page.getByText("Downloading the game's starmap…")).toBeVisible();
  await expect(page.getByText("You haven't been anywhere in this system yet.")).toBeVisible();
  await page.getByRole('button', { name: 'Route', exact: true }).tap();
  await expect(page.getByText('No travel in your last session.')).toBeVisible();
  await page.getByRole('button', { name: 'Jumps', exact: true }).tap();
  await expect(page.getByText('No jump data yet.')).toBeVisible();
  await expect(page.getByText("Downloading the game's starmap…")).toBeVisible();
});

test('the drawn route still joins the visited planets when the viewport is panned', async ({ page }) => {
  await fixture(page, { ...data, route: [
    { ...places[0], at: 'arc', ts }, { ...places[1], at: 'hur', ts },
  ] });
  const map = page.getByRole('img', { name: 'Stanton system map', exact: true });
  const route = map.locator('polyline');
  const before = (await route.boundingBox())!;
  expect(before.width).toBeGreaterThan(800);
  const bounds = (await map.boundingBox())!;
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width / 2 + 40, bounds.y + bounds.height / 2 + 20, { steps: 5 });
  await page.mouse.up();
  const after = (await route.boundingBox())!;
  expect(after.x - before.x).toBeCloseTo(40, 0);
  expect(after.y - before.y).toBeCloseTo(20, 0);
  expect(after.width).toBeCloseTo(before.width, 0);
});
