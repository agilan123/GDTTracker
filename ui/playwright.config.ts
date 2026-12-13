import { defineConfig } from '@playwright/test'

/**
 * Browser tests for the UI. `npm run test:e2e` runs the behaviour tests;
 * `npm run docs:screenshots` regenerates the images in docs/ui/img/.
 * Playwright reuses a dev server already running on port 5173, or starts one.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:5173',
    viewport: { width: 1360, height: 820 },
    trace: 'retain-on-failure',
  },
  projects: [
    // Plain Chromium with its real user agent, so the app's ⌘-vs-Ctrl detection
    // matches Playwright's ControlOrMeta on every OS.
    { name: 'e2e', testIgnore: /docs\.spec\.ts/, use: { browserName: 'chromium' } },
    { name: 'docs', testMatch: /docs\.spec\.ts/, use: { browserName: 'chromium' } },
  ],
  webServer: {
    command: 'npm run dev -- --port 5173 --strictPort --host 127.0.0.1',
    url: 'http://127.0.0.1:5173',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
})
