import { expect, test, type Locator } from '@playwright/test';
import { contractsFixture, missions, title } from './contracts-fixture';

test.use({ viewport: { width: 2560, height: 720 }, hasTouch: true, reducedMotion: 'reduce' });
test('mission refresh failure keeps history visible and offers recovery', async ({ page }, info) => {
  await contractsFixture(page);
  await page.addInitScript(() => {
    const Stream = window.EventSource;
    window.EventSource = class extends Stream {
      constructor(url: string | URL) {
        super(url);
        window.addEventListener('fixture-mission', () => this.dispatchEvent(new MessageEvent('events', {
          data: JSON.stringify([{ id: 900, category: 'mission', summary: 'Updated contract', data: {} }]),
        })));
      }
    };
  });
  await page.goto('/#contratos');
  const history = page.getByRole('region', { name: 'History', exact: true });
  await expect(history.getByText(`${title} 1`, { exact: true })).toBeVisible();
  await page.route('**/api/missions', route => route.fulfill({ status: 503, json: {} }));
  await page.evaluate(() => window.dispatchEvent(new Event('fixture-mission')));
  await expect(page.getByRole('alert')).toContainText('Could not');
  await expect(page.getByRole('alert')).toHaveCSS('font-size', '20px');
  await expect(history.getByText(`${title} 1`, { exact: true })).toBeVisible();
  await page.screenshot({ path: info.outputPath('contracts-refresh-error.png') });
  await page.route('**/api/missions', route => route.fulfill({ json: { ...missions, missions: [] } }));
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(history.getByText('No contracts match. Try removing a filter.')).toBeVisible();
});

