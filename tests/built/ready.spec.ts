import { readFileSync } from 'node:fs'
import { connect } from 'node:net'
import { expect, test, type Page } from '@playwright/test'

const SCREENS = ['energy', 'today', 'empty', 'task/new', 'bones', 'back', 'safe', 'tools', 'music', 'focus', 'dump', 'habits', 'buddy', 'pick', 'welcome', 'settings', 'hello', 'get']

const title = (page: Page) => page.locator('.screen:not(.ghost) h1')

/** Safari says after a reload that memory shared between threads is off. Nothing here uses it. */
const FINE = /AudioContext|not cross-origin isolated/

/** Everything the browser complains about, a blocked style or script included. */
function complaints(page: Page) {
  const found: string[] = []
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !FINE.test(m.text()) && found.push(m.text()))
  page.on('pageerror', (e) => found.push(e.message))
  return found
}

/** Waits until the worker has everything on the device. */
const movedIn = (page: Page) =>
  page.evaluate(async () => {
    await navigator.serviceWorker.ready
    while (!navigator.serviceWorker.controller) await new Promise((r) => setTimeout(r, 50))
  })

test('every screen works under the security policy, and nothing goes to another site', async ({ page }) => {
  const found = complaints(page)
  const strangers: string[] = []
  page.on('request', (r) => !/^(http:\/\/localhost:4181|blob:|data:)/.test(r.url()) && strangers.push(r.url()))
  const first = await page.goto('/?demo')
  const policy = first!.headers()['content-security-policy']
  expect(policy).toContain("default-src 'none'")
  expect(policy).not.toContain('unsafe')
  await page.locator('.screen').waitFor()
  for (const name of SCREENS) {
    await page.evaluate((n) => (location.hash = `#/${n}`), name)
    await page.waitForTimeout(120)
    await expect(title(page)).toBeVisible()
  }
  // React's own styles still arrive: a card has its colour, Biscuit his place.
  expect(await page.evaluate(() => [...document.querySelectorAll('.w-actor')].some((a) => getComputedStyle(a).transform !== 'none'))).toBe(true)
  expect(found).toEqual([])
  expect(strangers).toEqual([])
})

test('a script or a page from elsewhere is not let in', async ({ page }) => {
  await page.goto('/')
  const ran = await page.evaluate(async () => {
    const s = document.createElement('script')
    s.textContent = 'window.intruder = true'
    document.body.append(s)
    const out = await fetch('https://example.com/').then(() => 'reached', () => 'blocked')
    return { intruder: 'intruder' in window, out }
  })
  expect(ran).toEqual({ intruder: false, out: 'blocked' })
})

test('the AI answers through the finished server function', async ({ page }) => {
  await page.goto('/')
  const answer = await page.evaluate(async () => {
    const ready = await fetch('/api/biscuit').then((r) => r.json())
    const r = await fetch('/api/biscuit', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ask: 'steps', by: ready.by, title: 'History essay', text: 'History essay' }) })
    return { ready, status: r.status, body: await r.json() }
  })
  expect(answer.ready).toEqual({ ready: true, by: 'claude' })
  expect(answer.status).toBe(200)
  expect(answer.body.steps).toHaveLength(4)
})

test('signs up, saves and logs in on the finished site, and the cookie stays out of reach', async ({ page, context }) => {
  const found = complaints(page)
  const who = `Built ${Date.now().toString(36)}${test.info().parallelIndex}`
  const fill = async () => {
    await page.getByLabel('Name').fill(who)
    // Only signing up asks for it.
    const age = page.getByLabel('Age', { exact: true })
    if (await age.count()) await age.fill('19')
    await page.getByLabel('Password', { exact: true }).fill('a good password')
    await page.waitForTimeout(600)
    await page.locator('.enter > button[type=submit]').click()
  }
  await page.goto('/#/enter')
  await expect(title(page)).toHaveText('Sign up')
  await fill()
  await expect(title(page)).toHaveText('This is Biscuit')
  expect((await context.cookies()).map((c) => [c.name, c.httpOnly, c.sameSite, c.path])).toEqual([['nudgeling', true, 'Strict', '/api']])
  expect(await page.evaluate(() => document.cookie)).toBe('')
  const day = await page.evaluate(() => fetch('/api/account').then((r) => r.json()))
  expect([day.who, JSON.parse(day.day).tasks]).toEqual([who, []])
  // Another device: nothing is on it yet.
  await context.clearCookies()
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await page.goto('/#/enter/login')
  await fill()
  await expect(title(page)).toHaveText('This is Biscuit')
  expect(found).toEqual([])
})

test('@chrome opens without a connection after the first visit, and keeps what was done', async ({ page, context }) => {
  const found = complaints(page)
  await page.goto('/?demo#/energy')
  await movedIn(page)
  await page.getByRole('button', { name: /^Low/ }).click()
  await expect(title(page)).toHaveText('Three bones today')
  await context.setOffline(true)
  await page.reload()
  await expect(title(page)).toHaveText('Three bones today')
  await page.locator('.task-main').first().click()
  await page.getByRole('button', { name: 'Start and fetch a bone' }).click()
  await expect(title(page)).toHaveText('You’re doing it')
  await page.reload()
  await expect(title(page)).toHaveText('You’re doing it')
  expect(await page.evaluate(() => document.fonts.check('600 20px Fraunces'))).toBe(true)
  expect(found.filter((f) => !/Failed to load resource|ERR_INTERNET_DISCONNECTED/.test(f))).toEqual([])
})

