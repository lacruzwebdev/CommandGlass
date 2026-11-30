import { defineConfig } from '@playwright/test';
export default defineConfig({ testDir: './packaged-tests', outputDir: './desktop-test-results/packaged', workers: 1, timeout: 60_000 });
