import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { contractsFixture, detail, missions } from '../tests/contracts-fixture';
import { combatFixture } from '../tests/combat-review-fixture';
import { tradeFixture } from '../tests/trade-review-fixture';
import { archiveFixture } from '../tests/archive-24-fixture';
import { telemetryFixture } from '../tests/telemetry-fixture';
import { isolate, liveFixture, setPreferences, snapshot } from '../tests/edge-fixture';

const output = resolve(process.env.CG_EVIDENCE ?? 'playwright-evidence/captures');
const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const map = {
  starmap: { source: 'fixture', build: 'test', fetchedAt: '2026-11-27T12:00:00Z', error: null },
  gameBuild: 'test', systems: [{ name: 'Stanton', belts: [], bodies: [
    { id: 'star', name: 'Stanton', kind: 'star', parent: null, x: 0, y: 0 },
    { id: 'arc', name: 'ArcCorp', kind: 'planet', parent: 'star', x: 1000, y: 100 },
  ] }], places: [], route: [], routeSessionId: null, current: null, jumps: [],
};

for (const theme of ['Anvil', 'RSI']) for (const section of ['telemetria', 'contratos', 'combate', 'comercio', 'mapa', 'archivo']) {
  test(`unified headers and notices ${theme}/${section}`, async ({ page }) => {
    await page.setViewportSize({ width: 2560, height: 720 });
    if (section === 'telemetria') await telemetryFixture(page);
    if (section === 'contratos') await contractsFixture(page, 3);
    if (section === 'combate') await combatFixture(page);
    if (section === 'comercio') await tradeFixture(page);
    if (section === 'archivo') await archiveFixture(page);
    if (section === 'mapa') {
      await isolate(page);
      await liveFixture(page);
      await page.route('**/api/map', route => route.fulfill({ json: map }));
    }
    await page.route('**/api/controls/focus', route => route.fulfill({ json: { focused: true, available: true } }));
    await page.goto(`/#${section}`);
    await setPreferences(page, { lang: 'en', theme });
    await expect(page.locator('.block-header').first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    mkdirSync(output, { recursive: true });
    const files: string[] = [];
    const capture = async (state: string) => {
      const name = `${theme}-${section}-${state}-2560x720.png`;
      await page.screenshot({ path: resolve(output, name), animations: 'disabled' });
      files.push(name);
    };
    await capture('panels');
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('fixture-stream', { detail: {
      type: 'alerts', data: [{ id: 'evidence-warning', level: 'warn', kind: 'crime',
        title: 'Navigation remains available', body: 'A shared warning above the useful area.', href: '#combate' }],
    } })));
    await expect(page.getByRole('alert', { name: 'Notice' })).toBeVisible();
    await capture('warning');
    const next = structuredClone(snapshot);
    if (section === 'contratos') next.state!.missions = Array.from({ length: 3 }, (_, i) => ({
      ...snapshot.state!.missions[0]!, id: `contract-${i}`, title: `Expedition recovery ${i + 1}`,
    }));
    next.state!.missions.push({ ...next.state!.missions[0]!, id: 'evidence-contract', title: 'Expedition rescue briefing' });
    await page.route('**/api/missions/evidence-contract', route => route.fulfill({ json: detail({
      ...missions.missions[0]!, id: 'evidence-contract', title: 'Expedition rescue briefing',
    }) }));
    await page.evaluate(data => window.dispatchEvent(new CustomEvent('fixture-stream', { detail: { type: 'state', data } })), next);
    await expect(page.getByRole('status', { name: 'Notice' })).toContainText('Expedition rescue briefing');
    await capture('contract-over-warning');
    await page.getByRole('button', { name: 'Dismiss alert' }).click();
    await expect(page.getByRole('alert', { name: 'Notice' })).toBeVisible();
    await capture('warning-restored');
    writeFileSync(resolve(output, `${theme}-${section}.json`), JSON.stringify({
      commit: git('rev-parse', 'HEAD'), branch: git('branch', '--show-current'), workingTree: git('status', '--porcelain'),
      viewport: { width: 2560, height: 720 }, theme, lang: 'en', simulated: true,
      fixtures: ['client/tests/edge-fixture.ts', `client/evidence/unification.spec.ts (${section})`],
      snapshot, ...(section === 'mapa' ? { map } : {}), files,
      reference: 'Issue #49 / existing ShipColumn POWER and ship-console.css; no external image.',
    }, null, 2));
  });
}