test('@chrome when time is up and nobody looks, a note comes from the worker', async ({ page, context }) => {
  await context.grantPermissions(['notifications'])
  await page.addInitScript(() => Object.defineProperty(document, 'hidden', { get: () => (window as unknown as { away?: boolean }).away ?? false }))
  await page.goto('/?demo#/settings')
  await movedIn(page)
  await page.getByRole('switch', { name: /Tell me when time is up/ }).click()
  await expect(page.getByRole('switch', { name: /Tell me when time is up/ })).toHaveAttribute('aria-checked', 'true')
  await page.evaluate(() => {
    ;(window as unknown as { away: boolean }).away = true
    const key = 'nudgeling2.demo'
    const s = JSON.parse(localStorage.getItem(key)!)
    s.timer = { kind: 'break', minutes: 5, endsAt: Date.now() + 400, left: null }
    localStorage.setItem(key, JSON.stringify(s))
    dispatchEvent(new StorageEvent('storage', { key, newValue: JSON.stringify(s) }))
  })
  const notes = () => page.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map((n) => [n.title, n.body, new URL(n.icon).pathname].join(' | ')))
  await expect.poll(notes).toEqual(['Nudgeling | Break’s over, whenever you’re ready. | /icon-192.png'])
})

test('@chrome a new version replaces the old one', async ({ page }) => {
  await page.goto('/')
  await movedIn(page)
  await page.evaluate(async () => {
    const old = await caches.open('biscuit-older')
    await old.put('/', new Response('old'))
    await (await navigator.serviceWorker.getRegistration())!.unregister()
  })
  await page.reload()
  await movedIn(page)
  await expect.poll(() => page.evaluate(() => caches.keys())).toHaveLength(1)
  expect(await page.evaluate(() => caches.keys())).not.toContain('biscuit-older')
})

test('@chrome can be installed like an app', async ({ page, context }) => {
  await page.goto('/')
  await movedIn(page)
  const cdp = await context.newCDPSession(page)
  const { errors } = (await cdp.send('Page.getAppManifest')) as { errors: unknown[] }
  expect(errors).toEqual([])
  const { installabilityErrors } = (await cdp.send('Page.getInstallabilityErrors')) as { installabilityErrors: { errorId: string }[] }
  expect(installabilityErrors.filter((e) => e.errorId !== 'in-incognito')).toEqual([])
})

test('the pictures it names are there, in the size it says', async ({ page, request }) => {
  await page.goto('/')
  const size = (png: Buffer) => `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`
  const manifest = JSON.parse(readFileSync('dist/app.webmanifest', 'utf8'))
  for (const icon of manifest.icons.filter((i: { type: string }) => i.type === 'image/png')) {
    const r = await request.get(icon.src)
    expect(r.ok(), icon.src).toBe(true)
    expect(size(await r.body())).toBe(icon.sizes)
  }
  expect(size(await (await request.get('/icon-180.png')).body())).toBe('180x180')
  expect(size(await (await request.get('/share.png')).body())).toBe('1200x630')
  expect((await request.get('/icon.svg')).headers()['content-type']).toContain('svg')
})

test('someone who leaves in the middle of a question does not stop the server', async ({ baseURL }) => {
  const { hostname, port, host } = new URL(baseURL!)
  await new Promise<void>((done) => {
    const line = connect(Number(port), hostname, () => {
      line.write(`POST /api/biscuit HTTP/1.1\r\nHost: ${host}\r\nOrigin: ${baseURL}\r\nContent-Type: application/json\r\nContent-Length: 500\r\n\r\n{"ask":"steps"`)
      setTimeout(() => line.destroy(), 150)
    })
    line.on('close', () => setTimeout(done, 300))
  })
  expect(await (await fetch(`${baseURL}/api/biscuit`)).json()).toEqual({ ready: true, by: 'claude' })
})

test('the keys, the words for the AI and the database stay on the server', () => {
  const list = JSON.parse(readFileSync('dist/sw.js', 'utf8').match(/const FILES = (\[.*\])/)![1]) as string[]
  const script = list.find((f) => f.endsWith('.js'))!
  const text = readFileSync(`dist${script}`, 'utf8')
  for (const secret of ['a-key-for-tests', 'ANTHROPIC', 'GROQ', 'You help inside Nudgeling', 'claude-opus', 'gpt-oss', 'DATABASE_URL', 'postgres', 'scrypt', 'select ']) expect(text).not.toContain(secret)
})

test('the slides come as a PDF, and are not kept on the device', async ({ request }) => {
  const deck = await request.get('/Nudgeling-deck.pdf')
  expect(deck.headers()['content-type']).toContain('application/pdf')
  expect(await deck.body()).toEqual(readFileSync('docs/Nudgeling-deck.pdf'))
  expect(await (await request.get('/sw.js')).text()).not.toContain('Nudgeling-deck')
})

test('@chrome without a connection the slides are not there, and the app does not open in their place', async ({ page, context }) => {
  await page.goto('/')
  await movedIn(page)
  await context.setOffline(true)
  await expect(page.goto('/Nudgeling-deck.pdf')).rejects.toThrow(/ERR_INTERNET_DISCONNECTED/)
})
