import { expect, test } from '@playwright/test';
import { startDesktop } from './harness';
import { existsSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

for (const lifecycle of ['reload', 'crash'] as const) {
  test(`a second window cannot steal a hold; ${lifecycle} releases the owner`, { tag: '@ipc-lifecycle' }, async () => {
    const desktop = await startDesktop();
    try {
      const [owner, other] = desktop.app.windows();
      const directory = await desktop.app.evaluate(() => (globalThis as any).fixtureDirectory as string);
      const journal = () => readFileSync(join(directory, 'key-events'), 'utf8').trim().split(/\r?\n/);
      const send = (page: typeof owner, phase: 'down' | 'up') => page!.evaluate(phase =>
        window.commandglassApplication!.controlSend({ id: 'spaceship_power.v_engineering_assignment_engine_increase', phase }), phase);
      expect(await send(owner, 'down')).toMatchObject({ body: { ok: true } });
      expect(await send(other, 'down')).toMatchObject({ body: { ok: false } });
      await send(other, 'up');
      await owner!.evaluate(() => {
        location.hash = 'archivo';
        document.body.appendChild(document.createElement('iframe')).src = 'about:blank';
      });
      expect(journal()).toEqual(['down 49']);
      if (lifecycle === 'reload') await owner!.reload();
      else await (await desktop.app.browserWindow(owner!)).evaluate(w => w.webContents.forcefullyCrashRenderer());
      await expect.poll(journal).toEqual(['down 49', 'up 49']);
      expect(await send(other, 'down')).toMatchObject({ body: { ok: true } });
      expect(await send(other, 'up')).toMatchObject({ body: { ok: true } });
      expect(journal()).toEqual(['down 49', 'up 49', 'down 49', 'up 49']);
    } finally { await desktop.close(); }
  });
}

test('Controls reads the custom catalogue and game focus through the desktop bridge', async () => {
  const desktop = await startDesktop();
  try {
    await expect.poll(() => desktop.app.windows().length).toBe(2);
    for (const page of desktop.app.windows()) {
      expect((await page.evaluate(() => window.commandglassApplication!.controlCatalog())).body)
        .toMatchObject({ available: true, catalog: { maps: [{ actions: expect.arrayContaining([
          expect.objectContaining({ id: 'seat_general.v_eject', custom: true, keys: ['n'] }),
        ]) }] } });
      expect((await page.evaluate(() => window.commandglassApplication!.controlFocus())).body)
        .toEqual({ focused: true, foreground: 'StarCitizen', available: true });
    }
  } finally { await desktop.close(); }
});

test('helper releases a held key on worker death, without confirmation or replay', async () => {
  const desktop = await startDesktop();
  try {
    await expect.poll(() => desktop.app.windows().length).toBe(2);
    const directory = await desktop.app.evaluate(() => (globalThis as any).fixtureDirectory as string);
    const journal = join(directory, 'key-events');
    const events = () => existsSync(journal) ? readFileSync(journal, 'utf8').trim().split(/\r?\n/) : [];
    writeFileSync(join(directory, 'delay-key-ack'), '');
    const page = desktop.app.windows()[0]!;
    const down = page.evaluate(() => window.commandglassApplication!.controlSend({ id: 'seat_general.v_eject', phase: 'down', confirm: true }));
    await expect.poll(events).toEqual(['down 49']);
    await desktop.app.evaluate(() => (globalThis as any).fixtureRestart());
    expect(await down).toMatchObject({ body: { ok: false, reason: 'indeterminate' } });
    unlinkSync(join(directory, 'delay-key-ack'));
    await expect.poll(events).toEqual(['down 49', 'up 49']);
    expect((await page.evaluate(() => window.commandglassApplication!.controlFocus())).status).toBe(200);
    expect(events()).toEqual(['down 49', 'up 49']);
    await desktop.app.evaluate(() => (globalThis as any).fixtureKill());
    await expect.poll(() => page.evaluate(() => window.commandglassApplication.controlFocus())).toMatchObject({ status: 503 });
    expect(await page.evaluate(() => window.commandglassApplication.controlSend({ id: 'seat_general.v_eject', phase: 'up' })))
      .toMatchObject({ status: 503, body: { reason: 'indeterminate' } });
  } finally { await desktop.close(); }
});

test('closing the sending window releases its unacknowledged hold while settings stays usable', async () => {
  const desktop = await startDesktop();
  try {
    const consolePage = desktop.app.windows().find(page => !page.url().includes('desktop.html'))!;
    const settings = desktop.app.windows().find(page => page !== consolePage)!;
    const directory = await desktop.app.evaluate(() => (globalThis as any).fixtureDirectory as string);
    const gate = join(directory, 'delay-key-ack');
    const journal = join(directory, 'key-events');
    const events = () => existsSync(journal) ? readFileSync(journal, 'utf8').trim().split(/\r?\n/) : [];
    writeFileSync(gate, '');
    await consolePage.evaluate(() => { void window.commandglassApplication!.controlSend({
      id: 'spaceship_power.v_engineering_assignment_engine_increase', phase: 'down',
    }); });
    await expect.poll(events).toEqual(['down 49']);
    const blocked = join(directory, 'block-worker');
    writeFileSync(blocked, '');
    await desktop.control('block-worker');
    await consolePage.close();
    unlinkSync(gate);
    await expect.poll(events, { timeout: 3000 }).toEqual(['down 49', 'up 49']);
    unlinkSync(blocked);
    expect((await settings.evaluate(() => window.commandglassApplication!.controlFocus())).status).toBe(200);
    expect(events()).toEqual(['down 49', 'up 49']);
  } finally { await desktop.close(); }
});

test('only bound, confirmed actions reach the helper; delivery never changes the game observation', async () => {
  const desktop = await startDesktop();
  try {
    await expect.poll(() => desktop.app.windows().length).toBe(2);
    const page = desktop.app.windows()[0]!;
    await desktop.control('telemetry-zero');
    const send = (id: string, confirm = false) => page.evaluate(args => window.commandglassApplication!.controlSend(args),
      { id, phase: 'tap' as const, confirm });
    expect(await send('missing')).toMatchObject({ status: 404, body: { ok: false } });
    expect(await send('seat_general.unbound')).toMatchObject({ body: { ok: false, reason: 'unbound' } });
    expect(await send('seat_general.mouse')).toMatchObject({ body: { ok: false, reason: 'unbound' } });
    expect(await send('seat_general.v_eject')).toMatchObject({ status: 409, body: { reason: 'confirm' } });
    expect(await send('seat_general.v_eject', true)).toMatchObject({ status: 200, body: { ok: true } });
    const directory = await desktop.app.evaluate(() => (globalThis as any).fixtureDirectory as string);
    expect(readFileSync(join(directory, 'key-events'), 'utf8').trim().split(/\r?\n/))
      .toEqual(['down 49', 'up 49', 'down 49', 'up 49']); // custom N, double-tap plan
    expect((await page.evaluate(() => window.commandglassApplication!.telemetry())).body)
      .toMatchObject({ vehicle: { speed: 0, power: Array(9).fill(false) } });
    expect(await page.evaluate(() => window.commandglassApplication!.controlSend(
      { id: 'seat_general.v_eject', phase: 'tap', confirm: true, keys: ['other'] } as any))).toMatchObject({ status: 400 });
    await page.goto('data:text/html,Untrusted');
    expect(await send('seat_general.v_eject', true)).toMatchObject({ status: 403 });
  } finally { await desktop.close(); }
});

test('console holds use IPC and release after focus and catalogue loss', async () => {
  const desktop = await startDesktop();
  try {
    await expect.poll(() => desktop.app.windows().length).toBe(2);
    const page = desktop.app.windows().find(p => !p.url().includes('desktop.html'))!;
    const http: string[] = [];
    await page.route('**/api/controls**', route => { http.push(route.request().url()); return route.abort(); });
    await page.reload();
    await page.evaluate(() => { location.hash = 'mandos'; });
    await expect(page.getByRole('img', { name: 'Game ready' })).toBeVisible();
    const directory = await desktop.app.evaluate(() => (globalThis as any).fixtureDirectory as string);
    const journal = join(directory, 'key-events');
    const events = () => existsSync(journal) ? readFileSync(journal, 'utf8').trim().split(/\r?\n/) : [];
    await page.getByRole('button', { name: 'Increase Engines, While held', exact: true }).dispatchEvent('pointerdown');
    await expect.poll(events).toEqual(['down 49']);
    writeFileSync(join(directory, 'unfocused'), '');
    await desktop.control('remove-hold-binding');
    await expect(page.getByRole('img', { name: 'Game not focused' })).toBeVisible();
    await expect.poll(events).toEqual(['down 49', 'up 49']);
    const send = () => page.evaluate(() => window.commandglassApplication!.controlSend({ id: 'seat_general.v_eject', phase: 'tap', confirm: true }));
    expect(await send()).toMatchObject({ body: { ok: false, reason: 'not-focused' } });
    expect(events()).toEqual(['down 49', 'up 49']);
    expect(http).toEqual([]);
  } finally { await desktop.close(); }
});

test('a surviving console reloads the binding catalogue when its worker reconnects', async () => {
  const desktop = await startDesktop();
  try {
    await expect.poll(() => desktop.app.windows().length).toBe(2);
    const page = desktop.app.windows().find(p => !p.url().includes('desktop.html'))!;
    await desktop.control('remove-hold-binding');
    await page.evaluate(() => { location.hash = 'mandos'; });
    const hold = page.getByRole('button', { name: 'Increase Engines, While held', exact: true });
    await expect(page.getByRole('button', { name: /^Increase Engines.*Unavailable/ })).toBeVisible();
    await desktop.app.evaluate(() => (globalThis as any).fixtureRestart());
    await expect(hold).toBeVisible();
  } finally { await desktop.close(); }
});

test('restarts disarm ejection but retain the open cover and selected MFD page', async () => {
  const desktop = await startDesktop();
  try {
    const page = desktop.app.windows().find(p => !p.url().includes('desktop.html'))!;
    const directory = await desktop.app.evaluate(() => (globalThis as any).fixtureDirectory as string);
    await page.evaluate(() => { location.hash = 'mandos'; });
    await expect(page.getByRole('img', { name: 'Game ready' })).toBeVisible();
    await page.getByRole('navigation', { name: 'Ship MFD pages' }).getByRole('button', { name: 'Salvage' }).click();
    await page.getByRole('button', { name: 'Ejection: lift the cover' }).click();
    const eject = page.getByRole('button', { name: 'Ejection, Hold 1.5 s', exact: true });
    await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') });
    await page.clock.pauseAt(new Date('2026-01-01T12:00:01Z'));
    await eject.dispatchEvent('pointerdown');
    for (let restart = 0; restart < 2; restart++) {
      await desktop.app.evaluate(() => (globalThis as any).fixtureRestart());
      await desktop.app.evaluate(() => (globalThis as any).fixtureLate());
      await expect(eject).toBeEnabled();
      await expect(page.getByRole('heading', { name: 'Salvage', exact: true })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Ejection: close the cover' })).toBeVisible();
    }
    await page.clock.runFor(2000);
    await page.evaluate(() => window.commandglassApplication!.controlFocus());
    expect(existsSync(join(directory, 'key-events'))).toBe(false);
  } finally { await desktop.close(); }
});

test('an unacknowledged down times out; its ordered release still reaches the helper once', async () => {
  const desktop = await startDesktop();
  try {
    await expect.poll(() => desktop.app.windows().length).toBe(2);
    const directory = await desktop.app.evaluate(() => (globalThis as any).fixtureDirectory as string);
    const gate = join(directory, 'delay-key-ack');
    writeFileSync(gate, '');
    const page = desktop.app.windows()[0]!;
    const request = { id: 'spaceship_power.v_engineering_assignment_engine_increase' };
    const down = page.evaluate(request => window.commandglassApplication!.controlSend({ ...request, phase: 'down' }), request);
    await expect.poll(() => existsSync(join(directory, 'key-events'))).toBe(true);
    const up = page.evaluate(request => window.commandglassApplication!.controlSend({ ...request, phase: 'up' }), request);
    expect(await down).toMatchObject({ body: { ok: false, reason: 'indeterminate' } });
    unlinkSync(gate);
    expect(await up).toMatchObject({ body: { ok: true } });
    expect(readFileSync(join(directory, 'key-events'), 'utf8').trim().split(/\r?\n/)).toEqual(['down 49', 'up 49']);
  } finally { await desktop.close(); }
});

test('navigation discards an unsent hold queued behind a previous gesture', async () => {
  const desktop = await startDesktop();
  try {
    await expect.poll(() => desktop.app.windows().length).toBe(2);
    const directory = await desktop.app.evaluate(() => (globalThis as any).fixtureDirectory as string);
    const gate = join(directory, 'delay-key-ack');
    const journal = join(directory, 'key-events');
    const page = desktop.app.windows().find(p => !p.url().includes('desktop.html'))!;
    await page.evaluate(() => { location.hash = 'mandos'; });
    const hold = page.getByRole('button', { name: 'Increase Engines, While held', exact: true });
    await expect(page.getByRole('img', { name: 'Game ready' })).toBeVisible();
    writeFileSync(gate, '');
    await hold.dispatchEvent('pointerdown');
    await expect.poll(() => existsSync(journal)).toBe(true);
    await hold.dispatchEvent('pointerup');
    await hold.dispatchEvent('pointerdown');
    await page.getByRole('tab', { name: 'Assists', exact: true }).click();
    unlinkSync(gate);
    // A new gesture on this action goes through the same per-action queue;
    // its completion proves all earlier work has drained.
    await hold.dispatchEvent('pointerdown');
    await hold.dispatchEvent('pointerup');
    await expect.poll(() => readFileSync(journal, 'utf8').trim().split(/\r?\n/)).toEqual(['down 49', 'up 49', 'down 49', 'up 49']);
  } finally { await desktop.close(); }
});
