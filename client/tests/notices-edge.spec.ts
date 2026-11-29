import { expect, test, type Locator, type Page } from '@playwright/test';
import { isolate, liveFixture, snapshot, setPreferences } from './edge-fixture';
import { extraFixture, tractorLabel } from './mandos-extra-fixture';

test.use({ viewport: { width: 2560, height: 720 }, hasTouch: true, reducedMotion: 'reduce' });

async function freezeClock(page: Page) {
  // Node and Chromium need not observe the same wall-clock instant on CI.
  // Install at a known earlier time before pausing at the test's fixed date.
  await page.clock.install({ time: new Date('2026-11-28T00:00:00Z') });
  await page.clock.pauseAt(new Date('2026-11-29T00:00:00Z'));
}

async function emit(page: Page, type: string, data: unknown) {
  await page.evaluate(({ type, data }) => window.dispatchEvent(new CustomEvent('fixture-stream', { detail: { type, data } })), { type, data });
}

async function target(control: Locator) {
  await expect(control).toBeInViewport({ ratio: 1 });
  const box = await control.boundingBox();
  expect(box!.width).toBeGreaterThanOrEqual(48);
  expect(box!.height).toBeGreaterThanOrEqual(48);
}

for (const kind of ['alert', 'contract'] as const) {
  test(`${kind} expiry stays paused while pointer remains after focus leaves`, async ({ page }) => {
    await isolate(page);
    await liveFixture(page);
    await page.goto('/');
    await expect(page.getByText('Edge pilot', { exact: true }).first()).toBeVisible();
    await freezeClock(page);
    if (kind === 'alert') {
      await emit(page, 'alerts', [{ id: 'overlap', ts: new Date().toISOString(), kind: 'crime', level: 'danger', title: 'Overlap report', body: 'Read me', href: '#combate' }]);
    } else {
      const next = structuredClone(snapshot);
      next.state!.missions.push({ ...next.state!.missions[0]!, id: 'overlap', title: 'Overlap briefing' });
      await emit(page, 'state', next);
    }
    const notice = kind === 'alert' ? page.getByRole('region', { name: 'Alerts', exact: true }) : page.getByRole('status').filter({ hasText: 'Contract accepted' });
    await notice.hover();
    await notice.getByRole('link').focus();
    await page.getByRole('navigation').getByRole('button').first().focus();
    await page.clock.fastForward(15_000);
    await expect(notice).toBeVisible();
    await notice.getByRole('link').focus();
    await page.mouse.move(0, 0);
    await page.clock.fastForward(15_000);
    await expect(notice).toBeVisible();
    await page.getByRole('navigation').getByRole('button').first().focus();
    await page.clock.fastForward(15_000);
    await expect(notice.getByRole('link')).toHaveCount(0);
  });
}

test('dismissing a focused alert with others remaining lets unattended and future alerts expire', async ({ page }) => {
  await isolate(page);
  await liveFixture(page);
  await page.goto('/');
  await expect(page.getByText('Edge pilot', { exact: true }).first()).toBeVisible();
  await freezeClock(page);
  const report = (id: string) => ({ id, ts: new Date().toISOString(), kind: 'crime', level: 'danger', title: `Report ${id}`, body: 'Read me', href: '#combate' });
  await emit(page, 'alerts', [report('first'), report('second')]);
  const alerts = page.getByRole('region', { name: 'Alerts', exact: true });
  await alerts.getByRole('button', { name: 'Dismiss alert' }).first().focus();
  await page.keyboard.press('Enter');
  await expect(alerts.getByRole('link')).toHaveCount(1);
  expect(await alerts.evaluate(el => el.contains(document.activeElement))).toBe(false);
  // Run the clock continuously so React can commit the focus-removal effect and
  // arm expiry during this window, including on slower CI workers.
  await page.clock.runFor(11_000);
  await expect(alerts.getByRole('link')).toHaveCount(0);
  await emit(page, 'alerts', [report('future')]);
  await expect(alerts.getByRole('link')).toHaveCount(1);
  await page.clock.runFor(11_000);
  await expect(alerts.getByRole('link')).toHaveCount(0);
});

