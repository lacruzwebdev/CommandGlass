import { test, expect } from '@playwright/test';
import { startDesktop } from './harness';

test('Contacts lists, opens and saves notes over IPC, recovering persisted notes after reopening', async () => {
  const desktop = await startDesktop();
  try {
    await expect.poll(() => desktop.app.windows().length).toBe(2);
    const page = desktop.app.windows().find(p => !p.url().includes('escritorio'))!;
    await page.waitForFunction(() => Boolean(window.commandglassApplication));
    expect(await page.evaluate(() => window.commandglassApplication!.contacts())).toMatchObject({ status: 200, body: [] });
    await desktop.control('contacts-seed');
    expect(await page.evaluate(async () => {
      const ipc = await window.commandglassApplication!.contactNote({ name: 'Pilot', mark: 'invalid', note: '  initial  ' });
      const http = await fetch('/api/contacts/Pilot/note', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mark: 'invalid', note: '  initial  ' }),
      });
      return { ipc, http: { status: http.status, body: await http.json() } };
    })).toEqual({
      ipc: { status: 200, body: { mark: null, note: 'initial' } },
      http: { status: 200, body: { mark: null, note: 'initial' } },
    });
    let http = 0;
    await page.route(/\/api\/contacts/, route => { http++; return route.abort(); });
    await page.evaluate(() => { location.hash = 'contactos'; });
    await page.getByRole('button', { name: /Pilot/ }).click();
    const note = page.getByRole('textbox', { name: 'Your note' });
    await note.fill('Wingmate');
    await page.getByRole('button', { name: 'Ally', exact: true }).click();
    await expect(page.getByText('Saved', { exact: true })).toBeVisible();
    await desktop.app.evaluate(() => (globalThis as any).fixtureRestart());
    expect(await page.evaluate(() => window.commandglassApplication!.contact('Pilot')))
      .toMatchObject({ status: 200, body: { note: 'Wingmate', mark: 'ally' } });
    await expect(note).toHaveValue('Wingmate');
    await expect(page.getByRole('button', { name: 'Ally', exact: true })).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => window.commandglassApplication!.contact('missing'))).toMatchObject({ status: 404 });
    expect(await page.evaluate(() => window.commandglassApplication!.contact({} as any))).toMatchObject({ status: 400 });
    expect(http).toBe(0);
    await desktop.app.evaluate(() => (globalThis as any).fixtureKill());
    await expect.poll(() => page.evaluate(() => window.commandglassApplication!.contacts())).toMatchObject({ status: 503 });
    await note.fill('Unsaved');
    await page.getByRole('button', { name: 'Neutral', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Retry', exact: true })).toBeVisible();
    expect(http).toBe(0);
  } finally { await desktop.close(); }
});
