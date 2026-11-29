import { test, expect } from '@playwright/test';
import { existsSync } from 'node:fs';
import { startDesktop } from './harness';

test('delayed desktop startup returns usable controls and removes its profile on close', async () => {
  const desktop = await startDesktop({ bootDelayMs: 1000 });
  let directory = '';
  try {
    // No window wait: startDesktop itself must establish fixture readiness.
    directory = await desktop.app.evaluate(() => (globalThis as any).fixtureDirectory as string);
    expect(typeof directory).toBe('string');
    expect(existsSync(directory)).toBe(true);
    await desktop.control('telemetry-zero');
    await expect.poll(() => desktop.app.windows().length).toBe(2);
    const page = desktop.app.windows()[0]!;
    await page.waitForFunction(() => Boolean(window.commandglassApplication));
    expect((await page.evaluate(() => window.commandglassApplication!.telemetry())).body)
      .toMatchObject({ vehicle: { speed: 0 } });
  } finally {
    await desktop.close();
  }
  expect(existsSync(directory)).toBe(false);
});
