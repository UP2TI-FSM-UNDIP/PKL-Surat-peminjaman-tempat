import { defineConfig, devices } from '@playwright/test';
import path from 'node:path';

/**
 * E2E aplikasi Laravel + Inertia. Berjalan di root path, memakai build Vite
 * produksi dan session/cache berbasis file.
 */
const apiDir = process.cwd();
const e2eDb = path.join(apiDir, 'database', 'e2e-inertia.sqlite');
const port = 18100;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  outputDir: 'test-results',
  use: {
    baseURL: `http://127.0.0.1:${port}/`,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command:
      `npx vite build && touch database/e2e-inertia.sqlite && php artisan config:clear && php artisan cache:clear && php artisan migrate:fresh --seed --force && php artisan db:seed --class=E2eRoomSeeder --force && php artisan db:seed --class=E2eUserSeeder --force && php artisan serve --no-reload --host=127.0.0.1 --port=${port}`,
    cwd: apiDir,
    url: `http://127.0.0.1:${port}/up`,
    timeout: 180_000,
    reuseExistingServer: false,
    env: {
      APP_ENV: 'local',
      APP_DEBUG: 'true',
      APP_KEY: 'base64:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
      APP_URL: `http://127.0.0.1:${port}`,
      FRONTEND_URL: `http://127.0.0.1:${port}`,
      FRONTEND_APP_URL: `http://127.0.0.1:${port}`,
      DB_CONNECTION: 'sqlite',
      // Kosong agar DB_URL di .env developer tidak menimpa koneksi sqlite e2e.
      DB_URL: '',
      DB_DATABASE: e2eDb,
      // Sama dengan phpunit.xml: seed tidak perlu hash password yang mahal.
      BCRYPT_ROUNDS: '4',
      AUTH_DEV_LOGIN: 'true',
      AUTH_DEV_LOGIN_RATE: '1000',
      AUTH_LOCAL_LOGIN: 'all',
      SESSION_DRIVER: 'file',
      SESSION_PATH: '/',
      CACHE_STORE: 'file',
      QUEUE_CONNECTION: 'sync',
      MAIL_MAILER: 'array',
      FILESYSTEM_DISK: 'local',
      PRIVATE_FILESYSTEM_DRIVER: 'local',
      PHP_CLI_SERVER_WORKERS: '4',
    },
  },
});
