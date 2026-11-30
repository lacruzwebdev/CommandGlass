import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './desktop-tests',
  workers: 1,
  timeout: 60_000,
  outputDir: process.env.CG_DESKTOP_RESULTS ?? process.env.CG_RUN_RESULTS ?? 'desktop-test-results',
  reporter: 'list',
});
