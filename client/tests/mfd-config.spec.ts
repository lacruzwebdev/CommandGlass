import { expect, test, type Page } from '@playwright/test';
import { mockMfd } from './fixtures/mfd';

const id = 'spaceship_power.v_power_toggle';
async function setup(page: Page) {
  await mockMfd(page, { requests: [], telemetry: { link: 'off', blocks: {}, vehicle: null } });
  await page.route('**/api/controls', route => route.fulfill({ json: { available: true, catalog: { maps: [{ actions: [
    { id, label: 'Main power', keys: ['a'], sendable: true, mode: 'hold', plan: { holdMs: 50 } },
  ] }] } } }));
  await page.goto('/#mandos');
  return page.getByRole('button', { name: 'Main power, While held', exact: true });
}

// These transport regressions formerly entered COMBAT. They now exercise the
// same public sending boundary from SHIP, including ambiguous accepted downs.
for (const outcome of ['success', 'failure', 'disconnect']) {
  test(`navigation releases a pending hold after down settles (${outcome})`, async ({ page }) => {
    const hold = await setup(page);
    const phases: string[] = [];
    let finish!: () => void;
    const pending = new Promise<void>(resolve => { finish = resolve; });
    await page.route('**/api/controls/send', async route => {
      const { phase } = route.request().postDataJSON();
      phases.push(phase);
      if (phase === 'down') {
        await pending;
        if (outcome === 'disconnect') return route.abort();
        return route.fulfill({ json: outcome === 'success' ? { ok: true } : { ok: false, message: 'Partial input' } });
      }
      return route.fulfill({ json: { ok: true } });
    });
    await hold.dispatchEvent('pointerdown');
    await expect.poll(() => phases).toEqual(['down']);
    await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Archive', exact: true }).click();
    await page.waitForTimeout(300);
    expect(phases).toEqual(['down']);
    finish();
    await expect.poll(() => phases).toEqual(['down', 'up']);
  });
}

for (const stall of ['response', 'body'] as const) {
  test(`an accepted down with stalled ${stall} times out, releases and permits another hold`, async ({ page }) => {
    let aborted = false;
    await page.exposeFunction('recordSendAbort', () => { aborted = true; });
    await page.addInitScript(({ stall }) => {
      const original = window.fetch;
      let first = true;
      window.fetch = async (input, init) => {
        if (input !== '/api/controls/send' || !first) return original(input, init);
        first = false;
        init?.signal?.addEventListener('abort', () => {
          void (window as unknown as { recordSendAbort: () => Promise<void> }).recordSendAbort();
        }, { once: true });
        const response = await original(input, init);
        if (stall !== 'body') return response;
        return new Response(new ReadableStream({
          start(controller) {
            controller.enqueue(new TextEncoder().encode('{"ok":'));
            init?.signal?.addEventListener('abort', () => controller.error(new DOMException('Aborted', 'AbortError')), { once: true });
          },
        }), { headers: response.headers });
      };
    }, { stall });
    const hold = await setup(page);
    await page.clock.install();
    const phases: string[] = [];
    await page.route('**/api/controls/send', async route => {
      phases.push(route.request().postDataJSON().phase);
      if (phases.length === 1 && stall === 'response') return;
      await route.fulfill({ json: { ok: true } });
    });
    await hold.dispatchEvent('pointerdown');
    await expect.poll(() => phases).toEqual(['down']);
    await page.getByRole('navigation', { name: 'Ship MFD pages' }).getByRole('button', { name: 'Mining', exact: true }).click();
    expect(phases).toEqual(['down']);
    await page.clock.fastForward(8001);
    await expect.poll(() => phases).toEqual(['down', 'up']);
    await expect.poll(() => aborted).toBe(true);
    await hold.dispatchEvent('pointerdown');
    await expect.poll(() => phases).toEqual(['down', 'up', 'down']);
    await hold.dispatchEvent('pointerup');
    await expect.poll(() => phases).toEqual(['down', 'up', 'down', 'up']);
  });
}
