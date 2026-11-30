import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { contractsFixture, detail, missions } from '../tests/contracts-fixture';
import { combatFixture } from '../tests/combat-review-fixture';
import { tradeFixture } from '../tests/trade-review-fixture';
import { archiveFixture } from '../tests/archive-24-fixture';
import { telemetry, telemetryFixture } from '../tests/telemetry-fixture';
import { events, isolate, liveFixture, setPreferences, snapshot } from '../tests/edge-fixture';
import { contactsFixture, longName } from '../tests/contacts-fixture';
import { controlsFixture } from '../tests/mandos-fixture';

const output = resolve(process.env.CG_EVIDENCE ?? 'playwright-evidence/captures');
const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim();
test.use({ reducedMotion: 'reduce' });
const map = {
  starmap: { source: 'fixture', build: 'test', fetchedAt: '2026-11-27T12:00:00Z', error: null },
  gameBuild: 'test', systems: [{ name: 'Stanton', belts: [], bodies: [
    { id: 'star', name: 'Stanton', kind: 'star', parent: null, x: 0, y: 0 },
    { id: 'arc', name: 'ArcCorp', kind: 'planet', parent: 'star', x: 1000, y: 100 },
  ] }], places: [], route: [], routeSessionId: null, current: null, jumps: [],
};

const themes = ['Anvil', 'RSI', 'Grey', 'Drake'];
for (const theme of themes) for (const section of ['telemetria', 'contratos', 'combate', 'comercio', 'mapa', 'archivo']) {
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
    if (section === 'comercio') await expect(page.getByRole('region', { name: 'Search commodity' })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    mkdirSync(output, { recursive: true });
    const files: string[] = [];
    const capture = async (state: string) => {
      const name = `${theme}-${section}-${state}-2560x720.png`;
      await page.screenshot({ path: resolve(output, name), animations: 'disabled' });
      files.push(name);
    };
    await capture('panels');
    const cards = await page.locator('.headed-panel').evaluateAll(elements => elements.map(card => {
      const header = card.querySelector(':scope > .block-header, :scope > .block-header-row');
      const body = card.querySelector(':scope > .panel-body');
      return {
        title: header?.textContent, card: card.getBoundingClientRect().toJSON(),
        header: header?.getBoundingClientRect().toJSON(), body: body?.getBoundingClientRect().toJSON(),
        cardCut: getComputedStyle(card).clipPath,
        headerCut: header && getComputedStyle(header.matches('.block-header') ? header : header.querySelector('.block-header')!).clipPath,
      };
    }));
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('fixture-stream', { detail: {
      type: 'alerts', data: [{ id: 'evidence-warning', level: 'warn', kind: 'crime',
        title: 'Navigation remains available', body: 'A shared warning above the useful area.', href: '#combate' }],
    } })));
    await expect(page.getByRole('alert', { name: 'Notice' })).toBeVisible();
    const warningGeometry = await page.getByRole('alert', { name: 'Notice' }).boundingBox();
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
    const contractGeometry = await page.getByRole('status', { name: 'Notice' }).boundingBox();
    await capture('contract-over-warning');
    await page.getByRole('button', { name: 'Dismiss alert' }).click();
    await expect(page.getByRole('alert', { name: 'Notice' })).toBeVisible();
    await capture('warning-restored');
    await page.getByRole('button', { name: 'Dismiss alert' }).click();
    // Include cards below the first screen, notably Archive's historical totals.
    const captureCards = async (state = 'card') => {
      for (const [index, card] of (await page.locator('.headed-panel').all()).entries()) {
        const name = `${theme}-${section}-${state}-${index + 1}-2560x720.png`;
        await card.screenshot({ path: resolve(output, name), animations: 'disabled' });
        files.push(name);
      }
    };
    await captureCards();
    if (section === 'mapa') {
      for (const name of ['Route', 'Jumps']) {
        await page.getByRole('button', { name, exact: true }).click();
        await capture(name.toLowerCase());
        await captureCards(name.toLowerCase());
      }
    }
    if (section === 'telemetria') {
      await page.getByRole('tab', { name: 'Debug', exact: true }).click();
      await expect(page.getByRole('region', { name: 'Stream', exact: true })).toBeVisible();
      await capture('debug');
      await captureCards('debug-card');
      await page.getByRole('button', { name: 'How to turn on telemetry' }).click();
      await capture('help');
      await captureCards('help-card');
      const foot = telemetry();
      await page.route('**/api/telemetry*', route => route.fulfill({ json: {
        ...foot, vehicle: null, weapons: null, actor: { ...foot.actor, locomotion: 1 },
      } }));
      await page.reload();
      await setPreferences(page, { lang: 'en', theme });
      await page.getByRole('tab', { name: 'Panel', exact: true }).click();
      await expect(page.getByRole('region', { name: 'Physical status', exact: true })).toBeVisible();
      await capture('on-foot');
      await captureCards('on-foot-card');
    }
    writeFileSync(resolve(output, `${theme}-${section}.json`), JSON.stringify({
      commit: git('rev-parse', 'HEAD'), branch: git('branch', '--show-current'), workingTree: git('status', '--porcelain'),
      viewport: { width: 2560, height: 720 }, theme, lang: 'en', simulated: true,
      fixtures: ['client/tests/edge-fixture.ts', `client/evidence/unification.spec.ts (${section})`],
      snapshot, ...(section === 'mapa' ? { map } : {}), files, cards, warningGeometry, contractGeometry,
      reference: 'Issue #50 textual specification and existing POWER component. User explicitly waived the original image.',
    }, null, 2));
  });
}

