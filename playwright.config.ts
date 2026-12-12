import path from 'node:path';
import { defineConfig, devices } from '@playwright/test';

const dbPath = path.resolve(import.meta.dirname, 'database/e2e.sqlite');

/**
 * Tes browser ujung-ke-ujung: login Editor lalu operasi admin nyata di
 * Chromium headless. Server Laravel dinyalakan otomatis dengan database
 * sqlite sekali pakai (disiapkan via `npm run test:e2e:setup`).
 */
export default defineConfig({
    testDir: './e2e',
    fullyParallel: false,
    retries: 0,
    reporter: 'list',
    use: {
        baseURL: 'http://127.0.0.1:8091',
        trace: 'retain-on-failure',
    },
    projects: [
        {
            name: 'chromium',
            use: { ...devices['Desktop Chrome'] },
        },
    ],
    webServer: {
        command: 'php artisan serve --host=127.0.0.1 --port=8091',
        url: 'http://127.0.0.1:8091/login',
        reuseExistingServer: !process.env.CI,
        timeout: 120000,
        env: {
            APP_ENV: 'testing',
            APP_URL: 'http://127.0.0.1:8091',
            ASSET_URL: 'http://127.0.0.1:8091',
            DB_CONNECTION: 'sqlite',
            DB_DATABASE: dbPath,
            SESSION_SECURE_COOKIE: 'false',
            E2E_RELAX_LOGIN_LIMIT: 'true',
        },
    },
});
