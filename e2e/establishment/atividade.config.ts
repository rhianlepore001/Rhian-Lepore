import { defineConfig } from '@playwright/test';
import base from './retorno.config';

export default defineConfig({
  ...base,
  grep: /atividade/,
  testMatch: /atividade\.spec\.ts/,
  timeout: 160000,
  outputDir: '../../artifacts/establishment-test-results/atividade',
});
