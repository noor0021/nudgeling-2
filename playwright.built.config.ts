import { defineConfig, devices } from '@playwright/test'

/** The finished site, with the headers of Vercel: is it safe, does it open offline, can it be installed? */
const PORT = 4181
const AI = 5190
/** Never the real one: the stand-in has a database that lives in memory. */
const DATABASE = { DATABASE_URL: 'postgres://tests@db.test/main', DATABASE_HTTP: `http://127.0.0.1:${AI}/sql` }

export default defineConfig({
  testDir: 'tests/built',
  fullyParallel: true,
  timeout: 30_000,
  expect: { timeout: 6_000 },
  reporter: [['list']],
  use: { baseURL: `http://localhost:${PORT}`, viewport: { width: 390, height: 844 } },
  projects: [
    { name: 'chrome', use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, launchOptions: { executablePath: process.env.CHROME } } },
    { name: 'safari', use: { ...devices['Desktop Safari'], viewport: { width: 390, height: 844 } }, grepInvert: /@chrome/ },
  ],
  webServer: [
    { command: 'node --disable-warning=ExperimentalWarning tests/standin.ts', port: AI, env: { PORT: String(AI) }, reuseExistingServer: !process.env.CI },
    { command: 'npx vite preview', port: PORT, env: { PORT: String(PORT), ANTHROPIC_BASE_URL: `http://127.0.0.1:${AI}`, ANTHROPIC_API_KEY: 'a-key-for-tests', GROQ_API_KEY: '', ...DATABASE }, reuseExistingServer: false },
  ],
})
