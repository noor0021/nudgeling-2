import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { breath, button, demo, expect, real, test, title } from './app.ts'

const SCREENS = ['door', 'energy', 'today', 'start', 'stuck', 'empty', 'task/new', 'bones', 'back', 'safe', 'tools', 'music', 'focus', 'dump', 'habits', 'buddy', 'pick', 'welcome', 'settings', 'hello']
const SIZES = [
  [320, 568], [360, 640], [360, 800], [375, 667], [390, 844], [430, 932], // phones
  [667, 375], [844, 390], [932, 430], // phones held sideways
  [600, 960], [768, 1024], [820, 1180], // tablets
  [1024, 768], [1280, 720], [1440, 900], [1920, 1080], [2560, 1300], // laptops and large screens
] as const

async function to(page: Page, name: string) {
  await page.evaluate((n) => {
    const s = JSON.parse(localStorage.getItem('nudgeling2.demo')!)
    location.hash = n === 'start' ? `#/start/${s.tasks[0].id}` : n === 'stuck' ? `#/stuck/${s.tasks[0].id}` : `#/${n}`
  }, name)
  await page.waitForTimeout(90)
}

/** Runs in the page: whatever is cut off, pushed out or lying on top of something else. */
function wrong(): string[] {
  const out: string[] = []
  const root = document.querySelector('.screen:not(.ghost)')!
  const W = document.documentElement.clientWidth
  if (document.documentElement.scrollWidth > W) out.push(`scrolls sideways: ${document.documentElement.scrollWidth} in ${W}`)
  const seen = (el: Element) => {
    const s = getComputedStyle(el)
    const b = el.getBoundingClientRect()
    return s.visibility !== 'hidden' && s.display !== 'none' && b.width > 1 && b.height > 1 && !el.closest('.sr, [aria-hidden="true"]')
  }
  const say = (el: Element) => `<${el.className || el.tagName}> ${(el.textContent || (el as HTMLInputElement).placeholder || '').trim().slice(0, 30)}`
  const controls = [...root.querySelectorAll('button, a, input, textarea')].filter(seen)
  // The words themselves, not the boxes around them.
  const words = [...root.querySelectorAll('h1, h2, p, b, span, label, li')].filter((el) => seen(el) && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()))
  const box = (el: Element) => {
    if (controls.includes(el)) return el.getBoundingClientRect()
    const r = document.createRange()
    r.selectNodeContents(el)
    return r.getBoundingClientRect()
  }
  for (const el of [...controls, ...words]) {
    const b = box(el)
    if (b.left < -0.5 || b.right > W + 0.5) out.push(`out at the side: ${say(el)}`)
    if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflowX !== 'visible') out.push(`cut: ${say(el)}`)
  }
  const all = [...new Set([...controls, ...words])]
  for (let i = 0; i < all.length; i++)
    for (let j = i + 1; j < all.length; j++) {
      if (all[i].contains(all[j]) || all[j].contains(all[i])) continue
      const a = box(all[i])
      const b = box(all[j])
      const x = Math.min(a.right, b.right) - Math.max(a.left, b.left)
      const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
      if (x > 3 && y > 5) out.push(`${say(all[i])} lies on ${say(all[j])}`)
    }
  // Biscuit never sits on words or buttons: his body, without the soft edges of ears and tail.
  const dog = document.querySelector('.w-actor:not(.away) .b-all')?.getBoundingClientRect()
  const actor = document.querySelectorAll('.w-actor')[1] as HTMLElement
  if (dog && actor.style.opacity !== '0') {
    const d = { left: dog.left + dog.width * 0.24, right: dog.right - dog.width * 0.24, top: dog.top + dog.height * 0.14, bottom: dog.bottom - 2 }
    for (const el of all) {
      const b = box(el)
      if (Math.min(d.right, b.right) - Math.max(d.left, b.left) > 2 && Math.min(d.bottom, b.bottom) - Math.max(d.top, b.top) > 3) out.push(`Biscuit sits on ${say(el)}`)
    }
  }
  // At the very end, the last button is clear of the navigation and of the edge.
  scrollTo(0, 1e6)
  const nav = document.querySelector('.nav:not([data-off])')?.getBoundingClientRect()
  const floor = nav && nav.top > innerHeight / 2 ? nav.top : innerHeight
  for (const el of controls) if (el.getBoundingClientRect().bottom > floor + 1) out.push(`hidden below: ${say(el)}`)
  scrollTo(0, 0)
  if (nav && nav.top < innerHeight / 2) for (const el of all) if (box(el).top < nav.bottom && box(el).right > nav.left) out.push(`under the navigation: ${say(el)}`)
  return [...new Set(out)]
}

/** What is still wrong once everything has come to rest. */
async function calm(page: Page): Promise<string[]> {
  let found: string[] = []
  for (let i = 0; i < 8; i++) {
    found = await page.evaluate(wrong)
    if (found.length === 0) break
    await page.waitForTimeout(120)
  }
  return found
}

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

for (const [width, height] of [[390, 844], [1280, 760]] as const) {
  test(`@chrome Biscuit walks to his place and sits down, on ${width} by ${height}`, async ({ page }) => {
    test.setTimeout(40_000)
    await page.setViewportSize({ width, height })
    await demo(page)
    for (const name of ['start', 'stuck', 'empty', 'music', 'buddy', 'habits', 'pick', 'welcome', 'bones', 'safe', 'today']) {
      await to(page, name)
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
  await demo(page)
  for (const [width, height] of [[360, 640], [375, 553], [390, 664]]) {
    await page.setViewportSize({ width, height })
    for (const name of SCREENS.filter((n) => !['stuck', 'settings', 'back', 'tools', 'habits', 'bones', 'safe', 'energy'].includes(n))) {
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
  await demo(page, 'today', (s) => ({ ...s, tips: [], tasks: s.tasks.map((x) => ({ ...x, title: long, note: long, steps: [long, long], moment: 'When I get home', by: s.seen })), thoughts: s.thoughts.map((x) => ({ ...x, text: long.repeat(2) })), habits: s.habits.map((h) => ({ ...h, name: long.slice(0, 40) })) }))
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
  await button(page, 'Stop here').click()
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
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    const r = await page.evaluate(() => ({ page: document.documentElement.scrollHeight, window: innerHeight, buttons: document.querySelectorAll('.screen button').length, words: document.querySelector('.screen')!.textContent }))
    expect(r.page, `${width}x${height}`).toBeLessThanOrEqual(r.window)
    expect(r.buttons).toBe(1)
    expect(r.words).toMatch(/^Nudgeling(Call Biscuit|Start)$/)
  }
})
