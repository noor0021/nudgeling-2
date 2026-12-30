import { defineConfig, devices } from '@playwright/test'

/**
 * The app runs with a stand-in for the AI and for the database (tests/standin.ts), so nothing here
 * needs a key or costs anything. The empty GROQ_API_KEY wins over a real one in .env, which would be
 * used up otherwise.
 * CHROME can point to a Chrome that is already on this computer.
 */
const PORT = 5181
const AI = 5190
/** Never the real one: the stand-in has a database that lives in memory. */
const DATABASE = { DATABASE_URL: 'postgres://tests@db.test/main', DATABASE_HTTP: `http://127.0.0.1:${AI}/sql` }
const chrome = { ...devices['Desktop Chrome'], launchOptions: { executablePath: process.env.CHROME, args: ['--autoplay-policy=no-user-gesture-required'] } }

export default defineConfig({
  testDir: 'tests/browser',
  fullyParallel: true,
  workers: process.env.CI ? 2 : 5,
  timeout: 20_000,
  expect: { timeout: 5_000 },
  reporter: [['list']],
  use: { actionTimeout: 5_000, baseURL: `http://localhost:${PORT}`, viewport: { width: 390, height: 844 }, hasTouch: true },
  projects: [
    { name: 'chrome', use: { ...chrome, viewport: { width: 390, height: 844 }, hasTouch: true } },
    { name: 'safari', use: { ...devices['Desktop Safari'], viewport: { width: 390, height: 844 }, hasTouch: true }, grepInvert: /@chrome/ },
  ],
  webServer: [
    { command: 'node --disable-warning=ExperimentalWarning tests/standin.ts', port: AI, env: { PORT: String(AI) }, reuseExistingServer: !process.env.CI },
    { command: 'npx vite', port: PORT, env: { PORT: String(PORT), ANTHROPIC_BASE_URL: `http://127.0.0.1:${AI}`, ANTHROPIC_API_KEY: 'a-key-for-tests', GROQ_API_KEY: '', ...DATABASE }, reuseExistingServer: !process.env.CI },
  ],
})
