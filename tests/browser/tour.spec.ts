import type { Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { CHAPTERS, stopsFor } from '../../src/app/stops.ts'
import { TOOLS } from '../../src/app/tools.ts'
import { breath, button, demo, expect, inTour, real, saved, test, title, twice } from './app.ts'
import { edges, faint, hold } from './eyes.ts'

const says = (page: Page) => page.locator('.tour .tip[data-on]')
const next = (page: Page) => inTour(page, /^(Next, \d+ of \d+|My turn|Thank you)$/)
const stops = (page: Page, met = true) => page.evaluate(() => 'Notification' in window && matchMedia('(hover: hover)').matches).then((notes) => stopsFor({ sky: 'outside', notes, met }))

/** A second tap counts after half a second (src/ui/tap.ts). Here the clock goes on without anybody waiting for it. */
const quickly = (page: Page) =>
  page.addInitScript(() => {
    const real = performance.now.bind(performance)
    let more = 0
    performance.now = () => real() + more
    addEventListener('keydown', () => (more += 500), true)
  })
/** A key before his first words would only make him hurry. */
const begun = (page: Page) => expect(says(page)).toContainText('Come along!')
const on = async (page: Page, words: string) => {
  await page.keyboard.press('ArrowRight')
  await expect(says(page)).toHaveText(words)
}

/** Runs in the page: whatever keeps somebody from seeing what he points at, or from going on. */
function wrong(at: string | null): string[] {
  const out: string[] = []
  const AIR = 7
  type Box = { left: number; top: number; right: number; bottom: number }
  const box = (el: Element): Box => {
    const { left, top, right, bottom } = el.getBoundingClientRect()
    return { left, top, right, bottom }
  }
  const over = (a: Box, b: Box, much = 2) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > much && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > much
  const tour = document.querySelector('.tour')!
  const bubble = tour.querySelector<HTMLElement>('.tip[data-on]')
  if (!bubble) return ['he says nothing']
  const words = box(bubble)
  const bar = box(tour.querySelector('.t-bar')!)
  const small = tour.querySelector('.t-dog')
  if (words.left < 3 || words.top < 3 || words.right > innerWidth - 3 || words.bottom > innerHeight - 3) out.push('his words leave the window')
  if (over(words, bar)) out.push('his words lie on the buttons')
  const p = bubble.querySelector('p')!
  if (p.scrollWidth > p.clientWidth + 1) out.push('his words are cut')
  const buttons = [...tour.querySelectorAll<HTMLElement>('.t-bar button')].filter((b) => getComputedStyle(b).visibility !== 'hidden' && b.offsetWidth)
  for (const [i, b] of buttons.entries()) {
    const a = box(b)
    if (a.left < 0 || a.right > innerWidth || a.bottom > innerHeight || a.top < 0) out.push(`outside: ${b.textContent}`)
    if (b.scrollWidth > b.clientWidth + 1) out.push(`cut: ${b.textContent}`)
    if (a.bottom - a.top < 32) out.push(`too low to tap: ${b.textContent}`)
    for (const c of buttons.slice(i + 1)) if (over(a, box(c), 0.5)) out.push(`${b.textContent} lies on ${c.textContent}`)
  }
  if (small) {
    const d = box(small.querySelector('.b-all')!)
    const inner = { left: d.left + (d.right - d.left) * 0.2, right: d.right - (d.right - d.left) * 0.25, top: d.top + 4, bottom: d.bottom }
    if (over(inner, words, 4)) out.push('his words lie on him')
    if (d.right > innerWidth || inner.bottom > bar.top + 8) out.push('he does not fit on his hill')
  }
  if (!at) return out

  const ring = tour.querySelector('.t-light[data-on] .t-ring')
  if (!ring) return [...out, 'nothing is lit']
  const r = box(ring)
  const light = { left: r.left + AIR, top: r.top + AIR, right: r.right - AIR, bottom: r.bottom - AIR }
  const things = [...document.querySelectorAll<HTMLElement>(`.app ${at}`)].filter((el) => el.getClientRects().length)
  const boxes = things.map((el) => {
    if (el.tagName !== 'H1') return box(el)
    const range = document.createRange()
    range.selectNodeContents(el)
    return range.getBoundingClientRect()
  })
  const thing = { left: Math.min(...boxes.map((b) => b.left)), top: Math.min(...boxes.map((b) => b.top)), right: Math.max(...boxes.map((b) => b.right)), bottom: Math.max(...boxes.map((b) => b.bottom)) }
  if (Math.abs(light.left - thing.left) > 2 || Math.abs(light.right - thing.right) > 2) out.push('the light is beside it')
  if (light.top < thing.top - 2 || light.bottom > thing.bottom + 2) out.push('the light is above or below it')
  const shown = light.bottom - light.top
  // Something very long may go on behind him, but its beginning is there.
  if (shown < thing.bottom - thing.top - 2 && (shown < 120 || light.top > thing.top + 2)) out.push(`only ${Math.round(shown)} of ${Math.round(thing.bottom - thing.top)} px are lit`)
  if (light.top < 0 || light.bottom > innerHeight || light.left < 0 || light.right > innerWidth) out.push('it is outside the window')
  if (over(light, words)) out.push('his words cover it')
  if (over(light, bar)) out.push('the buttons cover it')
  if (small && over(light, { ...box(small.querySelector('.b-all')!), top: box(small.querySelector('.b-all')!).top + 6 })) out.push('he covers it')
  const top = document.querySelector('.side-top')
  if (top && document.querySelector('.side[open]') && over(light, box(top))) out.push('it is behind the top of the settings')
  const tip = new DOMMatrixReadOnly(getComputedStyle(tour.querySelector('.t-paw > div')!).transform).f
  const side = new DOMMatrixReadOnly(getComputedStyle(tour.querySelector('.t-paw')!).transform).e
  if (side < light.left - 4 || side > light.right + 4 || tip < light.top - 4 || tip > light.bottom + 4) out.push('his paw is somewhere else')
  return out
}
/** What is still wrong once everything has come to rest. */
async function look(page: Page, at: string | undefined) {
  let found: string[] = []
  for (let i = 0; i < 10; i++) {
    found = await page.evaluate(wrong, at ?? null)
    if (!found.length) return found
    await page.waitForTimeout(100)
  }
  return found
}

test.describe('@chrome every single thing he shows can be seen', () => {
  // Without touch the settings have one line more.
  test.use({ hasTouch: false, contextOptions: { reducedMotion: 'reduce' } })
  const all = async (page: Page, change: Parameters<typeof real>[2] = (s) => s) => {
    test.setTimeout(45_000)
    await quickly(page)
    await real(page, 'hello/around', change)
    const found: string[] = []
    for (const [i, stop] of (await stops(page)).entries()) {
      if (i) await on(page, stop.says)
      else await expect(says(page)).toHaveText(stop.says)
      for (const w of await look(page, stop.at)) found.push(`${i + 1} (${stop.at}): ${w}`)
    }
    expect(found).toEqual([])
  }
  for (const [width, height] of [
    [320, 568], [360, 640], [375, 667], [390, 664], [390, 844], [402, 714], [430, 932], // phones, some with the bars of their browser
    [667, 375], [844, 390], [932, 430], // phones held sideways
    [600, 960], [820, 1180], // tablets
    [900, 700], [1024, 768], [1280, 720], [1920, 1080], [2560, 1300], // laptops and large screens
  ] as const)
    test(`${width} by ${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await all(page)
    })
  for (const [width, height] of [[360, 740], [1280, 720]] as const)
    test(`with larger letters, ${width} by ${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await all(page, (s) => ({ ...s, large: true }))
    })
})

test.describe('@chrome his words are easy to read', () => {
  test.use({ hasTouch: false, contextOptions: { reducedMotion: 'reduce' } })
  const axe = readFileSync('node_modules/axe-core/axe.min.js', 'utf8')
  for (const light of ['day', 'evening', 'night'] as const)
    for (const [width, height] of [[390, 844], [1280, 760]] as const)
      test(`${light}, ${width} by ${height}`, async ({ page }) => {
        test.setTimeout(45_000)
        await page.setViewportSize({ width, height })
        await quickly(page)
        await real(page, 'hello/around', (s) => ({ ...s, sky: light }))
        await page.addScriptTag({ content: axe })
        const found: string[] = []
        const list = await stops(page)
        for (const [i, stop] of list.entries()) {
          if (i) await page.keyboard.press('ArrowRight')
          await expect(says(page)).toHaveText(stop.says)
          // The other skies are shown while he explains them. After that it gets light or dark again, softly.
          if (stop.at === '.skies') continue
          if (list[i - 1]?.at === '.skies') await page.waitForTimeout(400)
          if (i % 3 === 0 || i > list.length - 3) for (const w of await faint(page)) found.push(`${i + 1}: ${w}`)
          if (i % 12 !== 0) continue
          const r = await page.evaluate(() => (window as any).axe.run(document.querySelector('.tour'), { resultTypes: ['violations'], rules: { region: { enabled: false } } }))
          for (const v of r.violations) for (const n of v.nodes) found.push(`${i + 1}: ${v.id} ${n.target} ${n.any[0]?.message ?? ''}`)
        }
        expect(found).toEqual([])
      })
})

test.describe('behind the clock and the bar of a phone the colours go on, light or dark', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } })
  for (const light of ['day', 'evening', 'night'] as const)
    test(light, async ({ page }) => {
      test.setTimeout(45_000)
      await page.setViewportSize({ width: 402, height: 714 })
      await quickly(page)
      await real(page, 'hello/around', (s) => ({ ...s, sky: light }))
      await begun(page)
      await hold(page)
      const found: string[] = []
      const list = await stops(page)
      for (const [i, stop] of list.entries()) {
        if (i) await on(page, stop.says)
        const was = list[i - 1]
        if (was && was.on === stop.on && was.side === stop.side && was.all === stop.all) continue
        for (const end of ['top', 'bottom'] as const) {
          const e = await edges(page, end)
          if (e.off > 3) found.push(`${i + 1}, ${end}: goes on with ${e.says}, but the picture ends with ${e.paint}`)
          if (!e.fits || !e.strip) found.push(`${i + 1}, ${end}: the strip is not where Safari looks`)
        }
      }
      expect(found).toEqual([])
    })
})

