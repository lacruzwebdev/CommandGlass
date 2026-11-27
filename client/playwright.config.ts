import { defineConfig } from '@playwright/test';

// Parallel worktrees can reserve their own server rather than testing another tree.
const port = Number(process.env.CG_UI_PORT ?? 4173);

export default defineConfig({
  testDir: './tests',
  use: { baseURL: `http://127.0.0.1:${port}`, browserName: 'chromium' },
  webServer: { command: `npm run dev -- --host 127.0.0.1 --port ${port} --strictPort`, port, reuseExistingServer: !process.env.CI && !process.env.CG_UI_PORT },
});
