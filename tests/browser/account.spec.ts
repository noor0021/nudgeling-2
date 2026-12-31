import { readFileSync } from 'node:fs'
import type { Browser, Page } from '@playwright/test'
import { breath, button, expect, saved, test, title, today } from './app.ts'
import { calm, faint } from './eyes.ts'
import { fresh, task, type State } from '../../frontend/src/app/state.ts'

/** Accounts, with a real Postgres that lives in memory (tests/standin.ts). Everything goes the whole way. */
const PASSWORD = 'a good password'
let people = 0
const newName = () => `Sam ${Date.now().toString(36)}${process.pid}${people++}`
let visitors = 0
/** The page may talk to the server. Each device is another visitor. */
async function open(page: Page) {
  const ip = `10.2.${process.pid % 250}.${++visitors % 250}`
  await page.unroute('**/api/account*')
  await page.route('**/api/account*', (r) => r.continue({ headers: { ...r.request().headers(), 'x-real-ip': ip } }))
}
const day = (change: Partial<State> = {}): State => ({ ...fresh(today()), met: true, energy: { day: today(), level: 'high' }, tips: ['today', 'tools', 'bones'], ...change })
async function begin(page: Page, state: State | null, hash = '') {
  await open(page)
  if (state) await page.addInitScript((s) => sessionStorage.getItem('seeded') || (localStorage.setItem('nudgeling2', s), sessionStorage.setItem('seeded', '1')), JSON.stringify(state))
  await page.goto(`/#/${hash}`)
}
/** Another phone, with nothing on it. */
async function phone(browser: Browser, hash = 'enter', state: State | null = null) {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, baseURL: 'http://localhost:5181' })
  const page = await c.newPage()
  await begin(page, state, hash)
  return page
}
const name = (page: Page) => page.getByLabel('Name')
const age = (page: Page) => page.getByLabel('Age', { exact: true })
const password = (page: Page) => page.getByLabel('Password', { exact: true })
async function fill(page: Page, who: string, words = PASSWORD, years = '19') {
  await name(page).fill(who)
  if (await age(page).count()) await age(page).fill(years)
  await password(page).fill(words)
  await breath(page)
  await page.locator('.enter > button[type=submit]').click()
}
/** The start of the app, for somebody who knows it. */
const atToday = (page: Page) => expect(page).toHaveURL(/#\/today$/)
const memory = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('nudgeling2.account') ?? 'null'))
/** Everything that was changed here has arrived. */
const settled = (page: Page) =>
  expect
    .poll(async () => {
      const [m, s] = [await memory(page), await saved(page)]
      return m !== null && !m.sent && ['tasks', 'bones', 'habits'].every((k) => JSON.stringify(m.base?.[k]) === JSON.stringify(s[k as keyof State]))
    }, { timeout: 8000 })
    .toBe(true)
const until = (page: Page, what: (s: State) => unknown, is: unknown) => expect.poll(async () => what(await saved(page)), { timeout: 9000 }).toEqual(is)
/** Somebody looks at this device again. */
const look = (page: Page) => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
const titles = (s: State) => s.tasks.map((x) => x.title)
const add = (page: Page, what: string) => page.evaluate((w) => {
  const s = JSON.parse(localStorage.getItem('nudgeling2')!)
  s.tasks.push({ ...s.tasks[0], id: `x${w}`, title: w, steps: [], at: 0, done: null })
  const words = JSON.stringify(s)
  localStorage.setItem('nudgeling2', words)
  dispatchEvent(new StorageEvent('storage', { key: 'nudgeling2', newValue: words }))
}, what)

test('a newcomer signs up at the door, and then the app begins', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await begin(page, null)
  await button(page, 'Start').click()
  await expect(title(page)).toHaveText('Sign up')
  const who = newName()
  await fill(page, who)
  await expect(title(page)).toHaveText('This is Biscuit')
  expect((await memory(page)).who).toBe(who)
  // The way back does not lead to this page again.
  await page.goBack()
  await expect(button(page, 'Start')).toBeVisible()
  await page.reload()
  await button(page, 'Start').click()
  await expect(title(page)).toHaveText('This is Biscuit')
  await page.goto('/#/enter')
  await expect(title(page)).toHaveText('This is Biscuit')
})

