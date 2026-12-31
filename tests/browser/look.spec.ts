import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { breath, button, demo, expect, real, saved, stopHere, test, title } from './app.ts'
import { at, calm, faint, MOMENTS, SCREENS, to } from './eyes.ts'

const SIZES = [
  [320, 568], [360, 640], [360, 800], [375, 667], [390, 844], [430, 932], // phones
  [667, 375], [844, 390], [932, 430], // phones held sideways
  [600, 960], [768, 1024], [820, 1180], // tablets
  [1024, 768], [1280, 720], [1440, 900], [1920, 1080], [2560, 1300], // laptops and large screens
] as const
/** In three parts, so that no test takes long and they can run side by side. */
const PARTS = [0, 1, 2].map((n) => MOMENTS.filter((_, i) => i % 3 === n))

test.describe('@chrome every screen on every window', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } })
  for (const [width, height] of SIZES)
    test(`${width} by ${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await demo(page, 'today', (s) => ({ ...s, note: 'x', ai: 'new', tips: [] }))
      const found: string[] = []
      for (const name of SCREENS) {
        await to(page, name)
        for (const w of await calm(page)) found.push(`${name}: ${w}`)
      }
      expect(found).toEqual([])
    })
})

test.describe('@chrome every moment in between', () => {
  // Without touch the settings have one line more.
  test.use({ hasTouch: false, contextOptions: { reducedMotion: 'reduce' } })
  for (const [width, height] of [[320, 568], [360, 640], [375, 667], [390, 664], [390, 844], [412, 785], [844, 390], [820, 1180], [1280, 720], [1920, 1080]] as const)
    for (const [i, part] of PARTS.entries())
      test(`${width} by ${height}, part ${i + 1}`, async ({ page }) => {
        test.setTimeout(30_000)
        await page.setViewportSize({ width, height })
        await demo(page)
        const base = await saved(page, 'nudgeling2.demo')
        const found: string[] = []
        for (const m of part) {
          await at(page, m, base)
          for (const w of await calm(page)) found.push(`${m.name}: ${w}`)
        }
        expect(found).toEqual([])
      })
})

test.describe('@chrome every word stands out from what is behind it', () => {
  // Without touch the settings have one line more.
  test.use({ hasTouch: false, contextOptions: { reducedMotion: 'reduce' } })
  for (const light of ['day', 'evening', 'night'])
    for (const [width, height] of [[390, 844], [1280, 760]] as const) {
      const open = async (page: Page) => {
        test.setTimeout(45_000)
        await page.setViewportSize({ width, height })
        await demo(page, 'today', (s) => ({ ...s, tips: [] }), `?demo&light=${light}`)
        return saved(page, 'nudgeling2.demo')
      }
      test(`${light}, ${width} by ${height}, every screen`, async ({ page }) => {
        await open(page)
        const found: string[] = []
        for (const name of SCREENS) {
          await to(page, name)
          for (const w of await faint(page)) found.push(`${name}: ${w}`)
        }
        expect(found).toEqual([])
      })
      for (const [i, part] of PARTS.entries())
        test(`${light}, ${width} by ${height}, in between, part ${i + 1}`, async ({ page }) => {
          const base = await open(page)
          const found: string[] = []
          for (const m of part) {
            await at(page, m, base)
            for (const w of await faint(page)) found.push(`${m.name}: ${w}`)
          }
          expect(found).toEqual([])
        })
    }
})

for (const [width, height] of [[390, 844], [1280, 760]] as const) {
  test(`@chrome Biscuit walks to his place and sits down, on ${width} by ${height}`, async ({ page }) => {
    test.setTimeout(40_000)
    await page.setViewportSize({ width, height })
    await demo(page)
    for (const name of ['start', 'stuck', 'empty', 'music', 'buddy', 'habits', 'pick', 'welcome', 'bones', 'safe', 'today']) {
      await to(page, name)
      // First he turns round and sets off.
      await page.waitForTimeout(250)
      await expect
        .poll(() => page.evaluate(() => document.querySelector<SVGElement>('.w-actor:not(.away) .biscuit')!.dataset.pose), { message: name, timeout: 2500 })
        .toMatch(/^(sit|desk)$/)
      // And he stays: nothing that comes late makes him walk on the spot.
      await page.waitForTimeout(350)
      expect(await page.evaluate(() => document.querySelector<SVGElement>('.w-actor:not(.away) .biscuit')!.dataset.pose), name).toMatch(/^(sit|desk)$/)
    }
  })
}

test('@chrome on a short phone the main button is in view at once', async ({ page }) => {
  // Forty-two pages, one after the other.
  test.slow()
  await demo(page)
  for (const [width, height] of [[360, 640], [375, 553], [390, 664]]) {
    await page.setViewportSize({ width, height })
    for (const name of SCREENS.filter((n) => !['stuck', 'settings', 'back', 'tools', 'habits', 'breathe', 'bones', 'safe', 'energy'].includes(n))) {
      await to(page, name)
      await expect
        .poll(
          () =>
            page.evaluate(() => {
              const nav = document.querySelector('.nav:not([data-off])')
              const end = nav ? nav.getBoundingClientRect().top : innerHeight
              return Math.round(document.querySelector('.screen:not(.ghost) .btn-main')!.getBoundingClientRect().bottom - end)
            }),
          { message: `${name} at ${width} by ${height}: how far the main button hangs below the edge` },
        )
        .toBeLessThanOrEqual(2)
    }
  }
})

test('@chrome long words and large letters still fit', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 360, height: 740 })
  const long = 'Rechtsschutzversicherungsgesellschaften und noch ein ziemlich langer Titel dazu'
  await demo(page, 'today', (s) => ({ ...s, tips: [], tasks: s.tasks.map((x) => ({ ...x, title: long, note: long, spot: long, looks: 9, steps: [long, long], moment: 'When I get home', by: s.seen })), thoughts: s.thoughts.map((x) => ({ ...x, text: long.repeat(2) })), habits: s.habits.map((h) => ({ ...h, name: long.slice(0, 40) })) }))
  await page.addStyleTag({ content: 'html { font-size: 20px }' })
  const found: string[] = []
  for (const name of SCREENS.filter((n) => n !== 'door')) {
    await to(page, name)
    for (const w of await calm(page)) found.push(`${name}: ${w}`)
  }
  expect(found).toEqual([])
})

test.describe('@chrome easy to read and to use for everyone', () => {
  const axe = readFileSync('node_modules/axe-core/axe.min.js', 'utf8')
  for (const light of ['day', 'evening', 'night'])
    test(light, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await demo(page, 'today', (s) => ({ ...s, note: 'x', ai: 'new', tips: [] }), `?demo&light=${light}`)
      await page.addScriptTag({ content: axe })
      const found: string[] = []
      for (const name of SCREENS) {
        await to(page, name)
        const r = await page.evaluate(() => (window as any).axe.run(document, { resultTypes: ['violations'], rules: { region: { enabled: false } } }))
        for (const v of r.violations) for (const n of v.nodes) found.push(`${name}: ${v.id} ${n.target} ${n.any[0]?.message ?? ''}`)
      }
      expect([...new Set(found)]).toEqual([])
    })
})

test('with the keyboard alone', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari skips links with Tab unless a setting is on')
  await real(page, 'today', (s) => ({ ...s, energy: null }))
  await expect(title(page)).toHaveText('How’s your energy today?')
  const press = async (key: string, times = 1) => {
    for (let i = 0; i < times; i++) await page.keyboard.press(key)
  }
  const at = () => page.evaluate(() => document.activeElement?.textContent?.trim() || document.activeElement?.getAttribute('aria-label'))
  const until = async (words: RegExp) => {
    for (let i = 0; i < 30; i++) {
      await press('Tab')
      if (words.test((await at()) ?? '')) return
    }
    throw new Error(`never reached ${words}`)
  }
  await until(/^Low/)
  await press('Enter')
  await expect(title(page)).toHaveText('A clear day')
  await until(/^Add a task/)
  await press('Enter')
  await until(/^$/)
  await page.getByLabel('What is it?').focus()
  await page.keyboard.type('Water the plant')
  await until(/^Add a note or a day/)
  await press('Enter')
  await expect(page.getByLabel('A little more, if you like')).toBeFocused()
  await until(/^No day/)
  await press('ArrowRight', 2)
  await expect(page.getByRole('radio', { name: 'Tomorrow' })).toBeFocused()
  await until(/^Add it/)
  await press('Enter')
  await until(/^Water the plantFor/)
  await press('Enter')
  await until(/^Start and fetch/)
  await press('Enter')
  await expect(title(page)).toHaveText('You’re doing it')
  // A window over the page keeps the keyboard inside, and gives it back.
  await page.goto('/#/focus')
  await page.goto('/#/habits')
  await until(/^Add$/)
  await press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await press('Tab', 12)
  expect(await page.evaluate(() => document.querySelector('dialog')!.contains(document.activeElement) || document.activeElement === document.body)).toBe(true)
  await press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('less motion: nothing travels, everything works', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(button(page, 'Start')).toBeVisible()
  await demo(page)
  await page.evaluate(() => {
    const w = window as unknown as { moved: string[] }
    w.moved = []
    const look = () => {
      for (const a of document.getAnimations()) {
        const frames = (a.effect as KeyframeEffect | null)?.getKeyframes() ?? []
        const long = Number(a.effect?.getTiming().duration ?? 0) > 200
        if (long && frames.some((f) => f.transform && f.transform !== 'none')) w.moved.push(String((a as CSSAnimation).animationName ?? a.id))
      }
      requestAnimationFrame(look)
    }
    look()
  })
  await page.locator('.task-main').first().click()
  await button(page, 'Start and fetch a bone').click()
  await expect(title(page)).toHaveText('You’re doing it')
  await page.waitForTimeout(500)
  await breath(page)
  await button(page, 'Did it').click()
  await stopHere(page, 'Stop here')
  await page.getByRole('link', { name: 'Tools' }).click()
  await expect(title(page)).toHaveText('Toolbox')
  expect(await page.evaluate(() => (window as unknown as { moved: string[] }).moved)).toEqual([])
})

test('@chrome the bark sounds exactly when "Woof!" shows', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { barks: number[]; words: number[] }
    w.barks = []
    w.words = []
    const start = AudioBufferSourceNode.prototype.start
    const start2 = OscillatorNode.prototype.start
    const note = (c: BaseAudioContext, when = 0) => w.barks.push(performance.now() + Math.max(0, when - c.currentTime) * 1000)
    AudioBufferSourceNode.prototype.start = function (...x: [number?, number?, number?]) {
      note(this.context, x[0])
      return start.apply(this, x)
    }
    OscillatorNode.prototype.start = function (...x: [number?]) {
      note(this.context, x[0])
      return start2.apply(this, x)
    }
    new MutationObserver(() => document.querySelector('.w-says') && !w.words.length && w.words.push(performance.now())).observe(document, { childList: true, subtree: true })
  })
  await page.goto('/')
  await expect(page.getByText('Woof!')).toBeVisible({ timeout: 9000 })
  await page.waitForTimeout(700)
  const { barks, words } = await page.evaluate(() => ({ barks: (window as any).barks as number[], words: (window as any).words as number[] }))
  expect(barks.length).toBeGreaterThan(1)
  expect(Math.abs(Math.min(...barks) - words[0])).toBeLessThan(80)
  // Going on makes no sound.
  const before = barks.length
  await button(page, 'Start').click()
  await expect(title(page)).toHaveText('This is Biscuit')
  expect(await page.evaluate(() => (window as any).barks.length)).toBe(before)
})

test('the first page is one screen: a name, a puppy and one button', async ({ page }) => {
  // It opens the page nineteen times.
  test.slow()
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    const r = await page.evaluate(() => ({ page: document.documentElement.scrollHeight, window: innerHeight, buttons: document.querySelectorAll('.screen button').length, words: document.querySelector('.screen')!.textContent }))
    expect(r.page, `${width}x${height}`).toBeLessThanOrEqual(r.window)
    expect(r.buttons).toBe(1)
    expect(r.words).toMatch(/^Nudgeling(Call Biscuit|Start)$/)
  }
})
