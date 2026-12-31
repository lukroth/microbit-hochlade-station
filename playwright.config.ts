import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 120_000,
  workers: 1,
  use: { baseURL: 'http://localhost:8787', locale: 'de-CH' },
  webServer: { command: 'npm run dev', url: 'http://localhost:8787/station', timeout: 60_000, reuseExistingServer: !process.env.CI },
});