test('live contract and multiple long alerts remain readable, dismissible and leave navigation usable', async ({ page }, info) => {
  await isolate(page);
  await liveFixture(page);
  await page.goto('/');
  await expect(page.getByText('Edge pilot', { exact: true }).first()).toBeVisible();
  // Freeze only timeouts: exercise notices without racing their normal expiry.
  await freezeClock(page);
  const next = structuredClone(snapshot);
  next.state!.missions.push({
    ...next.state!.missions[0]!, id: 'new-contract',
    title: 'Emergency recovery — exceptionally distant research expedition with stranded civilian crew',
  });
  await emit(page, 'state', next);
  const toast = page.getByRole('status').filter({ hasText: 'Contract accepted' });
  await expect(toast).toBeVisible();
  await target(toast.getByRole('button', { name: 'Dismiss alert' }));
  await target(toast.getByRole('link', { name: 'View briefing' }));
  expect(await toast.getByText(/No reputation data/).evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(18);

  await emit(page, 'alerts', ['info', 'good', 'warn', 'danger'].map((level, i) => ({
    id: `notice-${i}`, ts: new Date().toISOString(), kind: 'refinery', level,
    title: `Refinery report ${i + 1} — remote expedition processing`,
    body: 'A very long refinery delivery report with destination details, crew instructions and cargo identification. '.repeat(3),
    href: '#comercio',
  })));
  const alerts = page.getByRole('region', { name: 'Alerts', exact: true });
  await expect(alerts.getByRole('button', { name: 'Dismiss alert' })).toHaveCount(4);
  await page.screenshot({ path: info.outputPath('notices-long-stack.png') });
  const first = alerts.getByRole('link').first();
  expect(await first.locator('strong').evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(20);
  expect(await first.locator('span').evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(18);
  for (const name of ['Controls', 'Map', 'Now']) {
    const nav = page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name, exact: true });
    await nav.tap();
    await expect(nav).toHaveAttribute('aria-current', 'page');
  }
  // Scroll the bounded notice stack to the oldest report, then use its keyboard action.
  const last = alerts.getByRole('link').last();
  await last.focus();
  await target(alerts.getByRole('button', { name: 'Dismiss alert' }).last());
  await expect(last).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#comercio$/);
  await expect(alerts.getByRole('link')).toHaveCount(3);
  while (await alerts.getByRole('button').count()) {
    const close = alerts.getByRole('button').first();
    await close.scrollIntoViewIfNeeded();
    await target(close);
    await close.tap();
  }
  await toast.getByRole('link', { name: 'View briefing' }).tap();
  await expect(page).toHaveURL(/#contratos$/);
  await expect(toast).toHaveCount(0);
  await page.screenshot({ path: info.outputPath('notices-dismissed.png') });
});

test('focused notice actions survive expiry and preferences survive notice navigation', async ({ page }) => {
  await isolate(page);
  await liveFixture(page);
  await page.goto('/');
  await expect(page.getByText('Edge pilot', { exact: true }).first()).toBeVisible();
  await freezeClock(page);
  await setPreferences(page, { theme: 'Anvil' });
  const next = structuredClone(snapshot);
  next.state!.missions.push({ ...next.state!.missions[0]!, id: 'focus-contract', title: 'Keyboard recovery briefing' });
  await emit(page, 'state', next);
  const toast = page.getByRole('status').filter({ hasText: 'Contract accepted' });
  const briefing = toast.getByRole('link', { name: 'View briefing' });
  await briefing.focus();
  await page.clock.fastForward(15_000);
  await expect(briefing).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#contratos$/);
  await expect(page.locator('.app')).toHaveAttribute('data-theme', 'Anvil');

  await emit(page, 'alerts', [{
    id: 'focus-alert', ts: new Date().toISOString(), kind: 'crime', level: 'danger',
    title: 'Danger — hostile contact', body: 'Check the combat report before continuing.', href: '#combate',
  }]);
  const alerts = page.getByRole('region', { name: 'Alerts', exact: true });
  const action = alerts.getByRole('link');
  await action.focus();
  await page.clock.fastForward(11_000);
  await expect(action).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(alerts.getByRole('button', { name: 'Dismiss alert' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(action).toHaveCount(0);
  // A dismissed focused notice must not leave subsequent unattended notices pinned.
  next.state!.missions.push({ ...next.state!.missions[0]!, id: 'later-contract', title: 'Later unattended briefing' });
  await emit(page, 'state', next);
  await emit(page, 'alerts', [{
    id: 'later-alert', ts: new Date().toISOString(), kind: 'refinery', level: 'good',
    title: 'Later unattended report', body: 'Processing complete', href: '#comercio',
  }]);
  await expect(toast).toBeVisible();
  await expect(alerts.getByRole('link')).toHaveCount(1);
  await page.clock.fastForward(15_000);
  await expect(toast).toHaveCount(0);
  await expect(alerts.getByRole('link')).toHaveCount(0);
  const sound = page.getByRole('button', { name: 'Turn on alert sound' });
  await target(sound);
  await sound.tap();
  await expect(page.getByRole('button', { name: 'Turn off alert sound' })).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Turn off alert sound' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.app')).toHaveAttribute('data-theme', 'Anvil');
});

test('incoming notices do not intercept search or emergency close and confirmation controls', async ({ page }) => {
  const sent = await extraFixture(page);
  await page.goto('/#mandos');
  await page.getByRole('button', { name: 'Search any action' }).tap();
  await freezeClock(page);
  await emit(page, 'alerts', Array.from({ length: 4 }, (_, i) => ({
    id: `urgent-${i}`, ts: new Date().toISOString(), kind: 'crime', level: 'danger',
    title: `Urgent report ${i}`, body: 'Hostile contact identified near the expedition destination. '.repeat(6), href: '#combate',
  })));
  const next = structuredClone(snapshot);
  next.state!.missions.push({ ...next.state!.missions[0]!, id: 'overlay-contract', title: 'Incoming emergency recovery contract' });
  await emit(page, 'state', next);
  const search = page.getByRole('searchbox', { name: 'Search action' });
  await search.fill('expedition');
  await page.getByRole('button', { name: tractorLabel, exact: true }).tap();
  await expect.poll(() => sent.at(-1)?.id).toBe('spaceship_salvage.tractor_beam_vehicle_increase_distance');
  await page.getByRole('button', { name: 'Close', exact: true }).tap();
  await page.getByRole('tab', { name: 'Mining', exact: true }).tap();
  await page.getByRole('button', { name: 'Emergency: lift the cover' }).tap();
  await target(page.getByRole('button', { name: 'Close the cover', exact: true }));
  await page.getByRole('button', { name: 'Close the cover', exact: true }).tap();
  await expect(page.getByRole('button', { name: 'Emergency: lift the cover' })).toBeFocused();
});

for (const viewport of [{ width: 2560, height: 720 }, { width: 2048, height: 576 }, { width: 1707, height: 480 }]) {
  test(`Spanish notice details preserve semantic colors and touch navigation at ${viewport.width}${viewport.width < 2560 ? ' (stress)' : ''}`, async ({ page }, info) => {
    await page.setViewportSize(viewport);
    await isolate(page);
    await liveFixture(page);
    await page.goto('/');
    await setPreferences(page, { theme: 'Anvil', lang: 'es' });
    await freezeClock(page);
    const next = structuredClone(snapshot);
    next.state!.missions.push({
      ...next.state!.missions[0]!, id: 'intel-contract', title: 'Operación de recuperación de cargamento y personal civil',
      intel: {
        faction: 'Expedition', giver: 'Centro de coordinación de expediciones de larga distancia',
        rankRequired: 'Senior expedition specialist', reputation: [{ faction: 'Exploration and rescue department', amount: 120, scope: null }],
        rewardMin: 12000, rewardMax: 24000, illegal: true, cooldown: '30 min', blueprints: true, waves: 3,
      },
    });
    await emit(page, 'state', next);
    const toast = page.getByRole('status').filter({ hasText: 'Contrato aceptado' });
    await expect(toast.getByText('Ilegal', { exact: true })).toHaveCSS('color', 'rgb(240, 138, 138)');
    await expect(toast.getByText(/^\+120 rep/)).toHaveCSS('color', 'rgb(111, 209, 138)');
    await expect(toast.getByText('3 oleadas', { exact: true })).toHaveCSS('color', 'rgb(245, 194, 107)');
    await expect(toast.getByText('Puede dar blueprints')).toBeVisible();
    await emit(page, 'alerts', [{
      id: 'spanish-alert', ts: new Date().toISOString(), kind: 'crime', level: 'danger',
      title: 'Aviso de contacto hostil', body: 'Identificación completa del contacto y su nave de expedición. '.repeat(5), href: '#combate',
    }]);
    const alerts = page.getByRole('region', { name: 'Avisos', exact: true });
    await target(alerts.getByRole('button', { name: 'Cerrar aviso' }));
    const nav = page.getByRole('navigation', { name: 'Secciones' });
    await nav.getByRole('button', { name: 'Archivo', exact: true }).tap();
    await expect(nav.getByRole('button', { name: 'Archivo', exact: true })).toHaveAttribute('aria-current', 'page');
    await page.screenshot({ path: info.outputPath('notices-es-anvil.png') });
    await alerts.getByRole('button', { name: 'Cerrar aviso' }).tap();
    await toast.getByRole('button', { name: 'Cerrar aviso' }).scrollIntoViewIfNeeded();
    await target(toast.getByRole('button', { name: 'Cerrar aviso' }));
    await toast.getByRole('button', { name: 'Cerrar aviso' }).tap();
    await expect(toast).toHaveCount(0);
    await expect(page.locator('.app')).toHaveAttribute('data-theme', 'Anvil');
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  });
}