async function readable(locator: Locator, size: number) {
  await expect(locator).toBeVisible();
  expect(await locator.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(size);
}

test('long active contracts keep objectives, statistics, factions and history alongside independent lists', async ({ page }, info) => {
  await contractsFixture(page, 4);
  await page.route('**/api/missions', route => route.fulfill({ json: {
    ...missions,
    factions: Array.from({ length: 12 }, (_, i) => ({
      ...missions.factions[0], faction: `Research division ${i + 1}`,
    })),
  } }));
  await page.goto('/#contratos');
  const active = page.getByRole('region', { name: 'In progress', exact: true });
  const summary = page.getByRole('region', { name: 'Summary', exact: true });
  const factions = page.getByRole('region', { name: 'Factions', exact: true });
  const records = page.getByRole('region', { name: 'Contract records', exact: true });
  const objective = active.getByText('Objective 24: Recover expedition supplies from the remote research outpost and return them safely').first();
  await expect(objective).toBeInViewport({ ratio: 1 });
  await expect(summary.getByText('accepted', { exact: true })).toBeInViewport({ ratio: 1 });
  await expect(factions.getByText('Research division 1', { exact: true })).toBeInViewport({ ratio: 1 });
  await expect(records.getByText(`${title} 1`, { exact: true })).toBeInViewport({ ratio: 1 });
  const boxes = await Promise.all([active, summary, factions, records].map(el => el.boundingBox()));
  expect(boxes[0]!.x + boxes[0]!.width).toBeLessThanOrEqual(boxes[1]!.x);
  expect(boxes[1]!.x + boxes[1]!.width).toBeLessThanOrEqual(boxes[3]!.x);
  await page.screenshot({ path: info.outputPath('contracts-simultaneous-context.png') });
  await active.getByRole('article', { name: `Briefing: ${title} 4`, exact: true }).getByText('Tips', { exact: true }).scrollIntoViewIfNeeded();
  await expect(summary.getByText('accepted', { exact: true })).toBeInViewport({ ratio: 1 });
  await expect(factions.getByText('Research division 1', { exact: true })).toBeInViewport({ ratio: 1 });
  const activeScroll = await active.evaluate(el => el.scrollTop);
  expect(activeScroll).toBeGreaterThan(0);
  await factions.getByText('Research division 12', { exact: true }).scrollIntoViewIfNeeded();
  await expect(factions.getByText('Research division 12', { exact: true })).toBeInViewport({ ratio: 1 });
  expect(await active.evaluate(el => el.scrollTop)).toBe(activeScroll);
  await records.getByRole('button', { name: /Show more/ }).tap();
  await records.getByText(`${title} 75`, { exact: true }).scrollIntoViewIfNeeded();
  await expect(records.getByText(`${title} 75`, { exact: true })).toBeInViewport({ ratio: 1 });
  expect(await Promise.all([active, summary, factions, records].map(el => el.boundingBox()))).toEqual(boxes);
  const factionScroll = await factions.evaluate(el => el.scrollTop);
  await page.getByRole('region', { name: 'By type', exact: true }).getByRole('button').last().scrollIntoViewIfNeeded();
  await expect(page.getByRole('region', { name: 'By type', exact: true }).getByRole('button').last()).toBeInViewport({ ratio: 1 });
  expect(await factions.evaluate(el => el.scrollTop)).toBe(factionScroll);
  expect(await active.evaluate(el => el.scrollTop)).toBe(activeScroll);
  await expect(records.getByText(`${title} 75`, { exact: true })).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  await page.screenshot({ path: info.outputPath('contracts-independent-scroll.png') });
});

test('contracts keep readable long titles, filters and independently scrollable history', async ({ page }, info) => {
  await contractsFixture(page);
  await page.goto('/#contratos');
  const history = page.getByRole('region', { name: 'History', exact: true });
  const first = history.getByRole('button', { name: new RegExp(`${title} 1 Completed`) });
  await first.scrollIntoViewIfNeeded();
  await page.screenshot({ path: info.outputPath('contracts.png') });
  await readable(first.getByText(`${title} 1`, { exact: true }), 20);
  expect(await first.getByText(`${title} 1`, { exact: true }).evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  const search = page.getByRole('searchbox', { name: 'Search contracts' });
  await expect(search).toBeInViewport({ ratio: 1 });
  await readable(search, 20);
  await first.click();
  await readable(history.getByText(/^Objective 1:/), 20);
  const controls = await search.boundingBox();
  await history.getByRole('button', { name: 'Show briefing' }).click();
  await readable(history.getByText('125,000–250,000 aUEC'), 20);
  await expect(search).toBeInViewport({ ratio: 1 });
  expect(await search.boundingBox()).toEqual(controls);
  await search.fill('no matching expedition');
  await readable(page.getByText('No contracts match. Try removing a filter.'), 18);
  await search.fill('Objective 24');
  await history.getByRole('button', { name: 'Failed', exact: true }).click();
  await expect(history.getByRole('button', { name: new RegExp(`${title} 2 Failed`) })).toBeVisible();
  await expect(history.getByRole('button', { name: new RegExp(`${title} 1 Completed`) })).toHaveCount(0);
  await history.getByRole('button', { name: 'All', exact: true }).click();
  await page.getByRole('region', { name: 'By type', exact: true }).getByRole('button').first().click();
  await expect(history.getByRole('button', { name: new RegExp(`${title} 2 Failed`) })).toHaveCount(0);
  await history.getByRole('button', { name: /✕/ }).click();
  await history.getByRole('button', { name: /Show more/ }).click();
  const last = history.getByRole('button', { name: new RegExp(`${title} 75 Completed`) });
  await last.scrollIntoViewIfNeeded();
  await expect(last).toBeInViewport();
  await expect(search).toBeInViewport({ ratio: 1 });
  await search.focus();
  await expect(search).toHaveCSS('outline-style', 'solid');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
});

for (const viewport of [{ width: 2560, height: 720 }, { width: 2048, height: 576 }, { width: 1707, height: 480 }, { width: 1280, height: 1000 }]) {
  test(`active briefing, themes and languages at ${viewport.width}×${viewport.height}`, async ({ page }, info) => {
    await page.setViewportSize(viewport);
    await contractsFixture(page, true);
    await page.goto('/#contratos');
    for (const theme of ['RSI', 'Anvil']) {
      await page.getByRole('combobox', { name: /Manufacturer theme|Tema de fabricante/ }).selectOption(theme);
      for (const lang of ['EN', 'ES']) {
        await page.getByRole('button', { name: lang, exact: true }).click();
        const active = page.getByRole('region', { name: lang === 'EN' ? 'In progress' : 'En curso', exact: true });
        const reward = active.getByText(/125[,.]000–250[,.]000 aUEC/);
        await expect(async () => {
          await expect(reward).toBeVisible();
          await reward.scrollIntoViewIfNeeded();
        }).toPass();
        if (viewport.width >= 1600) {
          await readable(reward, 20);
          await readable(active.getByText(lang === 'EN' ? 'Reward' : 'Recompensa', { exact: true }), 18);
          await readable(active.getByText('Objective 24: Recover expedition supplies from the remote research outpost and return them safely').first(), 22);
          const search = page.getByRole('searchbox');
          await expect(search).toBeInViewport({ ratio: 1 });
          const nav = page.getByRole('navigation');
          for (const button of await nav.getByRole('button').all()) await expect(button).toBeInViewport({ ratio: 1 });
          const records = page.getByRole('region', { name: lang === 'EN' ? 'Contract records' : 'Registros de contratos' });
          const before = await records.boundingBox();
          const overview = page.getByRole('region', { name: lang === 'EN' ? 'Factions' : 'Facciones', exact: true });
          await page.keyboard.press('Tab');
          await overview.focus();
          await expect(overview).toHaveCSS('outline-style', 'solid');
          await page.keyboard.press('End');
          // End targets the bottom, not the faction heading above its explanatory text.
          // Wait for native keyboard scrolling so a transient intersection cannot pass.
          await expect.poll(() => overview.evaluate(el => el.scrollHeight - el.clientHeight - el.scrollTop)).toBeLessThanOrEqual(1);
          await expect(overview.getByRole('link', { name: 'api.star-citizen.wiki', exact: true })).toBeInViewport();
          const faction = overview.getByText('microTech independent research and recovery division', { exact: true });
          await faction.scrollIntoViewIfNeeded();
          await expect(faction).toBeInViewport({ ratio: 1 });
          expect(await records.boundingBox()).toEqual(before);
          for (const control of await page.getByRole('region', { name: lang === 'EN' ? 'History' : 'Historial', exact: true }).getByRole('button').all()) {
            const box = await control.boundingBox();
            expect(box!.height).toBeGreaterThanOrEqual(48);
            expect(box!.width).toBeGreaterThanOrEqual(48);
          }
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
        await page.getByRole('navigation').getByRole('button', { name: lang === 'EN' ? 'Now' : 'Ahora', exact: true }).click();
        await page.getByRole('navigation').getByRole('button', { name: lang === 'EN' ? 'Contracts' : 'Contratos', exact: true }).click();
        await expect(page.getByRole('combobox', { name: /Manufacturer theme|Tema de fabricante/ })).toHaveValue(theme);
        await expect(page.getByRole('searchbox', { name: lang === 'EN' ? 'Search contracts' : 'Buscar contratos' })).toBeVisible();
        await page.screenshot({ path: info.outputPath(`active-${theme}-${lang}.png`) });
      }
    }
  });
}

test('loading, failed requests with retry, and empty contracts remain readable', async ({ page }) => {
  await contractsFixture(page);
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/missions', async route => {
    await pending;
    await route.fulfill({ status: 503, json: { error: 'Unavailable' } });
  });
  await page.goto('/#contratos');
  await readable(page.getByText('Loading contracts…'), 18);
  release();
  await readable(page.getByRole('alert'), 18);
  await page.route('**/api/missions', route => route.fulfill({ json: { ...missions, missions: [], kinds: [], factions: [], totals: { total: 0, completed: 0, failed: 0, abandoned: 0, successRate: null } } }));
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await readable(page.getByText('No contracts match. Try removing a filter.'), 18);
  await readable(page.getByText(/^No active contracts/), 18);
});
