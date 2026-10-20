import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: 'tests/offline',
  use: { baseURL: 'http://127.0.0.1:5174', ...devices['Pixel 7'] },
  webServer: {
    command: 'npx vite preview --host 127.0.0.1 --port 5174',
    url: 'http://127.0.0.1:5174',
  },
});
