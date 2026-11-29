import { test, expect } from '@playwright/test';
import { startDesktop } from './harness';
import type { Page } from '@playwright/test';

const messages = (page: Page, event: string) => page.evaluate(event =>
  (window as any).liveMessages.filter((m: any) => m.event === event).map((m: any) => m.data), event);

test('two windows recover live subscriptions without reload, duplicates or retired-worker messages', async () => {
  const desktop = await startDesktop();
  try {
    await expect.poll(() => desktop.app.windows().length).toBe(2);
    const pages = desktop.app.windows();
    for (const page of pages) {
      await page.waitForFunction(() => Boolean(window.commandglassApplication));
      await page.evaluate(() => {
        (window as any).liveMessages = [];
        (window as any).stopLive = window.commandglassApplication!.subscribeLive(message => {
          (window as any).liveMessages.push(message);
        });
      });
      await expect.poll(() => page.evaluate(() => (window as any).liveMessages))
        .toEqual(expect.arrayContaining([expect.objectContaining({ event: 'state' }), { event: 'connection', data: true }]));
    }
    const consolePage = pages.find(p => !p.url().includes('escritorio'))!;
    const settings = pages.find(p => p !== consolePage)!;
    const sseState = await consolePage.evaluate(() => new Promise(resolve => {
      const stream = new EventSource('/api/stream');
      stream.addEventListener('state', event => {
        resolve(JSON.parse((event as MessageEvent).data));
        stream.close();
      }, { once: true });
    }));
    expect(sseState).toEqual((await messages(consolePage, 'state'))[0]);
    await desktop.control('log', 180_000);
    for (const page of pages) {
      await expect.poll(async () => (await messages(page, 'events')).flat().length).toBe(1);
      expect((await messages(page, 'alerts')).flat()).toEqual([]);
    }
    await desktop.control('log', 0);
    for (const page of pages) {
      await expect.poll(async () => (await messages(page, 'events')).flat().length).toBe(2);
      await expect.poll(async () => (await messages(page, 'alerts')).flat().length).toBe(1);
      expect((await messages(page, 'state')).at(-1)).toMatchObject({ state: { build: '10000055' }, status: { active: true } });
    }
    expect(await messages(consolePage, 'events')).toEqual(await messages(settings, 'events'));
    await consolePage.evaluate(() => { (window as any).presentationMarker = 'retained'; });
    await desktop.app.evaluate(() => (globalThis as any).fixtureRestart());
    for (const page of pages) {
      await expect.poll(() => page.evaluate(() =>
        (window as any).liveMessages.filter((m: any) => m.event === 'connection').map((m: any) => m.data),
      )).toEqual([true, false, true]);
    }
    expect(await consolePage.evaluate(() => (window as any).presentationMarker)).toBe('retained');
    expect((await messages(consolePage, 'state')).at(-1)).toMatchObject({ state: { build: '10000055' } });
    // Restart's initial reading does not turn persisted historical events into notices.
    expect((await messages(consolePage, 'alerts')).flat()).toHaveLength(1);
    await desktop.app.evaluate(() => (globalThis as any).fixtureLate());
    for (const page of pages) {
      await page.evaluate(() => window.commandglassApplication!.balance());
      expect(await page.evaluate(() => (window as any).liveMessages.some((m: any) => m.data === 'retired'))).toBe(false);
    }
    await settings.close();
    await desktop.app.evaluate(() => (globalThis as any).fixtureRestart());
    await expect.poll(() => consolePage.evaluate(() =>
      (window as any).liveMessages.filter((m: any) => m.event === 'connection').map((m: any) => m.data),
    )).toEqual([true, false, true, false, true]);
    expect((await consolePage.evaluate(() => window.commandglassApplication!.balance())).status).toBe(200);
    await desktop.control('log', 0);
    await expect.poll(async () => (await messages(consolePage, 'events')).flat().length).toBe(3);
    await expect.poll(async () => (await messages(consolePage, 'alerts')).flat().length).toBe(2);
    await consolePage.evaluate(() => { (window as any).stopLive(); (window as any).stopLive(); });
    await desktop.control('log', 0);
    // Round-trip barrier: subsequent live messages cannot enter a canceled consumer.
    await consolePage.evaluate(() => window.commandglassApplication!.balance());
    expect((await messages(consolePage, 'events')).flat()).toHaveLength(3);
  } finally { await desktop.close(); }
});

test('React renders live notices over IPC with HTTP live transports blocked', async () => {
  const desktop = await startDesktop();
  try {
    await expect.poll(() => desktop.app.windows().length).toBe(2);
    const page = desktop.app.windows().find(p => !p.url().includes('escritorio'))!;
    let httpLive = 0;
    await page.route(/\/api\/(?:stream|state)(?:\?|$)/, route => { httpLive++; return route.abort(); });
    await page.reload();
    await expect(page.getByText('Live', { exact: true })).toBeVisible();
    await desktop.control('log', 0);
    await expect(page.getByText('Blueprint received', { exact: true })).toBeVisible();
    expect(httpLive).toBe(0);
  } finally { await desktop.close(); }
});
