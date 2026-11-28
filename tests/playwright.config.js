// Prerequisites: backend on :8080 and frontend on :5173 are already running (see ../README.md).
// Override with BASE_URL / API_URL env vars if you host them elsewhere.
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  expect: { timeout: 7_000 },
  fullyParallel: false,
  workers: 1, // one shared database, keep runs deterministic for bug reproduction
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env.BASE_URL || 'http://localhost:5173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    // 06-edge-api only calls the REST API (no browser involved), so it runs once, on Chromium.
    { name: 'firefox', use: { ...devices['Desktop Firefox'] }, testIgnore: /06-edge-api/ },
    { name: 'webkit', use: { ...devices['Desktop Safari'] }, testIgnore: /06-edge-api/ },
  ],
});