test('there is nothing he leaves out: every tool, every setting, every place', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await quickly(page)
  await real(page, 'hello/around')
  await begun(page)
  const list = await stops(page)
  const missed = new Set<string>()
  const told = new Set<string>()
  for (const [i, stop] of list.entries()) {
    if (i) await on(page, stop.says)
    const { all, lit } = await page.evaluate(
      ([at, side]) => {
        const root = side ? '.app .side' : '.app .screen:not(.ghost)'
        // What somebody can tap there, without the way back and the end of a list that is the same for every task.
        const all = [...document.querySelectorAll<HTMLElement>(`${root} :is(button, input, textarea, .tile, [role=radio], [role=switch])`)].filter((el) => el.offsetWidth && !el.closest('.sr, .task:nth-child(n + 2), .side-top'))
        const name = (el: HTMLElement) => `${el.closest('.side, .screen')!.className.split(' ').at(-1)}: ${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 40)}`
        const here = at ? [...document.querySelectorAll(`.app ${at}`)] : []
        return { all: all.map(name), lit: all.filter((el) => here.some((x) => x.contains(el) || el.contains(x))).map(name) }
      },
      [stop.at ?? null, stop.side === true] as const,
    )
    all.forEach((x) => missed.add(x))
    lit.forEach((x) => told.add(x))
  }
  // "Change energy" belongs to the question he begins with, and "Not now" and "Back" explain themselves.
  const left = [...missed].filter((x) => !told.has(x) && !/Change energy|Not now, that is okay|: Back$/.test(x))
  expect(left).toEqual([])
  expect(missed.size).toBeGreaterThan(35)
  const words = list.map((s) => s.at ?? '').join(' ')
  for (const { id } of TOOLS) expect(words, id).toContain(id)
  expect(new Set(list.map((s) => s.chapter)).size).toBe(CHAPTERS.length)
})

