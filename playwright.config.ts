import { defineConfig, devices } from '@playwright/test'

const arenaUrl = 'http://127.0.0.1:4175'

export default defineConfig({
  testDir: './tests/e2e',
  workers: 4,
  snapshotPathTemplate: '{testDir}/../visual/{projectName}/{arg}{ext}',
  globalSetup: './tests/support/start-arena.ts',
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: arenaUrl,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium-desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'chromium-mobile', use: { ...devices['Pixel 7'] } },
  ],
})
