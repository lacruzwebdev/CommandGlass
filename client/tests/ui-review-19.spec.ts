import { expect, test } from '@playwright/test';
import { events, isolate, liveFixture, snapshot, setPreferences } from './edge-fixture';
import type { GameEvent } from '../src/types';
import type { Page } from '@playwright/test';

const history: GameEvent[] = [
  { ...events[0], id: 202, sessionId: 2, summary: 'Archived expedition rendezvous' },
  { ...events[0], id: 201, importance: 0, summary: 'Diagnostic navigation detail' },
  ...Array.from({ length: 125 }, (_, i): GameEvent => ({
    ...events[0], id: 200 - i, category: i % 2 ? 'combat' : 'travel',
    summary: `Record ${200 - i} — ${i % 2 ? 'Combat encounter' : 'Travel arrival'} at New Babbage Interstellar Spaceport with the Carrack Expedition exploration crew`,
  })),
];

async function logbookFixture(page: Page, historyDelay = 0) {
  await isolate(page);
  await liveFixture(page);
  await page.route('**/api/sessions?**', route => route.fulfill({ json: [
    { id: 2, key: 'Archived expedition', started_at: null, ended_at: null },
  ] }));
  await page.route('**/api/events?**', async route => {
    if (historyDelay) await new Promise(resolve => setTimeout(resolve, historyDelay));
    const p = new URL(route.request().url()).searchParams;
    const result = history.filter(e =>
      (!p.has('session') || e.sessionId === (p.get('session') === 'current' ? 1 : Number(p.get('session')))) &&
      (!p.has('min') || e.importance >= Number(p.get('min'))) &&
      (!p.has('cat') || p.get('cat')!.split(',').includes(e.category)) &&
      (!p.has('q') || e.summary.toLowerCase().includes(p.get('q')!.toLowerCase())) &&
      (!p.has('before') || e.id < Number(p.get('before'))),
    ).slice(0, Number(p.get('limit') ?? 120));
    return route.fulfill({ json: result });
  });
}

test.use({ viewport: { width: 2560, height: 720 }, reducedMotion: 'reduce' });

