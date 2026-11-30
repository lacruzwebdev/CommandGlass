import { defineConfig } from '@playwright/test';

// Parallel worktrees can reserve their own server rather than testing another tree.
const port = Number(process.env.CG_UI_PORT ?? 4173);

export default defineConfig({
  testDir: './tests',
  outputDir: process.env.CG_RUN_RESULTS ?? './test-results',
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    browserName: 'chromium',
    viewport: { width: 2560, height: 720 },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: process.env.CG_FIXTURE_STARTED ? undefined : { command: `npm run dev -- --config vite.fixture.config.ts --host 127.0.0.1 --port ${port} --strictPort`, port, reuseExistingServer: false },
});
