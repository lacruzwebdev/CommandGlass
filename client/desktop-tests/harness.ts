import { _electron as electron, expect } from '@playwright/test';
import { resolve } from 'node:path';
import { rmSync } from 'node:fs';

/** Reusable real desktop seam; simulation controls stay outside renderer APIs. */
export async function startDesktop() {
  const app = await electron.launch({
    args: [resolve('../desktop/test-dist/main.mjs')],
    env: { ...process.env, CG_CLIENT_DIST: resolve('dist') },
  });
  // launch may resolve before the test main's whenReady callback installs controls.
  await expect.poll(() => app.evaluate(() => typeof (globalThis as any).fixtureDirectory)).toBe('string');
  const directory = await app.evaluate(() => (globalThis as any).fixtureDirectory as string);
  const control = (command: string, value?: number) => app.evaluate(async (_electron, args) => {
    await (globalThis as any).fixtureControl(args);
  }, { command, value });
  return {
    app, control,
    async close() {
      await app.close();
      // Chromium must release the profile before Windows can remove it.
      rmSync(directory, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
    },
  };
}