for (const [width, height] of [[390, 844], [1280, 760]] as const)
  test(`he leads from page to page and taps for you, on ${width} by ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await real(page, 'hello/around')
    await begun(page)
    await expect(title(page)).toHaveText('How’s your energy today?')
    await breath(page)
    await next(page).click()
    await expect(says(page)).toContainText('Low shows you 3 tasks')
    await breath(page)
    // A tap beside the buttons is as good as "Next".
    await page.mouse.click(width / 2, 30)
    await expect(says(page)).toContainText('Tap a task')
    await expect(title(page)).toHaveText('Three bones today')
    await breath(page)
    await next(page).click()
    const tick = page.locator('.task').first().locator('[role=checkbox]')
    await expect(tick).toHaveAttribute('aria-checked', 'true')
    await expect(tick).toHaveAttribute('aria-checked', 'false')
    expect(await look(page, '.task:first-child .tick svg')).toEqual([])
    // On to another chapter, and back.
    await inTour(page, 'Tools').click()
    await expect(says(page)).toContainText('Next, the Toolbox!')
    await expect(title(page)).toHaveText('Toolbox')
    await expect(inTour(page, 'Tools')).toHaveAttribute('aria-current', 'step')
    await breath(page)
    await inTour(page, 'Back').click()
    await expect(says(page)).toContainText('Everything you write lives in here')
    await expect(page.locator('.side')).toBeVisible()
    await breath(page)
    await next(page).click()
    await expect(says(page)).toContainText('Next, the Toolbox!')
    await expect(page.locator('.side')).toHaveCount(0)
    await expect(page.locator('.ghost')).toHaveCount(0)
  })

test('on a phone he walks to the next chapter, and sits down before he talks', async ({ page }) => {
  await real(page, 'hello/around')
  const dog = page.locator('.t-dog .biscuit')
  await begun(page)
  await breath(page)
  const poses = page.evaluate(async () => {
    const seen = new Set<string>()
    for (let i = 0; i < 160 && document.querySelector('.tour .tip[data-on]')?.textContent?.includes('Toolbox!') !== true; i++) {
      seen.add(document.querySelector<SVGElement>('.t-dog .biscuit')!.dataset.pose!)
      await new Promise((go) => setTimeout(go, 16))
    }
    return [...seen]
  })
  await inTour(page, 'Tools').click()
  expect(await poses).toContain('walk')
  await expect(says(page)).toContainText('Next, the Toolbox!')
  await expect(dog).toHaveAttribute('data-pose', 'sit')
  // Only one of him is there.
  await expect(page.locator('.world .w-actor:visible')).toHaveCount(0)
})

test('a double tap is one step, and who is in a hurry does not have to wait', async ({ page }) => {
  await real(page, 'hello/around')
  await begun(page)
  await breath(page)
  await twice(page, next(page))
  await expect(says(page)).toContainText('Low shows you 3 tasks')
  await page.waitForTimeout(700)
  await expect(says(page)).toContainText('Low shows you 3 tasks')
  // Tapped while he is still on his way: he is there at once.
  await next(page).click()
  await page.waitForTimeout(480)
  await next(page).click()
  await expect(says(page)).toContainText('Tap a task', { timeout: 400 })
  expect(await look(page, '.task:first-child')).toEqual([])
})

test('nothing of the day he shows is kept, and what is real is still there', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await quickly(page)
  await real(page, 'today', (s) => ({ ...s, bones: 5, wears: 'bandana', away: ['pick'], round: 50, tasks: [{ id: 'a', title: 'Call the dentist', note: '', steps: ['Find the number'], at: 0, done: null, by: null, rests: null, moment: null, fine: true }] }))
  await expect(title(page)).toHaveText('One bone today')
  const before = await saved(page)
  await page.evaluate(() => (location.hash = '#/hello/around'))
  await begun(page)
  const list = await stops(page)
  for (const [i, stop] of list.entries()) {
    if (i) await on(page, stop.says)
    if (stop.taps) await page.waitForTimeout(400)
    expect(await saved(page)).toEqual(before)
  }
  await expect(next(page)).toHaveText('Thank you')
  await breath(page)
  await next(page).click()
  await expect(title(page)).toHaveText('One bone today')
  await expect(title(page)).toBeFocused()
  await expect(page.locator('.task')).toHaveCount(1)
  await expect(page.locator('.task')).toContainText('Call the dentist')
  await expect(page.locator('.tour')).toHaveCount(0)
  // Only his hints are done with: he has just said all of that.
  expect(await saved(page)).toEqual({ ...before, tips: expect.arrayContaining(['today', 'tools', 'bones']) })
  await page.getByRole('link', { name: 'Bones' }).click()
  await expect(page.locator('.box-count')).toContainText('5')
})

test('what another tab saves meanwhile is not lost', async ({ page }) => {
  await real(page, 'hello/around')
  await begun(page)
  await page.evaluate(() => {
    const s = { ...JSON.parse(localStorage.getItem('nudgeling2')!), bones: 9 }
    localStorage.setItem('nudgeling2', JSON.stringify(s))
    dispatchEvent(new StorageEvent('storage', { key: 'nudgeling2', newValue: JSON.stringify(s) }))
  })
  await expect(title(page)).toHaveText('How’s your energy today?')
  await inTour(page, 'Skip').click()
  await expect(page.locator('.tour')).toHaveCount(0)
  expect((await saved(page)).bones).toBe(9)
})

test('every way out: Skip, Escape, the Back button, a new load', async ({ page }) => {
  await real(page, 'tools')
  const open = async () => {
    await page.evaluate(() => (location.hash = '#/hello/around'))
    await begun(page)
    await breath(page)
  }
  await open()
  await inTour(page, 'Skip').click()
  await expect(title(page)).toHaveText('A clear day')
  await expect(title(page)).toBeFocused()

  await page.evaluate(() => (location.hash = '#/tools'))
  await open()
  await page.keyboard.press('Escape')
  await expect(title(page)).toHaveText('A clear day')

  await page.evaluate(() => (location.hash = '#/tools'))
  await expect(title(page)).toHaveText('Toolbox')
  await open()
  await next(page).click()
  await expect(says(page)).toContainText('Low shows you 3 tasks')
  await page.goBack()
  await expect(title(page)).toHaveText('Toolbox')
  await expect(page.locator('.tour')).toHaveCount(0)
  await expect(page.locator('.app')).not.toHaveAttribute('inert')

  await open()
  await page.reload()
  await begun(page)
  await inTour(page, 'Skip').click()
  await expect(title(page)).toHaveText('A clear day')
  expect((await saved(page)).tasks).toEqual([])
})

test('somebody new begins their own first thing after it', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await quickly(page)
  await real(page, 'hello/around', (s) => ({ ...s, met: false, energy: null }))
  await begun(page)
  const list = await stops(page, false)
  for (const stop of list.slice(1)) await on(page, stop.says)
  await expect(next(page)).toHaveText('My turn')
  await expect(inTour(page, 'Skip')).toBeHidden()
  await page.keyboard.press('ArrowRight')
  await expect(title(page)).toHaveText('What are you putting off?')
  await page.getByLabel('The thing you’re putting off').fill('Read chapter 7')
  await button(page, 'Make it tiny').click()
  await expect(title(page)).toHaveText('Just 2 minutes')
  const s = await saved(page)
  expect(s.tasks.map((t) => t.title)).toEqual(['Read chapter 7'])
  expect(s.bones).toBe(0)
})

test('a phone that is turned: everything finds its place again', async ({ page }) => {
  await real(page, 'hello/around')
  await begun(page)
  await breath(page)
  await inTour(page, 'Bones').click()
  await expect(says(page)).toContainText('My favourite place!')
  await breath(page)
  await next(page).click()
  await expect(says(page)).toContainText('Twelve bones fill a kennel')
  for (const [width, height] of [[844, 390], [390, 844], [390, 700], [1280, 760]] as const) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(500)
    await expect(says(page)).toContainText('Twelve bones fill a kennel')
    expect(await look(page, '.box'), `${width} by ${height}`).toEqual([])
  }
})

test('with the keyboard alone, and nothing behind it can be reached', async ({ page, browserName }) => {
  await demo(page, 'hello/around')
  await begun(page)
  expect(await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))).toBe('Biscuit shows you around')
  await expect(page.locator('.tour [role=status]')).toContainText('Come along!')
  await page.keyboard.press('Enter')
  await expect(says(page)).toContainText('Low shows you 3 tasks')
  if (browserName !== 'webkit')
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab')
      expect(await page.evaluate(() => document.activeElement === document.body || !!document.activeElement?.closest('.tour'))).toBe(true)
    }
  await breath(page)
  await inTour(page, 'Safe').focus()
  await page.keyboard.press('Enter')
  await expect(says(page)).toContainText('And this is the Safe Corner')
  await breath(page)
  await page.keyboard.press('ArrowLeft')
  await expect(says(page)).toContainText('Here you see what you did')
  // The page does not scroll under him.
  const y = await page.evaluate(() => scrollY)
  await page.keyboard.press('End')
  await page.mouse.move(180, 200)
  await page.mouse.wheel(0, 400)
  await page.waitForTimeout(150)
  expect(await page.evaluate(() => scrollY)).toBe(y)
})
