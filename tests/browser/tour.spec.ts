import type { Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { stepOf } from '../../frontend/src/app/rules.ts'
import { sample } from '../../frontend/src/app/state.ts'
import { smaller } from '../../frontend/src/app/steps.ts'
import { stopsFor } from '../../frontend/src/app/stops.ts'
import { breath, button, demo, expect, inTour, real, saved, test, title, today, twice } from './app.ts'
import { edges, faint, hold } from './eyes.ts'

const says = (page: Page) => page.locator('.tour .tip[data-on]')
const next = (page: Page) => inTour(page, /^(Next, \d+ of \d+|My turn|Thank you)$/)
const stops = (met = true) => stopsFor({ sky: 'outside', met })

/** A second tap counts after half a second (frontend/src/ui/tap.ts). Here the clock goes on without anybody waiting for it. */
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
  } else {
    const d = box(document.querySelectorAll('.world .w-actor')[1].querySelector('.b-all')!)
    if (d.bottom > bar.top + 2 && d.right > bar.left && d.left < bar.right) out.push(`the buttons hide his feet by ${Math.round(d.bottom - bar.top)} px`)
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
  test.use({ contextOptions: { reducedMotion: 'reduce' } })
  const all = async (page: Page, change: Parameters<typeof real>[2] = (s) => s) => {
    await quickly(page)
    await real(page, 'hello/around', change)
    const found: string[] = []
    for (const [i, stop] of stops().entries()) {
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
  test('in the winter world, where he wears a cap', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 })
    await all(page, (s) => ({ ...s, winter: true }))
  })
})

test.describe('@chrome his words are easy to read', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } })
  const axe = readFileSync('node_modules/axe-core/axe.min.js', 'utf8')
  for (const light of ['day', 'evening', 'night'] as const)
    for (const [width, height] of [[390, 844], [1280, 760]] as const)
      test(`${light}, ${width} by ${height}`, async ({ page }) => {
        test.setTimeout(30_000)
        await page.setViewportSize({ width, height })
        await quickly(page)
        await real(page, 'hello/around', (s) => ({ ...s, sky: light }))
        await page.addScriptTag({ content: axe })
        const found: string[] = []
        const list = stops()
        for (const [i, stop] of list.entries()) {
          if (i) await page.keyboard.press('ArrowRight')
          await expect(says(page)).toHaveText(stop.says)
          // The other skies are shown while he explains them. After that it gets light or dark again, softly.
          if (stop.at === '.skies') continue
          if (list[i - 1]?.at === '.skies') await page.waitForTimeout(400)
          for (const w of await faint(page)) found.push(`${i + 1}: ${w}`)
          if (i % 3 !== 0) continue
          const r = await page.evaluate(() => (window as any).axe.run(document.querySelector('.tour'), { resultTypes: ['violations'], rules: { region: { enabled: false } } }))
          for (const v of r.violations) for (const n of v.nodes) found.push(`${i + 1}: ${v.id} ${n.target} ${n.any[0]?.message ?? ''}`)
        }
        expect(found).toEqual([])
      })
})

test.describe('behind the clock and the bar of a phone the colours go on, light or dark', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } })
  for (const [light, winter] of [['day', false], ['evening', false], ['night', false], ['day', true], ['night', true]] as const)
    test(winter ? `${light}, in the snow` : light, async ({ page }) => {
      await page.setViewportSize({ width: 402, height: 714 })
      await quickly(page)
      await real(page, 'hello/around', (s) => ({ ...s, sky: light, winter }))
      await begun(page)
      await hold(page)
      const found: string[] = []
      const list = stops()
      for (const [i, stop] of list.entries()) {
        if (i) await on(page, stop.says)
        const was = list[i - 1]
        if (was && was.on === stop.on && was.side === stop.side && was.all === stop.all) continue
        // What he taps may move something, and then one light goes while the next one comes.
        if (stop.taps) await page.waitForTimeout(400)
        for (const end of ['top', 'bottom'] as const) {
          const e = await edges(page, end)
          if (e.off > 3) found.push(`${i + 1}, ${end}: goes on with ${e.says}, but the picture ends with ${e.paint}`)
          if (!e.fits || !e.strip) found.push(`${i + 1}, ${end}: the strip is not where Safari looks`)
        }
      }
      expect(found).toEqual([])
    })
})

