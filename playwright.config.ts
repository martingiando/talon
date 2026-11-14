import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  use: { baseURL: 'http://localhost:3000' },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] }, testIgnore: /iphone\.spec\.ts/ },
    { name: 'iphone', use: { ...devices['iPhone 13'] }, testMatch: /iphone\.spec\.ts/ },
  ],
  webServer: { command: 'pnpm dev', port: 3000, reuseExistingServer: true },
})
