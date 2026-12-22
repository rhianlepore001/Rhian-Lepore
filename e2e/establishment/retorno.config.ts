import { defineConfig } from '@playwright/test';
import base from './playwright.config';

const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;

export default defineConfig({
  ...base,
  grep: /retorno/,
  use: { ...base.use, launchOptions: { executablePath } },
  projects: [
    ...(base.projects ?? []),
    { name: 'mobile-360', use: { viewport: { width: 360, height: 800 } } },
  ],
  timeout: 100000,
  expect: { timeout: 20000 },
});