test('nobody has to: without an account it goes on, and asks only once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await begin(page, null)
  await button(page, 'Start').click()
  await button(page, 'Continue without an account').click()
  await expect(title(page)).toHaveText('This is Biscuit')
  await page.goto('/#/')
  await page.reload()
  await button(page, 'Start').click()
  await expect(title(page)).toHaveText('This is Biscuit')
  // It is still there for later.
  await page.goto('/#/settings')
  await page.getByRole('button', { name: 'Sign up or log in' }).click()
  await expect(title(page)).toHaveText('Sign up')
  await button(page, 'Back').click()
  await expect(title(page)).not.toHaveText('Sign up')
})

test('a second phone has the same day, and nothing from the Safe Corner', async ({ page, browser }) => {
  const who = newName()
  await begin(page, day({ bones: 5, wears: 'scarf', tasks: [task('Read 2 pages'), task('Wash up')], thoughts: [{ id: 't', text: 'Call Dad' }], note: 'only for me' }), 'enter')
  const bodies: string[] = []
  page.on('request', (r) => r.url().includes('/api/account') && bodies.push(r.postData() ?? ''))
  await fill(page, who)
  // Whoever has tasks already lands in the middle of them.
  await atToday(page)
  await expect(page.getByText('Your day is safe in your account now.')).toBeVisible()

  const other = await phone(browser)
  await button(other, 'Log in').click()
  await fill(other, who.toUpperCase())
  await atToday(other)
  await expect(other.getByText('Read 2 pages')).toBeVisible()
  const s = await saved(other)
  expect([titles(s), s.bones, s.wears, s.thoughts[0].text, s.note]).toEqual([['Read 2 pages', 'Wash up'], 5, 'scarf', 'Call Dad', ''])

  // What is done on one is done on the other.
  await other.getByRole('checkbox', { name: 'Wash up: done' }).click()
  await settled(other)
  await look(page)
  await until(page, (x) => x.tasks[1].done !== null, true)
  expect((await saved(page)).note).toBe('only for me')
  expect(bodies.join('')).not.toContain('only for me')
  await other.context().close()
})

test('two phones change something at the same time, and nothing gets lost', async ({ page, browser }) => {
  const who = newName()
  await begin(page, day({ bones: 3, tasks: [task('One'), task('Two')] }), 'enter')
  await fill(page, who)
  await settled(page)
  const other = await phone(browser, 'enter/login')
  await fill(other, who)
  await atToday(other)
  await settled(other)

  // Both are in a tunnel, and both go on.
  for (const p of [page, other]) await p.route('**/api/account*', (r) => r.abort())
  await add(page, 'From the phone')
  await other.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('nudgeling2')!)
    s.tasks = s.tasks.filter((x: { title: string }) => x.title !== 'One')
    s.bones += 2
    const words = JSON.stringify(s)
    localStorage.setItem('nudgeling2', words)
    dispatchEvent(new StorageEvent('storage', { key: 'nudgeling2', newValue: words }))
  })
  await page.waitForTimeout(1600)
  for (const p of [page, other]) await open(p)
  for (const p of [page, other, page]) {
    await p.evaluate(() => dispatchEvent(new Event('online')))
    await p.waitForTimeout(500)
  }
  for (const p of [page, other]) await until(p, (s) => [titles(s), s.bones], [['Two', 'From the phone'], 5])
  await other.context().close()
})

