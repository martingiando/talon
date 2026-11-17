import { defineConfig, devices } from '@playwright/test'
import { SIN_VISITA } from './e2e/ayudantes'

export default defineConfig({
  testDir: './e2e',
  use: { baseURL: 'http://localhost:3000', storageState: SIN_VISITA },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] }, testIgnore: [/iphone\.spec\.ts/, /sin-conexion\.spec\.ts/] },
    { name: 'iphone', use: { ...devices['iPhone 13'] }, testMatch: /iphone\.spec\.ts/ },
    {
      // el service worker va solo en producción: un build aparte en .next-e2e, servido en el 3100
      name: 'sin-conexion',
      use: { ...devices['Desktop Chrome'], baseURL: 'http://localhost:3100', timezoneId: 'America/New_York', serviceWorkers: 'allow' },
      testMatch: /sin-conexion\.spec\.ts/,
    },
  ],
  webServer: [
    { command: 'pnpm dev', port: 3000, reuseExistingServer: true },
    // /api/ping da 401 sin CRON_SECRET, y Playwright lo toma como listo (cualquier estado de 200 a 403)
    { command: 'pnpm build && pnpm start -p 3100', env: { TALON_DIST: '.next-e2e' }, url: 'http://localhost:3100/api/ping', reuseExistingServer: true, timeout: 600_000 },
  ],
})
