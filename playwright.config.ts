import { defineConfig } from '@playwright/test';

// E2E runs against `wrangler pages dev` so the real Pages Functions + local D1 are exercised.
// Set SKYRUSH_URL to point the suite at a deployed copy instead (e.g. https://skyrush.pages.dev).
const baseURL = process.env.SKYRUSH_URL ?? 'http://127.0.0.1:8788';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 240_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: { baseURL, trace: 'retain-on-failure' },
  webServer: process.env.SKYRUSH_URL
    ? undefined
    : { command: 'npm run pages:dev', url: `${baseURL}/api/health`, reuseExistingServer: true, timeout: 180_000 },
});
