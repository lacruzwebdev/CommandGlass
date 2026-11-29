import { defineConfig } from '@playwright/test';
import config from './playwright.config';

export default defineConfig({
  ...config,
  testDir: './evidence',
  outputDir: './playwright-evidence/results',
  workers: 1,
});
