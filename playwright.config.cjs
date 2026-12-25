const { defineConfig } = require('@playwright/test')

module.exports = defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.cjs',
  use: { baseURL: 'http://127.0.0.1:4173/pikpak/' },
  webServer: {
    command: 'node tests/preview.cjs',
    url: 'http://127.0.0.1:4173/pikpak/',
    env: { BASE_PATH: '/pikpak/', CF_DOMAIN: 'worker.example.test' }
  }
})
