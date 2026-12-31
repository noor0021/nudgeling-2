import { expect, test as base, type Locator, type Page } from '@playwright/test'
import { fresh, sample, type State } from '../../frontend/src/app/state.ts'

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
    // Most tests are about the app without accounts. account.spec.ts opens this door again.
    await page.route('**/api/account*', (r) => r.fulfill({ json: { ready: false, who: null } }))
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

/** Most tests are on the green meadow of the design. `SNOW=1 npx playwright test look` looks at everything in the winter world instead. */
const winter = process.env.SNOW === '1'

/** Opens a screen of the sample day, with today's energy already chosen, unless `change` says otherwise. */
export async function demo(page: Page, hash = 'today', change: (s: State) => State = (s) => s, query = '?demo') {
  await seed(page, 'nudgeling2.demo', change({ ...sample(today()), winter, energy: { day: today(), level: 'low' } }))
  await page.goto(`/${query}#/${hash}`)
}

/** Opens the real app, for someone who has been here before unless `change` says otherwise. */
export async function real(page: Page, hash = 'today', change: (s: State) => State = (s) => s) {
  await seed(page, 'nudgeling2', change({ ...fresh(today()), winter, met: true, energy: { day: today(), level: 'okay' } }))
  await page.goto(`/#/${hash}`)
}

async function seed(page: Page, key: string, state: State) {
  // Only once: a reload has to find what the app itself saved.
  await page.addInitScript(([k, v]) => sessionStorage.getItem('seeded') || (localStorage.setItem(k, v), sessionStorage.setItem('seeded', '1')), [key, JSON.stringify(state)] as const)
}

export const saved = (page: Page, key = 'nudgeling2'): Promise<State> => page.evaluate((k) => JSON.parse(localStorage.getItem(k)!), key)
export const title = (page: Page) => page.locator('.screen:not(.ghost) h1')
export const button = (page: Page, name: string | RegExp) => page.locator('.screen:not(.ghost), dialog[open], .toasts, .demo').getByRole('button', { name, exact: typeof name === 'string' })

/** Through the introduction, as far as wanted. After all five taps Biscuit would show everything. That is skipped here, so it is the person's own turn. */
export const PLAY = ['Hi, Biscuit', 'Make it tiny', 'Start and fetch a bone', 'And if I stop?', 'Show me around']
export async function play(page: Page, taps = PLAY.length) {
  for (const name of PLAY.slice(0, taps)) {
    await button(page, name).click()
    await breath(page)
  }
  if (taps === PLAY.length) await inTour(page, 'Skip').click()
}

/** A button of the tour. */
export const inTour = (page: Page, name: string | RegExp) => page.locator('.tour').getByRole('button', { name, exact: typeof name === 'string' })

/** Nobody reads a new button and taps it within half a second. The app takes that for a double tap (frontend/src/ui/tap.ts). */
export const breath = (page: Page) => page.waitForTimeout(500)

/** Stopping asks one question, "Where were you?". Nobody has to answer it, and most tests do not. */
export async function stopHere(page: Page, name = 'Stop here, that’s fine') {
  await button(page, name).click()
  await expect(title(page)).toHaveText('Where were you?')
  await breath(page)
  await button(page, 'Skip').click()
}

/** The big card on the page of the bones. */
export const closet = (page: Page) => button(page, /^Biscuit’s wardrobe/)

/** Two taps at the same place, exactly 130 ms apart by their own clock, however slow this computer is just now. */
export async function twice(page: Page, what: Locator) {
  const b = (await what.boundingBox())!
  await page.evaluate(async ([x, y]) => {
    const tap = (at: number) => {
      const e = new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, detail: 1, clientX: x, clientY: y })
      Object.defineProperty(e, 'timeStamp', { value: at })
      document.elementFromPoint(x, y)!.dispatchEvent(e)
    }
    const first = performance.now()
    tap(first)
    await new Promise((go) => setTimeout(go, 130))
    tap(first + 130)
  }, [b.x + b.width / 2, b.y + b.height / 2] as const)
}

/** The first page as most people meet it: no sound until they touch it. The browser of these tests allows it at once. */
export const silent = (page: Page) =>
  page.addInitScript(() => {
    // Not navigator.userActivation: the commands of a test already count as a touch there.
    let clicked = false
    addEventListener('click', () => (clicked = true), true)
    const touched = () => clicked
    window.AudioContext = class extends AudioContext {
      get state() {
        return touched() ? super.state : 'suspended'
      }
      resume() {
        return touched() ? super.resume() : new Promise<void>(() => {})
      }
    }
  })
