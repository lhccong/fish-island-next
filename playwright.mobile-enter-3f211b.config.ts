import { defineConfig } from '@playwright/test';
import base from './playwright.config';

export default defineConfig({
  ...base,
  workers: 3,
  timeout: 60000,
  expect: { timeout: 12000 },
  use: { ...base.use, baseURL: 'http://127.0.0.1:4183', serviceWorkers: 'block' },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4183 --strictPort',
    url: 'http://127.0.0.1:4183',
    reuseExistingServer: false,
  },
});
