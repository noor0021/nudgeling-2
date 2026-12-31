import type { Page } from '@playwright/test'
import { breath, button, demo, expect, play, real, saved, test, title, today } from './app.ts'

/** The settings: a sidebar over whatever is there. */
const DEMO = 'nudgeling2.demo'
const side = (page: Page) => page.getByRole('dialog', { name: 'Settings' })
const menu = (page: Page) => page.locator('.menu')
const flip = (page: Page, name: string | RegExp) => side(page).getByRole('switch', { name })
const open = async (page: Page) => {
  await menu(page).click()
  await expect(side(page)).toBeVisible()
}
const ONE = { id: 'a', title: 'Read a page', note: '', steps: ['Open the book', 'Read a page'], at: 0, done: null, by: null, rests: null, moment: null, fine: false, looks: null, spot: '' }

test('it opens over the screen and closes in every way, and the screen stays', async ({ page, browserName }) => {
  await demo(page, 'bones')
  await open(page)
  await expect(page).toHaveURL(/#\/settings$/)
  await expect(title(page)).toHaveText('Biscuit’s collection')

  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/#\/bones$/)
  await expect(page.locator('.side')).toHaveCount(0)
  // Safari never focuses a button on a click, so there is nothing to give back.
  if (browserName !== 'webkit') await expect(menu(page)).toBeFocused()

  await open(page)
  await page.goBack()
  await expect(page.locator('.side')).toHaveCount(0)
  await expect(title(page)).toHaveText('Biscuit’s collection')

  await open(page)
  await side(page).getByRole('button', { name: 'Close' }).click()
  await expect(page.locator('.side')).toHaveCount(0)

  await open(page)
  await page.waitForTimeout(500)
  await page.mouse.click(382, 400)
  await expect(page.locator('.side')).toHaveCount(0)
  await expect(page).toHaveURL(/#\/bones$/)
})

test('a reload keeps it open over the same screen, and its address works by itself', async ({ page }) => {
  await demo(page, 'safe')
  await open(page)
  await page.reload()
  await expect(side(page)).toBeVisible()
  await expect(title(page)).toHaveText('Safe Corner')
  // Two quick presses close it once, and do not leave the page.
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await expect(page).toHaveURL(/#\/safe$/)
  await page.goto('/?demo#/settings')
  await page.reload()
  await expect(side(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.side')).toHaveCount(0)
  await expect(title(page)).toBeVisible()
})

test('from the settings to somewhere else: the way back does not lead through them', async ({ page }) => {
  await demo(page, 'tools')
  await open(page)
  await button(page, /How it works/).click()
  await expect(page.locator('.tour .tip[data-on]')).toContainText('Come along!')
  await expect(page.locator('.side')).toHaveCount(0)
  await page.goBack()
  await expect(title(page)).toHaveText('Toolbox')
  await expect(page.locator('.side')).toHaveCount(0)
})

test('@chrome a finger pushes it away, a short push does not, and scrolling is only scrolling', async ({ page, context }) => {
  await demo(page)
  await open(page)
  await page.waitForTimeout(500)
  const cdp = await context.newCDPSession(page)
  const drag = async (from: [number, number], to: [number, number], steps: number, ms: number) => {
    const touch = (type: string, x: number, y: number) => cdp.send('Input.dispatchTouchEvent', { type: type as 'touchStart', touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
    await touch('touchStart', ...from)
    for (let i = 1; i <= steps; i++) {
      await touch('touchMove', from[0] + ((to[0] - from[0]) * i) / steps, from[1] + ((to[1] - from[1]) * i) / steps)
      await page.waitForTimeout(ms)
    }
    await touch('touchEnd', ...to)
  }
  const sounds = await flip(page, /Sounds/).getAttribute('aria-checked')
  // Slowly and not far: it comes back, and the switch under the finger was not tapped.
  await drag([240, 320], [180, 322], 8, 90)
  await page.waitForTimeout(600)
  await expect(side(page)).toBeVisible()
  expect(await page.locator('.side').evaluate((d) => new DOMMatrixReadOnly(getComputedStyle(d).transform).e)).toBe(0)
  expect(await flip(page, /Sounds/).getAttribute('aria-checked')).toBe(sounds)
  // Up: the list scrolls, the sidebar stays.
  await drag([200, 600], [190, 300], 8, 16)
  await page.waitForTimeout(400)
  await expect(side(page)).toBeVisible()
  expect(await page.locator('.side-list').evaluate((e) => e.scrollTop)).toBeGreaterThan(100)
  // A quick push is enough.
  await drag([260, 400], [150, 404], 5, 12)
  await expect(page.locator('.side')).toHaveCount(0)
  await expect(page).toHaveURL(/#\/today$/)
})

test('the sky, the letters and the movement change at once, and stay that way', async ({ page }) => {
  await demo(page)
  const look = () => page.evaluate(() => ({ light: document.documentElement.dataset.light, still: document.documentElement.hasAttribute('data-still'), size: getComputedStyle(document.documentElement).fontSize, petals: document.querySelectorAll('.w-drift').length }))
  expect(await look()).toEqual({ light: 'day', still: false, size: '16px', petals: 1 })
  await open(page)
  await side(page).getByRole('radio', { name: 'Night' }).click()
  await flip(page, /Movement/).click()
  await flip(page, /Larger letters/).click()
  const chosen = { light: 'night', still: true, size: '19px', petals: 0 }
  expect(await look()).toEqual(chosen)
  await page.reload()
  await expect(title(page)).toBeVisible()
  expect(await look()).toEqual(chosen)
  // With the arrow keys, like any choice.
  await side(page).getByRole('radio', { name: 'Night' }).focus()
  await page.keyboard.press('ArrowLeft')
  await expect(side(page).getByRole('radio', { name: 'Evening' })).toBeFocused()
  await flip(page, /Movement/).click()
  // The list scrolls by itself here, and brings the next switch to the very same place.
  await breath(page)
  await flip(page, /Larger letters/).click()
  expect(await look()).toEqual({ light: 'evening', still: false, size: '16px', petals: 1 })
})

test('when the device asks for less motion, the app cannot be louder', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await demo(page, 'settings')
  const moves = flip(page, /Movement/)
  await expect(moves).toHaveAttribute('aria-checked', 'false')
  await expect(moves).toContainText('Your device asks for less of it')
  await moves.click({ force: true })
  await expect(moves).toHaveAttribute('aria-checked', 'false')
  expect((await saved(page, DEMO)).moves).toBe(true)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(moves).toHaveAttribute('aria-checked', 'true')
})

test('a tool that is put away is gone everywhere, and nothing in it is lost', async ({ page }) => {
  await demo(page, 'tools')
  await open(page)
  for (const name of ['Music', 'Body double', 'Brain dump']) await flip(page, name).click()
  await expect(flip(page, 'Music')).toHaveAttribute('aria-checked', 'false')
  await page.keyboard.press('Escape')
  await expect(page.locator('.tile')).toHaveCount(6)
  for (const name of ['Music', 'Body double', 'Brain dump']) await expect(page.locator('.tile', { hasText: name })).toHaveCount(0)
  // Not even its address leads there.
  await page.evaluate(() => (location.hash = '#/music'))
  await expect(title(page)).toHaveText('Toolbox')
  // Nor the ways in that use it.
  const id = (await saved(page, DEMO)).tasks[0].id
  await page.evaluate((x) => (location.hash = `#/stuck/${x}`), id)
  await page.getByText('I feel low').click()
  await expect(button(page, 'Breathe')).toBeVisible()
  await expect(button(page, 'Some music')).toHaveCount(0)
  await button(page, 'It’s something else').click()
  await page.getByText('I keep drifting off').click()
  await expect(button(page, 'Another idea')).toBeVisible()
  await expect(button(page, 'Study with Biscuit')).toHaveCount(0)
  await button(page, 'It’s something else').click()
  await page.getByText('It’s so boring').click()
  await expect(page.locator('.step')).not.toContainText('Puppy steps')
  // The line under the tiles leads to where they are.
  await page.evaluate(() => (location.hash = '#/tools'))
  await button(page, '3 tools are put away.').click()
  await expect(flip(page, 'Music')).toBeInViewport()
  await flip(page, 'Brain dump').click()
  await page.keyboard.press('Escape')
  await page.locator('.tile', { hasText: 'Brain dump' }).click()
  await expect(page.locator('.thought')).toHaveCount(2)
})

test('what plays or runs in a tool stops when it is put away, and a clock can come back', async ({ page }) => {
  await demo(page, 'music')
  await button(page, 'Play Soft morning').click()
  await page.evaluate(() => (location.hash = '#/focus'))
  await button(page, 'Start').click()
  await page.evaluate(() => (location.hash = '#/settings'))
  await flip(page, 'Music').click()
  await flip(page, 'Focus timer').click()
  expect((await saved(page, DEMO)).timer).toBeNull()
  await expect(title(page)).toHaveText('Toolbox')
  await expect(page).toHaveTitle('Toolbox · Nudgeling')
  // The word at the edge is inside the sidebar, where it can be tapped.
  await side(page).getByRole('button', { name: 'Undo' }).click()
  expect((await saved(page, DEMO)).timer?.kind).toBe('focus')
  await expect(flip(page, 'Focus timer')).toHaveAttribute('aria-checked', 'true')
  await flip(page, 'Music').click()
  await page.evaluate(() => (location.hash = '#/music'))
  await expect(button(page, 'Play Soft morning')).toBeVisible()
})

test('new thoughts and a friend bring their tool back', async ({ page }) => {
  await real(page, 'empty', (s) => ({ ...s, ai: 'off', away: ['dump', 'buddy'] }))
  await page.getByLabel('What’s in there?').fill('call mum, am I even good at this')
  await button(page, 'Sort it for me').click()
  await button(page, 'Put these in my day').click()
  expect((await saved(page)).away).toEqual(['buddy'])
  const ends = Math.floor(Date.now() / 1000) + 25 * 60
  await page.evaluate((code) => (location.hash = `#with=${code}-25`), ends.toString(36))
  await button(page, 'Sit down with them').click()
  await expect(title(page)).toHaveText('Study buddy')
  expect((await saved(page)).away).toEqual([])
  // A link that is over offers a new round, and that one needs the desk too.
  await button(page, 'Leave the desk').click()
  await page.evaluate(() => (location.hash = '#/settings'))
  await flip(page, 'Body double').click()
  await page.keyboard.press('Escape')
  await expect(title(page)).toHaveText('Toolbox')
  await page.evaluate(() => (location.hash = '#with=x-25'))
  await button(page, 'Start a new one').click()
  await expect(title(page)).toHaveText('Study buddy')
})

test('a new visitor can open them by their address too', async ({ page }) => {
  await page.goto('/#/settings')
  await expect(side(page)).toBeVisible()
  await side(page).getByRole('radio', { name: 'Evening' }).click()
  await page.keyboard.press('Escape')
  await expect(page.locator('.side')).toHaveCount(0)
  await expect(title(page)).toHaveText('How’s your energy today?')
  expect((await saved(page)).sky).toBe('evening')
})

test('without the question every day is an okay one', async ({ page }) => {
  await demo(page)
  await expect(title(page)).toHaveText('Three bones today')
  await open(page)
  await flip(page, /Ask about my energy/).click()
  await page.keyboard.press('Escape')
  await expect(title(page)).toHaveText('Five bones today')
  await expect(button(page, 'Change energy')).toHaveCount(0)
  await page.reload()
  await expect(title(page)).toHaveText('Five bones today')
  await open(page)
  await flip(page, /Ask about my energy/).click()
  await page.keyboard.press('Escape')
  await expect(title(page)).toHaveText('How’s your energy today?')
})

test('hints: off means none, and on again they start from the beginning', async ({ page }) => {
  await real(page, 'today', (s) => ({ ...s, tasks: [ONE], hints: false }))
  await expect(title(page)).toHaveText('One bone today')
  await page.waitForTimeout(700)
  await expect(page.locator('.tip')).toHaveCount(0)
  await page.getByRole('link', { name: 'Bones' }).click()
  await expect(page.getByText('12 more for a new kennel. Saved bones stay.')).toBeVisible()
  await page.getByRole('link', { name: 'Today' }).click()
  await open(page)
  await flip(page, /Hints from Biscuit/).click()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Got it' }).click()
  await expect(page.locator('.tip')).toHaveCount(0)
  // The introduction is no hint: he always explains there.
  await page.evaluate(() => (location.hash = '#/hello'))
  await play(page, 1)
  await expect(page.locator('.tip[data-on]')).toBeVisible()
})

test('focus rounds: the timer, the break and the desk follow', async ({ page }) => {
  await demo(page, 'focus')
  await page.evaluate(() => (location.hash = '#/settings'))
  await side(page).getByRole('radio', { name: '50 min' }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('timer')).toHaveText('50:00')
  await expect(button(page, 'Break 10 minutes')).toBeVisible()
  await page.getByRole('link', { name: 'Tools' }).click()
  await expect(page.locator('.tile', { hasText: 'Focus timer' })).toContainText('50 min, then rest')
  await page.locator('.tile', { hasText: 'Body double' }).click()
  await expect(page.getByRole('timer')).toHaveText('50:00')
  // A friend who scans the code sits down for as long.
  await button(page, 'Invite').click()
  await button(page, 'Start 50 minutes').click()
  const { seat, timer } = await saved(page, DEMO)
  expect([seat?.minutes, timer?.minutes, timer?.endsAt === seat?.endsAt]).toEqual([50, 50, true])
})

test('on a phone, which stops pages in the background, no note is promised', async ({ page }) => {
  await demo(page, 'settings')
  await expect(flip(page, /Help from an AI/)).toBeVisible()
  await expect(flip(page, /Tell me when time is up/)).toHaveCount(0)
})

test.describe('on a computer', () => {
  test.use({ hasTouch: false })
  test('a note when the time is up: only after a yes, and only when nobody looks', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { notes: string[]; away: boolean; Notification: unknown }
      w.notes = []
      w.away = false
      let leave = sessionStorage.getItem('leave') ?? 'default'
      class Note {
        static get permission() {
          return leave
        }
        static async requestPermission() {
          sessionStorage.setItem('leave', (leave = 'granted'))
          return leave
        }
        constructor(name: string, how: { body: string }) {
          w.notes.push(`${name}: ${how.body}`)
        }
        close() {}
      }
      w.Notification = Note
      Object.defineProperty(document, 'hidden', { get: () => w.away })
    })
    const notes = () => page.evaluate(() => (window as unknown as { notes: string[] }).notes)
    const run = (ms: number) =>
      page.evaluate(
        ([key, ends]) => {
          const s = JSON.parse(localStorage.getItem(key as string)!)
          s.timer = { kind: 'focus', minutes: 25, endsAt: Date.now() + (ends as number), left: null }
          localStorage.setItem(key as string, JSON.stringify(s))
          dispatchEvent(new StorageEvent('storage', { key: key as string, newValue: JSON.stringify(s) }))
        },
        [DEMO, ms] as const,
      )
    await demo(page, 'settings')
    const tell = flip(page, /Tell me when time is up/)
    await expect(tell).toHaveAttribute('aria-checked', 'false')
    await tell.click()
    await expect(tell).toHaveAttribute('aria-checked', 'true')
    await page.keyboard.press('Escape')
    await run(300)
    await expect(page.getByText('25 minutes. Stretch a little.')).toBeVisible()
    expect(await notes()).toEqual([])
    await page.evaluate(() => ((window as unknown as { away: boolean }).away = true))
    await run(300)
    await expect.poll(notes).toEqual(['Nudgeling: 25 minutes. Stretch a little.'])
  })
})

test('on a wide window the button is by the name, wherever the navigation is', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await demo(page, 'music')
  await expect(menu(page)).toBeVisible()
  await open(page)
  await page.keyboard.press('Escape')
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(menu(page)).toBeHidden()
  await page.getByRole('link', { name: 'Tools' }).click()
  await expect(menu(page)).toBeVisible()
  await page.goto('/')
  await expect(menu(page)).toBeHidden()
})

test('the copy of everything has the settings in it', async ({ page }) => {
  await real(page, 'today', (s) => ({ ...s, tasks: [ONE], energy: { day: today(), level: 'okay' }, sky: 'night', away: ['pick'], round: 15 }))
  await open(page)
  const [file] = await Promise.all([page.waitForEvent('download'), button(page, /Save a copy/).click()])
  const path = await file.path()
  await side(page).getByRole('radio', { name: 'Day', exact: true }).click()
  await flip(page, 'Pick for me').click()
  await page.locator('input[type=file]').setInputFiles(path)
  await expect(page.locator('.side')).toHaveCount(0)
  await expect(page.getByText('Your copy is back')).toBeVisible()
  expect(await saved(page)).toMatchObject({ sky: 'night', away: ['pick'], round: 15 })
  await button(page, 'Undo').click()
  expect(await saved(page)).toMatchObject({ sky: 'day', away: [], round: 15 })
})

test('the sky goes with the real time by itself, while the app is open', async ({ page }) => {
  const at = (h: number, m = 0) => new Date(2026, 11, 30, h, m)
  const light = page.locator('html')
  await page.clock.install({ time: at(17, 10) })
  await real(page, 'settings', (s) => ({ ...s, sky: 'outside', seen: '2026-12-30', energy: { day: '2026-12-30', level: 'okay' } }))
  await expect(page.getByRole('radio', { name: 'Auto' })).toHaveAttribute('aria-checked', 'true')
  await expect(page.getByText('Goes with the real time')).toBeVisible()
  await expect(light).toHaveAttribute('data-light', 'day')
  for (const [h, m, then] of [[17, 16, 'evening'], [20, 31, 'night']] as const) {
    await page.clock.setSystemTime(at(h, m))
    await page.clock.runFor(31_000)
    await expect(light).toHaveAttribute('data-light', then)
  }
  // Somebody comes back to the open page in the morning: it is day at once.
  await page.clock.setSystemTime(new Date(2026, 11, 31, 9))
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(light).toHaveAttribute('data-light', 'day')
  // Whoever wants it always dark can have that, and finds the way back.
  await page.getByRole('radio', { name: 'Night' }).click()
  await expect(page.getByText('Always night. Auto follows the clock.')).toBeVisible()
  await expect(light).toHaveAttribute('data-light', 'night')
  await page.getByRole('radio', { name: 'Auto' }).click()
  await expect(light).toHaveAttribute('data-light', 'day')
})