test('what goes wrong is said where it helps', async ({ page }) => {
  const who = newName()
  await begin(page, day(), 'enter')
  await fill(page, 'x', PASSWORD)
  await expect(page.getByRole('alert').filter({ hasText: 'A name has 2 to 40' })).toBeVisible()
  await expect(name(page)).toBeFocused()
  await fill(page, who, 'short')
  await expect(page.getByRole('alert').filter({ hasText: 'At least 8 characters' })).toBeVisible()
  await expect(password(page)).toBeFocused()
  await fill(page, who, who)
  await expect(page.getByRole('alert').filter({ hasText: 'not the same as your name' })).toBeVisible()
  await fill(page, who)
  await atToday(page)

  await page.context().clearCookies()
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await page.goto('/#/enter')
  await fill(page, who)
  await expect(page.getByRole('alert').filter({ hasText: 'This name is taken' })).toBeVisible()
  await button(page, 'Log in').click()
  await expect(name(page)).toHaveValue(who)
  await fill(page, who, 'not my password')
  await expect(page.getByRole('alert').filter({ hasText: 'don’t belong together' })).toBeVisible()
  await expect(password(page)).toBeFocused()
  await page.route('**/api/account*', (r) => r.abort())
  await fill(page, who)
  await expect(page.getByRole('alert').filter({ hasText: 'can’t reach your account' })).toBeVisible()
  await open(page)
  await fill(page, who)
  await atToday(page)
})

test('without a connection the app goes on, and saves as soon as it can', async ({ page }) => {
  await begin(page, day({ tasks: [task('One')] }), 'enter')
  await fill(page, newName())
  await settled(page)
  await page.route('**/api/account*', (r) => r.abort())
  await add(page, 'Later')
  await page.goto('/#/settings')
  await expect(page.getByText('Something new is on its way')).toBeVisible()
  await page.waitForTimeout(1500)
  expect((await memory(page)).base.tasks).toHaveLength(1)
  await open(page)
  await page.evaluate(() => dispatchEvent(new Event('online')))
  await expect(page.getByText('Everything is saved')).toBeVisible()
  expect((await memory(page)).base.tasks).toHaveLength(2)
})

test('logging out leaves nothing on the device, and logging in brings it back', async ({ page }) => {
  const who = newName()
  await begin(page, day({ bones: 4, tasks: [task('Read 2 pages')], note: 'mine' }), 'enter')
  await fill(page, who)
  await atToday(page)
  const tab = await page.context().newPage()
  await open(tab)
  await tab.goto('/#/today')
  await page.goto('/#/settings')
  await expect(page.locator('#side-account').getByText(who)).toBeVisible()
  // It is at the top of the settings, without any scrolling, and once more beside the account.
  await expect(page.locator('#side-account').getByRole('button', { name: 'Log out' })).toBeVisible()
  await expect(page.locator('.side-top').getByRole('button', { name: 'Log out' })).toBeInViewport({ ratio: 1 })
  // Enter right after opening must not lead out.
  await expect(page.locator('.side-top').getByRole('button', { name: 'Close' })).toBeFocused()
  await page.locator('.side-top').getByRole('button', { name: 'Log out' }).click()
  const sheet = page.getByRole('dialog', { name: 'Log out?' })
  await expect(sheet).toContainText('What you wrote in the Safe Corner is only here')
  // Not without a connection, because something could be lost.
  await page.route('**/api/account*', (r) => r.abort())
  await sheet.getByRole('button', { name: 'Log out' }).click()
  await expect(sheet.getByRole('alert')).toContainText('nothing should get lost')
  expect(titles(await saved(page))).toEqual(['Read 2 pages'])
  await open(page)
  await sheet.getByRole('button', { name: 'Log out' }).click()
  await expect(page.locator('.door')).toBeVisible()
  // The short word about it leaves the button free.
  await expect(page.getByText('Logged out.')).toBeVisible()
  await button(page, 'Start').click({ trial: true })
  const left = await page.evaluate(() => JSON.stringify({ ...localStorage }))
  for (const word of ['Read 2 pages', 'mine', who]) expect(left).not.toContain(word)
  expect(await page.context().cookies()).toEqual([])
  // The other tab follows, and does not save an empty day.
  await expect(tab.getByText('Read 2 pages')).toHaveCount(0)
  await tab.waitForTimeout(1500)

  await page.goto('/#/enter/login')
  await fill(page, who)
  await expect(page.getByText('Read 2 pages')).toBeVisible()
  expect((await saved(page)).bones).toBe(4)
})

