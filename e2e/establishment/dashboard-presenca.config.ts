import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const baseURL = 'http://127.0.0.1:3013';

export default defineConfig({
  testDir: '.',
  testMatch: 'dashboard-presenca.spec.ts',
  workers: 1,
  retries: 0,
  timeout: 60_000,
  outputDir: '../../artifacts/establishment-test-results/dashboard-presenca',
  reporter: 'list',
  use: {
    baseURL,
    browserName: 'chromium',
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH },
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    serviceWorkers: 'block',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'mobile-390', use: { viewport: { width: 390, height: 844 } } },
    { name: 'mobile-360', use: { viewport: { width: 360, height: 640 } } },
    { name: 'desktop-1280', use: { viewport: { width: 1280, height: 800 } } },
  ],
  webServer: {
    cwd: fileURLToPath(new URL('../..', import.meta.url)),
    command: 'node_modules/.bin/vite --config e2e/journey-15d/vite.config.ts --host 127.0.0.1 --port 3013',
    url: baseURL,
    reuseExistingServer: false,
    env: {
      VITE_SUPABASE_URL: `${baseURL}/__dashboard_mock`,
      VITE_SUPABASE_ANON_KEY: 'sb_publishable_fake_dashboard_fixture',
      VITE_META_PIXEL_ID: '',
    },
  },
});
