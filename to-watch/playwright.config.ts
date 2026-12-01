import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests/browser',
  workers: 1,
  use: {
    baseURL: 'http://localhost:3380',
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: process.env.TO_WATCH_STATIC_TEST
      ? 'python3 -m http.server 3380 --bind localhost --directory dist'
      : 'npm run start -- --hostname localhost --port 3380',
    url: 'http://localhost:3380',
    reuseExistingServer: false,
    timeout: 30000,
  },
})