for (const [width, height] of [[390, 844], [1280, 760]] as const)
  test(`he leads from page to page and taps for you, on ${width} by ${height}`, async ({ page }) => {
    // He walks and talks at his own speed here, through half of the tour.
    test.setTimeout(35_000)
    await page.setViewportSize({ width, height })
    await real(page, 'hello/around')
    await begun(page)
    await expect(title(page)).toHaveText('How’s your energy today?')
    await breath(page)
    await next(page).click()
    await expect(says(page)).toContainText('Tap a task')
    await expect(title(page)).toHaveText('Three bones today')
    await breath(page)
    // A tap beside the buttons is as good as "Next".
    await page.mouse.click(width / 2, 30)
    await expect(says(page)).toContainText('How big does it look?')
    await expect(title(page)).toHaveText('Just 2 minutes')
    // He pulls the pile up twice, and each time the step gets smaller.
    const first = stepOf(sample(today()).tasks[0])
    const books = page.locator('.screen:not(.ghost) .books-words')
    const step = page.locator('.screen:not(.ghost) .step h2')
    await expect(books).toHaveText('6 books')
    await expect(step).toHaveText(smaller(first, 0))
    // His paw never lets go of the grip, all the way up. How far beside it the tip of it is, at most:
    const off = await page.evaluate(async () => {
      const at = (q: string) => new DOMMatrixReadOnly(getComputedStyle(document.querySelector(q)!).transform)
      let [most, moved, was, still] = [0, 0, NaN, 0]
      const n = () => document.querySelector('.screen:not(.ghost) .books-words')!.textContent
      for (let i = 0; i < 400 && still < 12; i++) {
        await new Promise(requestAnimationFrame)
        const g = document.querySelector('.screen:not(.ghost) .books-grip')!.getBoundingClientRect()
        if (n() !== '9 books') continue
        const [x, y] = [at('.t-paw').e, at('.t-paw > div').f]
        most = Math.max(most, g.left - x, x - g.right, g.top - y, y - g.bottom)
        moved += Math.abs(g.top - (was || g.top))
        still = g.top === was ? still + 1 : 0
        was = g.top
      }
      return { most: Math.round(most), moved: moved > 30 }
    })
    expect(off.moved).toBe(true)
    expect(off.most).toBeLessThan(10)
    await expect(books).toHaveText('9 books')
    await expect(step).toHaveText(smaller(first, 2))
    await next(page).click()
    await expect(says(page)).toContainText('Empty your head here')
    await expect(title(page)).toHaveText('Three bones today')
    // On to another chapter. The sky changes while he talks about it.
    await inTour(page, 'Settings').click()
    await expect(says(page)).toContainText('This little bone opens the settings')
    await expect(page.locator('.side')).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('data-light', 'evening')
    // One stop for each part of them, down to the last one.
    for (const words of ['Snow or meadow?', 'Tap away the tools', 'how long is a focus round?', 'An AI may help me', 'See this tour again']) {
      await breath(page)
      await next(page).click()
      await expect(says(page)).toContainText(words)
    }
    await breath(page)
    // The settings close before he taps "Tools": what he taps can be seen.
    const seen = page.evaluate(async () => {
      for (let i = 0; i < 400; i++) {
        const [tip, tab] = [document.querySelector('.t-tip')!, document.querySelector('.nav a[href="#/tools"]')!].map((el) => el.getBoundingClientRect())
        const there = tip.left + 40 > tab.left && tip.left + 40 < tab.right && tip.top + 12 > tab.top && tip.top + 12 < tab.bottom
        if (there) return { nav: getComputedStyle(document.querySelector('.nav')!).visibility, side: !!document.querySelector('.side[open]') }
        await new Promise((go) => setTimeout(go, 10))
      }
      return null
    })
    await next(page).click()
    expect(await seen).toEqual({ nav: 'visible', side: false })
    await expect(says(page)).toContainText('The Toolbox')
    await expect(title(page)).toHaveText('Toolbox')
    await expect(inTour(page, 'Tools')).toHaveAttribute('aria-current', 'step')
    await expect(page.locator('.side')).toHaveCount(0)
    await expect(page.locator('.ghost')).toHaveCount(0)
    // On a phone the navigation was there only for his tap.
    await expect(page.locator('.nav')).toBeVisible({ visible: width > 900 })
    // And back.
    await inTour(page, 'Back').click()
    await expect(says(page)).toContainText('See this tour again')
    await expect(page.locator('.side')).toBeVisible()
  })

