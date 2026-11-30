import { defineConfig } from '@playwright/test';
export default defineConfig({ testDir: './packaged-tests', outputDir: process.env.CG_RUN_RESULTS ?? './desktop-test-results/packaged', workers: 1, timeout: 60_000 });
