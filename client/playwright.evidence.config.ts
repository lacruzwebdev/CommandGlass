import { defineConfig } from '@playwright/test';
import config from './playwright.config';

export default defineConfig({
  ...config,
  testDir: './evidence',
  outputDir: process.env.CG_RUN_RESULTS ?? './playwright-evidence/results',
  workers: 1,
});
