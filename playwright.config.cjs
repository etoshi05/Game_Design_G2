const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests/browser',
  testMatch: '**/*.spec.cjs',
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    browserName: 'chromium',
    headless: true,
  },
  webServer: {
    command: 'node tests/browser/server.cjs',
    url: 'http://127.0.0.1:4173/play.html',
    reuseExistingServer: !process.env.CI,
    timeout: 10_000,
  },
});
