import { defineConfig } from '@playwright/test';
import base from './retorno.config';

const baseURL = 'http://localhost:3015';

export default defineConfig({
  ...base,
  workers: 1,
  grep: /.*/,
  testMatch: /atividade-publica\.spec\.ts/,
  outputDir: '../../artifacts/establishment-test-results/atividade-publica',
  use: { ...base.use, baseURL, trace: 'off', serviceWorkers: 'block', reducedMotion: 'reduce' },
  projects: [
    { name: 'mobile-390', use: { viewport: { width: 390, height: 844 } } },
    { name: 'mobile-360', use: { viewport: { width: 360, height: 800 } } },
    { name: 'desktop-1280', use: { viewport: { width: 1280, height: 640 } } },
  ],
  webServer: {
    ...(!Array.isArray(base.webServer) && base.webServer),
    command: 'npm run dev -- --port 3015 --strictPort',
    url: baseURL,
  },
});