test('an account can be deleted, and the day stays here', async ({ page }) => {
  const who = newName()
  await begin(page, day({ tasks: [task('Stay')] }), 'enter')
  await fill(page, who)
  await settled(page)
  await page.goto('/#/settings')
  await page.getByRole('button', { name: 'Delete my account' }).click()
  const sheet = page.getByRole('dialog', { name: 'Delete your account?' })
  await sheet.getByLabel('Your password').fill('something else')
  await sheet.getByRole('button', { name: 'Delete it' }).click()
  await expect(sheet.getByRole('alert')).toHaveText('That’s not your password.')
  await sheet.getByLabel('Your password').fill(PASSWORD)
  await sheet.getByRole('button', { name: 'Delete it' }).click()
  await expect(page.getByRole('button', { name: 'Sign up or log in' })).toBeVisible()
  expect(titles(await saved(page))).toEqual(['Stay'])
  expect(await memory(page)).toBeNull()
  await page.reload()
  await page.goto('/#/enter/login')
  await fill(page, who)
  await expect(page.getByRole('alert').filter({ hasText: 'don’t belong together' })).toBeVisible()
})

test('the browser forgot the day, but not who it was: everything comes back', async ({ page }) => {
  await begin(page, day({ bones: 6, tasks: [task('Still here')] }), 'enter')
  await fill(page, newName())
  await settled(page)
  // Safari does this after a week without a visit.
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await until(page, (s) => [titles(s), s.bones, s.met], [['Still here'], 6, true])
})

test('the time is over from outside: the day stays, and the door asks again', async ({ page }) => {
  const who = newName()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await begin(page, day({ bones: 2, tasks: [task('Mine')] }), 'enter')
  await fill(page, who)
  await settled(page)
  await page.context().clearCookies()
  await add(page, 'Added since')
  await expect.poll(async () => (await memory(page)).over, { timeout: 6000 }).toBe(true)
  expect(titles(await saved(page))).toEqual(['Mine', 'Added since'])
  await page.goto('/#/')
  await button(page, 'Carry on').click()
  await expect(title(page)).toHaveText('Log in')
  await expect(name(page)).toHaveValue(who)
  await fill(page, who)
  await settled(page)
  const s = await saved(page)
  expect([titles(s), s.bones]).toEqual([['Mine', 'Added since'], 2])
})

test('Biscuit does not look at passwords', async ({ page }) => {
  await begin(page, day(), 'enter')
  const mood = () => page.locator('.w-actor .biscuit').last().getAttribute('data-mood')
  await name(page).fill('Sam')
  await expect.poll(mood).toBe('listen')
  await password(page).fill('secret words')
  await expect.poll(mood).toBe('shy')
  await expect(page.getByText('I’m not looking!')).toBeVisible()
  await expect(password(page)).toHaveAttribute('type', 'password')
  await page.getByRole('button', { name: 'Show the password' }).click()
  await expect.poll(mood).toBe('peek')
  await expect(password(page)).toHaveAttribute('type', 'text')
  await expect(password(page)).toBeFocused()
  // With the keyboard alone: from the name to the password, and Enter sends it.
  await name(page).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('alert').or(title(page)).first()).toBeVisible()
})

