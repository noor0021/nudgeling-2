import { expect, test as base, type Page } from '@playwright/test'
import { fresh, sample, type State } from '../../src/app/state.ts'

/** What every test needs: a page that notices trouble in its console, and a head start. */
export const today = () => {
  const d = new Date(Date.now() - 4 * 3_600_000)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

let visitors = 0
export const test = base.extend<{ page: Page }>({
  page: async ({ page }, use, info) => {
    const trouble: string[] = []
    // The server lets each visitor ask a few times a minute. Every test is another visitor.
    await page.route('**/api/biscuit', (r) => r.continue({ headers: { ...r.request().headers(), 'x-real-ip': `10.${info.workerIndex % 250}.${Math.floor(Math.random() * 250)}.${++visitors % 250}` } }))
    page.on('pageerror', (e) => trouble.push(e.message))
    page.on('console', (m) => {
      if (m.type() !== 'error') return
      // An answer of the server that a test asked for, and a file that is not there yet in development.
      if (/Failed to load resource/.test(m.text())) return
      trouble.push(m.text())
    })
    await use(page)
    expect(trouble, 'nothing went wrong behind the scenes').toEqual([])
  },
})
export { expect }

/** Opens a screen of the sample day, with today's energy already chosen. */
export async function demo(page: Page, hash = 'today', change: (s: State) => State = (s) => s, query = '?demo') {
  await seed(page, 'nudgeling2.demo', change({ ...sample(today()), energy: { day: today(), level: 'low' } }))
  await page.goto(`/${query}#/${hash}`)
}

/** Opens the real app, for someone who has been here before unless `change` says otherwise. */
export async function real(page: Page, hash = 'today', change: (s: State) => State = (s) => s) {
  await seed(page, 'nudgeling2', change({ ...fresh(today()), met: true, energy: { day: today(), level: 'okay' } }))
  await page.goto(`/#/${hash}`)
}

async function seed(page: Page, key: string, state: State) {
  // Only once: a reload has to find what the app itself saved.
  await page.addInitScript(([k, v]) => sessionStorage.getItem('seeded') || (localStorage.setItem(k, v), sessionStorage.setItem('seeded', '1')), [key, JSON.stringify(state)] as const)
}

export const saved = (page: Page, key = 'nudgeling2'): Promise<State> => page.evaluate((k) => JSON.parse(localStorage.getItem(k)!), key)
export const title = (page: Page) => page.locator('.screen:not(.ghost) h1')
export const button = (page: Page, name: string | RegExp) => page.locator('.screen:not(.ghost), dialog[open], .toasts, .demo').getByRole('button', { name, exact: typeof name === 'string' })

/** Through the introduction, as far as wanted. After all five taps it is the person's own turn. */
export const PLAY = ['Hi, Biscuit', 'Make it tiny', 'Start and fetch a bone', 'And if I stop?', 'Let’s try it']
export async function play(page: Page, taps = PLAY.length) {
  for (const name of PLAY.slice(0, taps)) await button(page, name).click()
}

/** Nobody reads a new button and taps it within half a second. */
export const breath = (page: Page) => page.waitForTimeout(500)
