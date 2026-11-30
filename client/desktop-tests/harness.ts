import { _electron as electron, expect } from '@playwright/test';
import { join, resolve } from 'node:path';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';

/** Reusable real desktop seam; simulation controls stay outside renderer APIs. */
export async function startDesktop(options: { bootDelayMs?: number; archive?: boolean } = {}) {
  // Own the path before launch so failed/partial startup can also be cleaned up.
  const directory = mkdtempSync(join(tmpdir(), 'cg-desktop-'));
  const removeDirectory = () => rmSync(directory, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
  let app: Awaited<ReturnType<typeof electron.launch>> | undefined;
  try {
    app = await electron.launch({
      args: [resolve('../desktop/test-dist/main.mjs')],
      env: {
        ...process.env, CG_ARCHIVE_FIXTURE: options.archive ? '1' : '', CG_CLIENT_DIST: resolve('dist'), CG_DESKTOP_DIRECTORY: directory,
        CG_DESKTOP_BOOT_DELAY_MS: String(options.bootDelayMs ?? process.env.CG_DESKTOP_BOOT_DELAY_MS ?? 0),
      },
    });
    const launched = app;
    let startupErrors = '';
    const capture = (chunk: Buffer) => { startupErrors = (startupErrors + chunk.toString()).slice(-4000); };
    launched.process().stderr?.on('data', capture);
    try {
      await expect.poll(() => launched.windows().length, {
        message: 'Console and settings must open before the fixture is usable', timeout: 25_000,
      }).toBe(2);
      // The CI runner's monitor is not the physical Edge. Keep Settings native.
      const consolePage = launched.windows().find(page => page.url() === 'commandglass://app/index.html')!;
      await consolePage.setViewportSize({ width: 2560, height: 720 });
    } catch (error) {
      throw new Error(`Desktop windows failed to open: ${startupErrors}`, { cause: error });
    } finally {
      launched.process().stderr?.off('data', capture);
    }
    await expect.poll(() => launched.evaluate(() => ({
      directory: (globalThis as any).fixtureDirectory,
      control: typeof (globalThis as any).fixtureControl,
    })), { message: 'Desktop fixture must initialize before use', timeout: 10_000 })
      .toEqual({ directory, control: 'function' });
  } catch (error) {
    try {
      await app?.close();
      removeDirectory();
    } catch (cleanupError) {
      throw new AggregateError([error, cleanupError], 'Desktop startup and cleanup failed');
    }
    throw error;
  }
  const launched = app;
  const control = (command: string, value?: number) => launched.evaluate(async (_electron, args) => {
    await (globalThis as any).fixtureControl(args);
  }, { command, value });
  return {
    app: launched, control,
    async close() {
      await launched.close();
      // Chromium must release the profile before Windows can remove it.
      removeDirectory();
    },
  };
}
