import { defineConfig } from '@playwright/test';

// Two kinds of end-to-end tests:
//   e2e/mocked.spec.ts  – the real UI in real Chrome, with /api answered by page.route()
//                         (409, 503, network failure, 403, paging…). No backend or database needed.
//   e2e/real-api.spec.ts – the real UI against the real API through the Vite proxy.
//                         Skipped unless RIVHIT_E2E_PASSWORD is set (see README).
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:5173',
    channel: 'chrome',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: false } },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:5173',
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
