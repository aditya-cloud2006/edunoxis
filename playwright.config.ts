import { defineConfig, devices } from '@playwright/test';

const TEST_DB_URL =
  process.env.E2E_DATABASE_URL ||
  process.env.TEST_DATABASE_URL ||
  'postgresql://schoolerp:schoolerp_dev_pass@localhost:5435/school_erp_test?schema=public';
const TEST_REDIS_URL = process.env.TEST_REDIS_URL || 'redis://localhost:6380';
const E2E_API = 'http://127.0.0.1:4005';

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    ...(process.env.CI ? devices['Desktop Chrome'] : { ...devices['Desktop Chrome'], channel: 'chrome' }),
    trace: 'on-first-retry',
  },
  webServer: [
    {
      command: 'npx tsx e2e/api-server.ts',
      url: `${E2E_API}/health`,
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
      env: {
        NODE_ENV: 'test',
        DATABASE_URL: TEST_DB_URL,
        DIRECT_URL: TEST_DB_URL,
        REDIS_URL: TEST_REDIS_URL,
        PORT: '4005',
      },
    },
    {
      command: 'npx vite --host 127.0.0.1 --port 5183 apps/student',
      url: 'http://127.0.0.1:5183',
      reuseExistingServer: !process.env.CI,
      env: { VITE_API_URL: E2E_API },
    },
    {
      command: 'npx vite --host 127.0.0.1 --port 5184 apps/school-admin',
      url: 'http://127.0.0.1:5184',
      reuseExistingServer: !process.env.CI,
      env: { VITE_API_URL: E2E_API },
    },
    {
      command: 'npx vite --host 127.0.0.1 --port 5185 apps/super-admin',
      url: 'http://127.0.0.1:5185',
      reuseExistingServer: !process.env.CI,
      env: { VITE_API_URL: E2E_API },
    },
    {
      command: 'npx vite --host 127.0.0.1 --port 5186 apps/teacher',
      url: 'http://127.0.0.1:5186',
      reuseExistingServer: !process.env.CI,
      env: { VITE_API_URL: E2E_API },
    },
    {
      command: 'npx vite --host 127.0.0.1 --port 5187 apps/marketing',
      url: 'http://127.0.0.1:5187',
      reuseExistingServer: !process.env.CI,
      env: {
        VITE_API_URL: E2E_API,
        VITE_STUDENT_URL: 'http://127.0.0.1:5183',
        VITE_SCHOOL_ADMIN_URL: 'http://127.0.0.1:5184',
        VITE_SUPER_ADMIN_URL: 'http://127.0.0.1:5185',
        VITE_TEACHER_URL: 'http://127.0.0.1:5186',
      },
    },
  ],
});