test('on a phone he walks to the next chapter, and sits down before he talks', async ({ page }) => {
  await real(page, 'hello/around')
  const dog = page.locator('.t-dog .biscuit')
  await begun(page)
  await breath(page)
  const poses = page.evaluate(async () => {
    const seen = new Set<string>()
    for (let i = 0; i < 160 && document.querySelector('.tour .tip[data-on]')?.textContent?.includes('The Toolbox') !== true; i++) {
      seen.add(document.querySelector<SVGElement>('.t-dog .biscuit')!.dataset.pose!)
      await new Promise((go) => setTimeout(go, 16))
    }
    return [...seen]
  })
  await inTour(page, 'Tools').click()
  expect(await poses).toContain('walk')
  await expect(says(page)).toContainText('The Toolbox')
  await expect(dog).toHaveAttribute('data-pose', 'sit')
  // Only one of him is there.
  await expect(page.locator('.world .w-actor:visible')).toHaveCount(0)
})

test('a double tap is one step, and who is in a hurry does not have to wait', async ({ page }) => {
  await real(page, 'hello/around')
  await begun(page)
  await breath(page)
  await twice(page, next(page))
  await expect(says(page)).toContainText('Tap a task')
  await page.waitForTimeout(700)
  await expect(says(page)).toContainText('Tap a task')
  // Tapped while he is still on his way: he is there at once. Without that tap it would take another 800 ms.
  await next(page).click()
  await page.waitForTimeout(480)
  await next(page).click()
  await expect(says(page)).toContainText('How big does it look?', { timeout: 700 })
  expect(await look(page, stops()[2].at)).toEqual([])
})

test('nothing of the day he shows is kept, and what is real is still there', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await quickly(page)
  await real(page, 'today', (s) => ({ ...s, bones: 5, wears: 'bandana', away: ['pick'], round: 50, tasks: [{ id: 'a', title: 'Call the dentist', note: '', steps: ['Find the number'], at: 0, done: null, by: null, rests: null, moment: null, fine: true, looks: null, spot: '' }] }))
  await expect(title(page)).toHaveText('One bone today')
  const before = await saved(page)
  await page.evaluate(() => (location.hash = '#/hello/around'))
  await begun(page)
  for (const [i, stop] of stops().entries()) {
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
  await expect(says(page)).toContainText('Tap a task')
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
  for (const stop of stops(false).slice(1)) await on(page, stop.says)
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
  await inTour(page, 'Tools').click()
  await expect(says(page)).toContainText('The Toolbox')
  for (const [width, height] of [[844, 390], [390, 844], [390, 700], [1280, 760]] as const) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(500)
    await expect(says(page)).toContainText('The Toolbox')
    expect(await look(page, '.tile:nth-child(-n + 4)'), `${width} by ${height}`).toEqual([])
  }
})

test('with the keyboard alone, and nothing behind it can be reached', async ({ page, browserName }) => {
  await demo(page, 'hello/around')
  await begun(page)
  expect(await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))).toBe('Biscuit shows you around')
  await expect(page.locator('.tour [role=status]')).toContainText('Come along!')
  await page.keyboard.press('Enter')
  await expect(says(page)).toContainText('Tap a task')
  if (browserName !== 'webkit')
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab')
      expect(await page.evaluate(() => document.activeElement === document.body || !!document.activeElement?.closest('.tour'))).toBe(true)
    }
  await breath(page)
  await inTour(page, 'Safe').focus()
  await page.keyboard.press('Enter')
  await expect(says(page)).toContainText('The Safe Corner is for heavy moments')
  await breath(page)
  await page.keyboard.press('ArrowLeft')
  await expect(says(page)).toContainText('Starting earns bones')
  // The page does not scroll under him.
  const y = await page.evaluate(() => scrollY)
  await page.keyboard.press('End')
  await page.mouse.move(180, 200)
  await page.mouse.wheel(0, 400)
  await page.waitForTimeout(150)
  expect(await page.evaluate(() => scrollY)).toBe(y)
})
