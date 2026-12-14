import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

const hasSystemChrome = existsSync('/usr/bin/google-chrome');

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:3100',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        ...(hasSystemChrome ? { channel: 'chrome' } : {}),
      },
    },
  ],
  webServer: {
    command: 'pnpm exec next start -p 3100',
    url: 'http://localhost:3100/api/health',
    env: {
      APP_URL: 'http://localhost:3100',
    },
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