for (const theme of themes) test(`Now, logbook and contacts ${theme}`, async ({ page }) => {
  mkdirSync(output, { recursive: true });
  await page.setViewportSize({ width: 2560, height: 720 });
  await contactsFixture(page);
  await page.route('**/api/events?**', route => route.fulfill({ json: events }));
  const files = [];
  for (const [section, ready] of [['ahora', 'Active contracts'], ['bitacora', 'Logbook events'], ['contactos', 'Contact details']]) {
    await page.goto(`/#${section === 'contactos' ? `contactos/${longName}` : section}`);
    await setPreferences(page, { lang: 'en', theme });
    const region = page.getByRole('region', { name: ready, exact: true });
    await expect(region).toContainText(section === 'ahora' ? 'Rescue contract' : section === 'bitacora' ? 'Expedition event' : longName);
    await page.evaluate(() => document.fonts.ready);
    const filename = `${theme}-${section}-2560x720.png`;
    await page.screenshot({ path: resolve(output, filename), animations: 'disabled' });
    files.push(filename);
  }
  writeFileSync(resolve(output, `${theme}-live-panels.json`), JSON.stringify({
    commit: git('rev-parse', 'HEAD'), branch: git('branch', '--show-current'), workingTree: git('status', '--porcelain'),
    viewport: page.viewportSize(), theme, lang: 'en', simulated: true, snapshot, events,
    contacts: 'client/tests/contacts-fixture.ts', files,
  }, null, 2));
});

for (const theme of themes) for (const lang of ['en', 'es']) {
  test(`notice geometry and emergency layering ${theme}/${lang}`, async ({ page }) => {
    await page.setViewportSize({ width: 2560, height: 720 });
    await controlsFixture(page);
    await page.goto('/#mandos');
    await setPreferences(page, { lang, theme });
    await page.evaluate(() => document.fonts.ready);
    const power = page.getByRole('region', { name: lang === 'en' ? 'Power' : 'Energía', exact: true });
    await expect(power).toBeVisible();
    const original = await power.boundingBox();
    // Accessible cover labels follow the selected application language.
    const emergency = page.locator('.ship-emergency');
    const covers = emergency.locator('button[aria-expanded]');
    await expect(covers).toHaveCount(2);
    await covers.first().click();
    await covers.last().click();
    const controlsGeometry = () => page.locator('.ship-column button').evaluateAll(buttons =>
      buttons.map(button => button.getBoundingClientRect().toJSON()));
    const controlsBeforeWarning = await controlsGeometry();
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('fixture-stream', { detail: {
      type: 'alerts', data: [{ id: 'evidence-emergency', level: 'danger', kind: 'crime',
        title: 'Emergency / Emergencia', body: 'Open covers remain operable above this warning. '.repeat(30) }],
    } })));
    const notice = page.locator('.unified-notice');
    await expect(notice).toBeVisible();
    const noticeGeometry = await notice.boundingBox();
    const controlsDuringWarning = await controlsGeometry();
    expect(controlsDuringWarning).toEqual(controlsBeforeWarning);
    const hitTests = [];
    for (const cover of await covers.all()) {
      const reachable = await cover.evaluate(el => {
        const box = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
      });
      expect(reachable).toBe(true);
      hitTests.push({ label: await cover.getAttribute('aria-label'), box: await cover.boundingBox(), reachable });
    }
    expect(await power.boundingBox()).toEqual(original);
    mkdirSync(output, { recursive: true });
    const files = [`${theme}-${lang}-emergency-over-notice.png`, `${theme}-${lang}-notice-covers-closed.png`];
    await page.screenshot({ path: resolve(output, files[0]), animations: 'disabled' });
    await covers.first().click();
    await covers.last().click();
    expect(await notice.boundingBox()).toEqual(noticeGeometry);
    await page.screenshot({ path: resolve(output, files[1]), animations: 'disabled' });
    writeFileSync(resolve(output, `${theme}-${lang}-emergency-geometry.json`), JSON.stringify({
      commit: git('rev-parse', 'HEAD'), branch: git('branch', '--show-current'), workingTree: git('status', '--porcelain'),
      viewport: { width: 2560, height: 720 }, theme, lang, simulated: true,
      fixtures: ['client/tests/mandos-fixture.ts', 'client/tests/edge-fixture.ts'],
      powerBefore: original, powerAfter: await power.boundingBox(), controlsBeforeWarning, controlsDuringWarning, noticeGeometry, hitTests, files,
      reference: 'Issue #50 textual specification; original image waived by user.',
    }, null, 2));
  });
}
