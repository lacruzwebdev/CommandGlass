import { expect, test, type Page } from '@playwright/test';
import { snapshot, setPreferences } from './edge-fixture';
import { controlsFixture } from './mandos-fixture';

test.use({ viewport: { width: 2560, height: 720 }, hasTouch: true, reducedMotion: 'reduce' });
const emit = (page: Page, type: string, data: unknown) => page.evaluate(({ type, data }) =>
  window.dispatchEvent(new CustomEvent('fixture-stream', { detail: { type, data } })), { type, data });
const alert = (id: string, level = 'warn') => ({ id, level, kind: 'crime', title: `Report ${id}`, body: 'Read this report', href: '#combate', ts: new Date().toISOString() });
async function setup(page: Page) {
  await controlsFixture(page);
  await page.goto('/#mandos');
  await expect(page.getByRole('heading', { name: 'Power', exact: true })).toBeVisible();
  // Node and Chromium need not observe the same wall-clock instant on CI.
  await page.clock.install({ time: new Date('2026-11-28T00:00:00Z') });
  await page.clock.pauseAt(new Date('2026-11-29T00:00:00Z'));
}

for (const [kind, duration] of [['confirmation', 4000], ['warning', 8000], ['contract', 14000]] as const) {
  test(`${kind} consumes exactly its visible reading window`, async ({ page }) => {
    await setup(page);
    if (kind === 'confirmation') await page.getByRole('button', { name: 'ATC', exact: true }).click();
    if (kind === 'warning') await emit(page, 'alerts', [alert('timed')]);
    if (kind === 'contract') {
      const next = structuredClone(snapshot);
      next.state!.missions.push({ ...next.state!.missions[0]!, id: 'timed', title: 'Timed contract' });
      await emit(page, 'state', next);
    }
    const notice = page.getByRole(kind === 'warning' ? 'alert' : 'status', { name: 'Notice' });
    await expect(notice).toBeVisible();
    await page.mouse.move(0, 0);
    await page.clock.runFor(duration - 100);
    await expect(notice).toBeVisible();
    await page.clock.runFor(200);
    await expect(notice).toHaveCount(0);
  });
}

test('pointer and keyboard pauses are combined and resume remaining time, never a fresh window', async ({ page }) => {
  await setup(page);
  await emit(page, 'alerts', [alert('paused')]);
  const notice = page.getByRole('alert', { name: 'Notice' });
  await expect(notice).toBeVisible();
  await page.clock.runFor(3000);
  await notice.hover();
  await notice.getByRole('link').focus();
  await page.mouse.move(0, 0);
  await page.clock.runFor(20000);
  await expect(notice).toBeVisible();
  await notice.hover();
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button').first().focus();
  await page.clock.runFor(20000);
  await expect(notice).toBeVisible();
  await page.mouse.move(0, 0);
  await page.clock.runFor(4800);
  await expect(notice).toBeVisible();
  await page.clock.runFor(300);
  await expect(notice).toHaveCount(0);
});

test('dismissing a focused alert lets remaining and future alerts expire', async ({ page }) => {
  await setup(page);
  await page.mouse.move(0, 0);
  await emit(page, 'alerts', [alert('first'), alert('second')]);
  const notice = page.getByRole('alert', { name: 'Notice' });
  await expect(notice).toContainText('Report second');
  await notice.getByRole('button', { name: 'Dismiss alert' }).focus();
  await page.keyboard.press('Enter');
  await expect(notice).toContainText('Report first');
  expect(await notice.evaluate(el => el.contains(document.activeElement))).toBe(false);
  await page.clock.runFor(8100);
  await expect(notice).toHaveCount(0);
  await emit(page, 'alerts', [alert('future')]);
  await expect(notice).toContainText('Report future');
  await page.clock.runFor(8100);
  await expect(notice).toHaveCount(0);
});