test('compact shared context preserves complete values beside a readable logbook', async ({ page }, info) => {
  await isolate(page);
  await liveFixture(page);
  await page.route('**/api/events?**', route => route.fulfill({ json: events }));
  await page.goto('/#bitacora');
  const hud = page.getByRole('contentinfo', { name: 'Status' });
  await expect(page.getByText('Expedition event 14', { exact: true })).toBeVisible();
  await page.screenshot({ path: info.outputPath('logbook.png') });
  expect((await hud.boundingBox())!.width).toBeLessThan(260);
  for (const value of [snapshot.state!.location!.name, snapshot.state!.jurisdiction!.name, snapshot.state!.ship!.name, snapshot.state!.shard!.label, '15 active']) {
    const text = hud.getByText(value, { exact: true });
    await expect(text).toBeInViewport({ ratio: 1 });
    expect(await text.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    expect(await text.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(20);
  }
  await expect(hud.getByText('Session', { exact: true })).toBeInViewport();
  expect(await page.getByText('Expedition event 14', { exact: true }).evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(20);
  for (const control of await page.getByRole('main').locator('button, input, select').all()) {
    expect((await control.boundingBox())!.height).toBeGreaterThanOrEqual(48);
    expect(await control.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(18);
  }
});

test('long history scrolls locally while search, categories, sessions, details and pagination stay usable', async ({ page }) => {
  await logbookFixture(page);
  await page.goto('/#bitacora');
  const list = page.getByRole('region', { name: 'Logbook events' });
  const search = page.getByRole('searchbox', { name: 'Search the logbook' });
  const hud = page.getByRole('contentinfo', { name: 'Status' });
  const before = await hud.boundingBox();
  await expect(list.getByText(/^Record /)).toHaveCount(120);
  await list.focus();
  await expect(list).toBeFocused();
  await expect(list).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('End');
  await expect(list.getByText(/^Record 81 —/)).toBeInViewport();
  await expect(search).toBeInViewport({ ratio: 1 });
  const more = page.getByRole('button', { name: 'Load more', exact: true });
  await expect(more).toBeInViewport({ ratio: 1 });
  await more.click();
  await list.focus();
  await page.keyboard.press('End');
  await expect(list.getByText(/^Record 76 —/)).toBeInViewport();
  expect(await hud.boundingBox()).toEqual(before);
  await search.fill('Record 199');
  await expect(list.getByText(/^Record /)).toHaveCount(1);
  await expect(list.getByText(/^Record 199 —/)).toBeInViewport();
  await page.getByRole('main').getByRole('button', { name: 'Travel', exact: true }).click();
  await expect(list.getByText('No events match these filters.', { exact: false })).toBeVisible();
  await search.clear();
  await expect(list.getByText(/^Record /)).toHaveCount(63);
  await page.getByRole('button', { name: 'Show details' }).click();
  await expect(list.getByText('Diagnostic navigation detail')).toBeInViewport();
  await expect(list.getByText('Diagnostic navigation detail')).toHaveCSS('font-size', '20px');
  await page.getByRole('combobox', { name: 'Session', exact: true }).selectOption('2');
  await expect(list.getByText('Archived expedition rendezvous')).toBeInViewport();
  await page.getByRole('combobox', { name: 'Session', exact: true }).selectOption('all');
  await expect(list.getByText('Diagnostic navigation detail')).toBeVisible();
  await expect(list.getByText('Archived expedition rendezvous')).toBeVisible();
});

test('detail event typography outside Edge remains unchanged', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await logbookFixture(page);
  await page.goto('/#bitacora');
  await page.getByRole('button', { name: 'Show details' }).click();
  await expect(page.getByText('Diagnostic navigation detail')).toHaveCSS('font-size', '14px');
});

test('logbook loading, failed history and retry remain readable without losing context', async ({ page }) => {
  await isolate(page);
  await liveFixture(page);
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/events?**', async route => {
    await pending;
    await route.fulfill({ status: 503, json: { error: 'Unavailable' } });
  });
  await page.goto('/#bitacora');
  const loading = page.getByText('Loading events…', { exact: true });
  await expect(loading).toBeVisible();
  expect(await loading.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(18);
  release();
  await expect(page.getByRole('alert')).toContainText('Could not load events.');
  await page.route('**/api/events?**', route => route.fulfill({ json: [] }));
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(page.getByText('No events match these filters.', { exact: false })).toBeVisible();
  await expect(page.getByRole('contentinfo', { name: 'Status' })).toBeInViewport({ ratio: 1 });
});

test('failed pagination keeps its retry visible beside the retained history', async ({ page }) => {
  await logbookFixture(page);
  await page.goto('/#bitacora');
  const list = page.getByRole('region', { name: 'Logbook events' });
  await expect(list.getByText(/^Record 200 —/)).toBeVisible();
  await list.focus();
  await page.keyboard.press('End');
  await page.route('**/api/events?**', route => {
    const params = new URL(route.request().url()).searchParams;
    return params.has('before') ? route.fulfill({ status: 503, json: { error: 'Unavailable' } }) : route.fallback();
  });
  await page.getByRole('button', { name: 'Load more', exact: true }).click();
  const retry = page.getByRole('button', { name: 'Retry', exact: true });
  await expect(retry).toBeInViewport({ ratio: 1 });
  await expect(list.getByText(/^Record 81 —/)).toBeInViewport();
  await page.route('**/api/events?**', route => route.fulfill({ json: history.filter(e => e.id < 81) }));
  await retry.click();
  await list.focus();
  await page.keyboard.press('End');
  await expect(list.getByText(/^Record 76 —/)).toBeInViewport();
});

test('late pagination cannot contaminate a newly filtered logbook', async ({ page }) => {
  await logbookFixture(page);
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  let requested!: () => void;
  const started = new Promise<void>(resolve => { requested = resolve; });
  await page.route('**/api/events?**', async route => {
    if (!new URL(route.request().url()).searchParams.has('before')) return route.fallback();
    requested();
    await pending;
    return route.fulfill({ json: history.filter(e => e.id < 81) });
  });
  await page.goto('/#bitacora');
  const list = page.getByRole('region', { name: 'Logbook events' });
  await expect(list.getByText(/^Record /)).toHaveCount(120);
  await page.getByRole('button', { name: 'Load more', exact: true }).click();
  await started;
  await page.getByRole('searchbox', { name: 'Search the logbook' }).fill('Record 199');
  await expect(list.getByText(/^Record /)).toHaveCount(1);
  const response = page.waitForResponse(r => r.url().includes('before='));
  release();
  await response;
  await expect(list.getByText(/^Record /)).toHaveCount(1);
  await expect(list.getByText(/^Record 76 —/)).toHaveCount(0);
});

for (const viewport of [{ width: 2560, height: 720 }, { width: 2048, height: 576 }, { width: 1707, height: 480 }, { width: 1280, height: 900 }]) {
  test(`logbook languages, themes and stable controls at ${viewport.width}×${viewport.height}`, async ({ page }, info) => {
    await page.setViewportSize(viewport);
    // Language changes remount the view. Exercise history loading rather than
    // relying on an immediate mock response winning the race with End.
    await logbookFixture(page, 250);
    await page.goto('/#bitacora');
    for (const theme of ['RSI', 'Anvil']) {
      await setPreferences(page, { theme });
      for (const lang of ['en', 'es']) {
        await setPreferences(page, { lang });
        const main = page.getByRole('main');
        const search = main.getByRole('searchbox');
        const list = main.getByRole('region');
        await expect(list.getByText(/^Record /)).toHaveCount(120);
        await expect(search).toBeInViewport({ ratio: 1 });
        await expect(main.getByRole('combobox')).toBeInViewport({ ratio: 1 });
        if (viewport.width >= 1600) {
          await list.focus();
          await expect(list).toBeFocused();
          await page.keyboard.press('End');
          await expect(list.getByText(/^Record 81 —/)).toBeInViewport();
          await expect(search).toBeInViewport({ ratio: 1 });
          for (const button of await page.getByRole('navigation').getByRole('button').all()) {
            await expect(button).toBeInViewport({ ratio: 1 });
          }
          const times = list.getByText(/^\d\d:\d\d$/);
          expect(await times.first().evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(18);
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
        await page.screenshot({ path: info.outputPath(`${theme}-${lang}.png`) });
      }
    }
  });
}