test('with the keyboard alone, and with a screen reader', async ({ page, browserName }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await begin(page, day(), 'enter')
  await page.addScriptTag({ content: readFileSync('node_modules/axe-core/axe.min.js', 'utf8') })
  const found: string[] = []
  const axe = async (what: string) => {
    const r = await page.evaluate(() => (window as any).axe.run(document, { resultTypes: ['violations'], rules: { region: { enabled: false } } }))
    for (const v of r.violations) for (const n of v.nodes) found.push(`${what}: ${v.id} ${n.target} ${n.any[0]?.message ?? ''}`)
  }
  await expect(page.getByText('I’ll look after them')).toBeVisible()
  await axe('new')
  // Safari skips buttons with Tab unless a setting is on.
  if (browserName !== 'webkit') {
    await title(page).focus()
    const stops: string[] = []
    for (let i = 0; i < 7; i++) {
      await page.keyboard.press('Tab')
      stops.push(await page.evaluate(() => { const e = document.activeElement as HTMLInputElement; return e.labels?.[0]?.textContent ?? e.getAttribute('aria-label') ?? e.textContent ?? '' }))
    }
    expect(stops).toEqual(['Log in', 'Name', 'Age', 'Password', 'Show the password', 'Sign up', 'Continue without an account'])
  }
  await name(page).focus()
  await page.keyboard.type('Key')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('alert').filter({ hasText: 'How old are you' })).toBeVisible()
  await expect(age(page)).toBeFocused()
  await axe('no age')
  await page.keyboard.type('19 years')
  await expect(age(page)).toHaveValue('19')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('alert').filter({ hasText: 'At least 8 characters' })).toBeVisible()
  await expect(password(page)).toBeFocused()
  await axe('wrong')
  await name(page).fill(newName())
  await password(page).focus()
  await page.keyboard.type(PASSWORD)
  await page.keyboard.press('Enter')
  await atToday(page)
  await page.goto('/#/settings')
  await expect(page.locator('.side-top').getByRole('button', { name: 'Log out' })).toBeVisible()
  await axe('settings')
  await page.getByRole('button', { name: 'Delete my account' }).click()
  await axe('delete')
  expect(found).toEqual([])
})

test('under 18 there is no AI in the app, on no screen and on no device', async ({ page, browser }) => {
  test.slow()
  const who = newName()
  const sent: string[] = []
  const mine = day({ ai: 'on', aiBy: 'claude', tasks: [task('Read chapter 4', { id: 'a', steps: ['Open the book'] })] })
  /** Every place that has the AI for others. */
  const nowhere = async (p: Page) => {
    p.on('request', (r) => r.url().includes('/api/biscuit') && r.method() === 'POST' && sent.push(r.url()))
    await p.goto('/#/settings')
    await expect(p.getByRole('switch', { name: /Ask about my energy/ })).toBeVisible()
    await p.waitForTimeout(700)
    await expect(p.locator('.side')).not.toContainText('AI')
    await p.goto('/#/empty')
    await expect(p.getByText('This happens on your phone.')).toBeVisible()
    await expect(p.getByText('Photo of a worksheet')).toHaveCount(0)
    await p.goto('/#/stuck/a')
    await expect(title(p)).toHaveText('What’s in the way?')
    await expect(p.getByLabel('Or in your own words')).toHaveCount(0)
    await p.goto('/#/start/a~tiny')
    await expect(button(p, 'Smaller, please')).toBeVisible()
    await p.waitForTimeout(500)
    await expect(p.getByRole('switch')).toHaveCount(0)
    await button(p, 'Smaller, please').click()
    await expect(p.getByRole('dialog')).toHaveCount(0)
    await expect(p.locator('.screen:not(.ghost)')).not.toContainText('AI')
  }
  await begin(page, mine, 'enter')
  await fill(page, who, PASSWORD, '17')
  await atToday(page)
  // A yes from before the sign-up does not count any more.
  await until(page, (s) => [s.ai, s.aiBy], ['new', null])
  await nowhere(page)
  await page.reload()
  await nowhere(page)
  const other = await phone(browser, 'enter/login', day({ ai: 'on', aiBy: 'claude' }))
  await fill(other, who)
  await atToday(other)
  await nowhere(other)
  // Not after many minutes there either.
  await other.clock.install()
  await other.goto('/#/tools')
  await other.locator('.tile', { hasText: 'Make it tiny' }).click()
  await expect(button(other, 'Smaller, please')).toBeVisible()
  await other.clock.fastForward(12 * 60_000)
  await expect(other.locator('.ai-note')).toHaveCount(0)
  // Starting over empties the day, but nobody gets older by it.
  await other.evaluate(() => {
    const words = JSON.stringify({ met: true })
    localStorage.setItem('nudgeling2', words)
    dispatchEvent(new StorageEvent('storage', { key: 'nudgeling2', newValue: words }))
  })
  await other.goto('/#/settings')
  await other.waitForTimeout(700)
  await expect(other.locator('.side')).not.toContainText('AI')
  expect(sent).toEqual([])
  await other.context().close()
})

