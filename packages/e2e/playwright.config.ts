import { defineConfig, devices } from '@playwright/test';
import * as os from 'node:os';
import * as path from 'node:path';

// Serves the BUILT client (run `pnpm build` first) from the real server on port 8090.
export default defineConfig({
  testDir: 'tests',
  timeout: 120_000,
  workers: 1,
  use: { baseURL: 'http://127.0.0.1:8090', trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1400, height: 900 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: 'node ../../node_modules/tsx/dist/cli.mjs ../server/src/main.ts',
    url: 'http://127.0.0.1:8090',
    reuseExistingServer: false,
    env: { PORT: '8090', HOST: '127.0.0.1', DATA_DIR: path.join(os.tmpdir(), 'vinapoly-e2e-rooms') },
  },
});
