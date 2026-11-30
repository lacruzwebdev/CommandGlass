import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const [suite, ...args] = process.argv.slice(2);
const config = { ui: 'playwright.config.ts', desktop: 'playwright.desktop.config.ts',
  packaged: 'playwright.packaged.config.ts', evidence: 'playwright.evidence.config.ts' }[suite];
if (!config) throw new Error(`Suite desconocida: ${suite}`);
const env = { ...process.env };
let server;
let cacheDir;
try {
  if (!env.CI) {
    const directory = mkdtempSync(join(tmpdir(), `commandglass-${suite}-`));
    env.CG_RUN_RESULTS = join(directory, 'results');
    env.PLAYWRIGHT_HTML_OUTPUT_DIR ??= join(directory, 'report');
    env.CG_EVIDENCE ??= join(directory, 'captures');
    if (suite === 'ui' || suite === 'evidence') {
      cacheDir = join('node_modules', '.vite', basename(directory));
      server = await createServer({ configFile: 'vite.fixture.config.ts', cacheDir,
        server: { host: '127.0.0.1', port: Number(env.CG_UI_PORT ?? 4173), strictPort: Boolean(env.CG_UI_PORT) } });
      await server.listen();
      env.CG_UI_PORT = String(server.httpServer.address().port);
      env.CG_FIXTURE_STARTED = '1';
    }
    console.log(`Playwright ${suite}: ${directory}${server ? ` (puerto ${env.CG_UI_PORT})` : ''}`);
  }
  const cli = createRequire(import.meta.url).resolve('@playwright/test/cli');
  const child = spawn(process.execPath, [cli, 'test', '--config', config, ...args], { env, stdio: 'inherit' });
  process.exitCode = await new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', code => resolve(code ?? 1));
  });
} finally {
  await server?.close();
  if (cacheDir) rmSync(cacheDir, { recursive: true, force: true, maxRetries: 3 });
}