test('all three sources stack LIFO without dropping entries or moving controls', async ({ page }) => {
  await setup(page);
  const controls = page.getByRole('region', { name: 'Power', exact: true }).getByRole('button');
  const geometry = () => Promise.all([controls.first(), page.getByRole('navigation', { name: 'Sections' })].map(x => x.boundingBox()));
  const baseline = await geometry();
  await page.getByRole('button', { name: 'ATC', exact: true }).click();
  const status = page.getByRole('status', { name: 'Notice' });
  await expect(status).toContainText('ATC: Input sent');
  await page.clock.runFor(2000);
  const next = structuredClone(snapshot);
  next.state!.missions.push(...['one', 'two'].map(id => ({ ...next.state!.missions[0]!, id, title: `Contract ${id}` })));
  await emit(page, 'state', next);
  await expect(status).toContainText('Contract two');
  await emit(page, 'alerts', [alert('latest', 'danger')]);
  await expect(page.getByRole('alert', { name: 'Notice' })).toContainText('Report latest');
  await expect(page.getByRole('button', { name: 'Dismiss alert' })).toHaveCount(1);
  await expect(page.getByRole('link', { name: 'View briefing' })).toHaveCount(0);
  await page.clock.runFor(60000);
  expect(await geometry()).toEqual(baseline);
  await page.getByRole('button', { name: 'Dismiss alert' }).focus();
  await page.keyboard.press('Enter');
  await expect(status).toContainText('Contract two');
  await status.getByRole('button', { name: 'Dismiss alert' }).focus();
  await page.keyboard.press('Enter');
  await expect(status).toContainText('Contract one');
  await page.clock.runFor(14100);
  await expect(status).toContainText('ATC: Input sent');
  await page.clock.runFor(2100);
  await expect(status).toHaveCount(0);
  expect(await geometry()).toEqual(baseline);
});