test('whoever is 18 says yes once, and the age is not asked again', async ({ page }) => {
  await begin(page, day(), 'enter')
  await fill(page, newName(), PASSWORD, '18')
  await atToday(page)
  await page.goto('/#/settings')
  await page.getByRole('switch', { name: /Help from an AI/ }).click()
  const ask = page.getByRole('dialog', { name: 'Shall Claude help?' })
  await expect(ask).toContainText('sent to Anthropic')
  await expect(ask).not.toContainText('18')
  await ask.getByRole('button', { name: 'Turn it on' }).click()
  await expect(page.getByRole('switch', { name: /Help from an AI/ })).toHaveAttribute('aria-checked', 'true')
})

test('two devices side by side: what is added on one shows up on the other', async ({ page, browser }) => {
  const who = newName()
  await begin(page, day({ tasks: [task('One')] }), 'enter')
  await fill(page, who)
  await settled(page)
  const other = await phone(browser, 'enter/login')
  await fill(other, who)
  await atToday(other)
  await add(page, 'Just now')
  await expect(other.getByText('Just now')).toBeVisible({ timeout: 14_000 })
  await other.context().close()
})

test('a site without a database has no page for it', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#/')
  await button(page, 'Start').click()
  await expect(title(page)).toHaveText('This is Biscuit')
  await page.goto('/#/enter')
  await expect(title(page)).toHaveText('This is Biscuit')
  await page.goto('/#/settings')
  await expect(page.getByRole('heading', { name: 'Your things' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Your account' })).toHaveCount(0)
})

test('a server that says nothing does not stop anybody at the door', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.unroute('**/api/account*')
  await page.route('**/api/account*', () => {})
  await page.goto('/#/')
  await button(page, 'Start').click()
  await expect(title(page)).toHaveText('This is Biscuit', { timeout: 3000 })
})

test.describe('@chrome it fits, and every word can be read', () => {
  test.use({ hasTouch: false, contextOptions: { reducedMotion: 'reduce' } })
  for (const sky of ['day', 'evening', 'night'] as const)
    test(sky, async ({ page }) => {
      test.setTimeout(45_000)
      const found: string[] = []
      await begin(page, day({ sky, large: sky === 'evening' }), 'enter')
      for (const [width, height] of [[320, 568], [375, 667], [390, 844], [844, 390], [820, 1180], [1280, 720], [1920, 1080]]) {
        await page.setViewportSize({ width, height })
        const check = async (what: string) => {
          for (const w of [...(await calm(page)), ...(await faint(page))]) found.push(`${what}, ${width} by ${height}: ${w}`)
        }
        await page.goto('/#/enter')
        await page.reload()
        await expect(title(page)).toHaveText('Sign up')
        await check('new')
        await name(page).fill('Somebody with quite a long name 12345')
        await password(page).fill('short')
        await page.locator('.enter > button[type=submit]').click()
        await check('wrong')
        await button(page, 'Log in').click()
        await check('log in')
      }
      const who = newName()
      await page.setViewportSize({ width: 390, height: 844 })
      await button(page, 'Sign up').click()
      await fill(page, who)
      await atToday(page)
      await page.goto('/#/settings')
      await page.reload()
      for (const [width, height] of [[320, 568], [390, 844], [844, 390], [1280, 720]]) {
        await page.setViewportSize({ width, height })
        await page.locator('#side-account').scrollIntoViewIfNeeded()
        for (const w of [...(await calm(page)), ...(await faint(page))]) found.push(`settings, ${width} by ${height}: ${w}`)
        for (const what of ['Log out', 'Delete my account']) {
          // The list scrolls, so the second button can be where the first one was.
          await breath(page)
          await page.locator('#side-account').getByRole('button', { name: what }).click()
          for (const w of [...(await calm(page)), ...(await faint(page))]) found.push(`${what}, ${width} by ${height}: ${w}`)
          await page.keyboard.press('Escape')
          await expect(page.locator('.sheet')).toHaveCount(0)
        }
      }
      expect(found).toEqual([])
    })
})