test('initial contracts are silent, later cards update and briefing survives navigation', async ({ page }) => {
  await setup(page);
  await expect(page.getByRole('button', { name: 'Dismiss alert' })).toHaveCount(0);
  const next = structuredClone(snapshot);
  const mission = { ...next.state!.missions[0]!, id: 'new', title: 'New rescue' };
  next.state!.missions.push(mission);
  await emit(page, 'state', next);
  await expect(page.getByRole('status', { name: 'Notice' })).toContainText('No reputation data');
  await emit(page, 'state', { ...next, state: { ...next.state, missions: next.state!.missions.map(m =>
    m.id === 'new' ? { ...m, intel: { giver: 'Updated giver', reputation: [{ faction: 'Rescue', amount: 50, scope: 'local' }], rewardMin: 1000 } } : m) } });
  const notice = page.getByRole('status', { name: 'Notice' });
  await expect(notice).toContainText('Updated giver');
  await expect(notice).toContainText('Rescue');
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Now', exact: true }).click();
  await expect(notice).toContainText('New rescue');
  await notice.getByRole('link', { name: 'View briefing' }).click();
  await expect(page).toHaveURL(/#contratos$/);
  await expect(notice).toHaveCount(0);
});

test('incoming errors do not intercept emergency confirmation and closing controls', async ({ page }) => {
  await setup(page);
  await page.getByRole('button', { name: 'Ejection: lift the cover' }).click();
  await emit(page, 'alerts', [alert('emergency', 'danger')]);
  await expect(page.getByRole('alert', { name: 'Notice' })).toBeVisible();
  const eject = page.getByRole('button', { name: 'Ejection, Hold 1.5 s', exact: true });
  await eject.click();
  await page.getByRole('button', { name: 'Ejection: close the cover' }).click();
  await expect(page.getByRole('button', { name: 'Ejection: lift the cover' })).toBeVisible();
});

for (const viewport of [{ width: 2560, height: 720 }, { width: 2048, height: 576 }, { width: 1707, height: 480 }, { width: 1280, height: 960 }]) {
  test(`Spanish themed notice stays below header and clear of navigation at ${viewport.width}`, async ({ page }, info) => {
    await page.setViewportSize(viewport);
    await setup(page);
    await setPreferences(page, { lang: 'es', theme: 'Anvil' });
    await emit(page, 'alerts', [{ ...alert('largo'), title: 'Informe de emergencia para la expedición de rescate de larga distancia', body: 'Revisa la situación antes de continuar con el viaje.' }]);
    const notice = page.getByRole('alert', { name: 'Aviso' });
    await expect(notice).toBeVisible();
    await expect(notice.getByRole('button', { name: 'Cerrar aviso' })).toBeInViewport({ ratio: 1 });
    const box = (await notice.boundingBox())!;
    const header = (await page.getByRole('banner').boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(header.y + header.height);
    const nav = page.getByRole('navigation', { name: 'Secciones' });
    for (const button of await nav.getByRole('button').all()) {
      const rect = (await button.boundingBox())!;
      expect(rect.x + rect.width <= box.x || box.x + box.width <= rect.x || rect.y + rect.height <= box.y || box.y + box.height <= rect.y).toBe(true);
    }
    await info.attach('notice', { body: await page.screenshot(), contentType: 'image/png' });
    await notice.getByRole('button', { name: 'Cerrar aviso' }).tap();
  });
}

test('only global alerts sound and the mute preference survives navigation and reload', async ({ page }) => {
  await controlsFixture(page);
  await page.addInitScript(() => {
    (window as unknown as { beeps: number }).beeps = 0;
    window.AudioContext = class {
      currentTime = 0; destination = {};
      createOscillator() { return { frequency: { value: 0 }, connect: () => ({ connect: () => {} }), start: () => { (window as unknown as { beeps: number }).beeps++; }, stop: () => {} }; }
      createGain() { return { gain: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} } }; }
    } as unknown as typeof AudioContext;
  });
  await page.goto('/#mandos');
  const count = () => page.evaluate(() => (window as unknown as { beeps: number }).beeps);
  await emit(page, 'alerts', [alert('silent')]);
  expect(await count()).toBe(0);
  await page.getByRole('button', { name: 'Turn on alert sound' }).click();
  const enabled = await count();
  await page.getByRole('button', { name: 'ATC', exact: true }).click();
  await expect(page.getByRole('status', { name: 'Notice' })).toContainText('Input sent');
  expect(await count()).toBe(enabled);
  const next = structuredClone(snapshot);
  next.state!.missions.push({ ...next.state!.missions[0]!, id: 'quiet-contract', title: 'Quiet contract' });
  await emit(page, 'state', next);
  await expect(page.getByRole('status', { name: 'Notice' })).toContainText('Quiet contract');
  expect(await count()).toBe(enabled);
  await emit(page, 'alerts', [alert('audible')]);
  await expect.poll(count).toBeGreaterThan(enabled);
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Now', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Turn off alert sound' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Turn off alert sound' })).toBeVisible();
  await page.getByRole('button', { name: 'Turn off alert sound' }).click();
  await emit(page, 'alerts', [alert('muted')]);
  expect(await count()).toBe(0);
});

test('a burst larger than the former limits keeps every report pending', async ({ page }) => {
  await setup(page);
  await emit(page, 'alerts', Array.from({ length: 55 }, (_, index) => alert(String(index), 'danger')));
  const notice = page.getByRole('alert', { name: 'Notice' });
  for (let index = 54; index >= 0; index--) {
    await expect(notice).toContainText(`Report ${index}`);
    await expect(page.getByRole('button', { name: 'Dismiss alert' })).toHaveCount(1);
    await notice.getByRole('button', { name: 'Dismiss alert' }).focus();
    await page.keyboard.press('Enter');
  }
  await expect(notice).toHaveCount(0);
});

test('Controls errors identify the action and remain available after leaving Controls', async ({ page }) => {
  await setup(page);
  await page.route('**/api/controls/send', route => route.fulfill({ json: { ok: false, message: 'Windows rejected input' } }));
  await page.getByRole('button', { name: 'ATC', exact: true }).click();
  const notice = page.getByRole('alert', { name: 'Notice' });
  await expect(notice).toContainText('ATC: Windows rejected input');
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Now', exact: true }).click();
  await page.clock.runFor(60000);
  await expect(notice).toContainText('Controls');
  await notice.getByRole('button', { name: 'Dismiss alert' }).click();
  await expect(notice).toHaveCount(0);
});
