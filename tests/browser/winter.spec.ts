import type { Page } from '@playwright/test'
import { WINTER } from '../../frontend/src/app/state.ts'
import { demo, expect, saved, test, title } from './app.ts'
import { at, calm, edges, faint, hold, MOMENTS, SCREENS, to } from './eyes.ts'

/** The winter world: snow, a tree with gifts, and warm things for Biscuit. Off until somebody wants it (WINTER in state.ts). */
const DEMO = 'nudgeling2.demo'
const side = (page: Page) => page.getByRole('dialog', { name: 'Settings' })
const snow = (page: Page) => side(page).getByRole('switch', { name: /Winter world/ })
const look = (page: Page) =>
  page.evaluate(() => {
    const him = document.querySelector('.w-actor:not(.w-pal, .away)')!
    return {
      winter: document.documentElement.hasAttribute('data-winter'),
      snow: document.querySelectorAll('.w-snow').length,
      tree: document.querySelectorAll('.w-tree .w-gift').length,
      petals: document.querySelectorAll('.w-drift').length,
      // The muffler is drawn twice: for when he sits, and for when he walks.
      warm: him.querySelectorAll('.g-santa').length + him.querySelectorAll('.g-muffler').length,
    }
  })
const OFF = { winter: false, snow: 0, tree: 0, petals: 1, warm: 0 }
const ON = { winter: true, snow: 2, tree: 3, petals: 0, warm: 3 }

test('somebody new comes into the world of everybody, and what they choose stays', async ({ page }) => {
  await page.goto('/?demo#/tools')
  await expect(title(page)).toHaveText('Toolbox')
  expect(await look(page)).toMatchObject({ winter: WINTER })
  await page.goto('/#/tools')
  await page.reload()
  await expect(title(page)).toHaveText('Toolbox')
  expect(await look(page)).toMatchObject({ winter: WINTER })
  // A day that was saved before there was a winter, and one from when it said "false" for everybody.
  for (const before of [{}, { winter: false }]) {
    await page.evaluate((before) => {
      const { winter: _, aiTried: __, ...old } = JSON.parse(localStorage.getItem('nudgeling2')!)
      localStorage.setItem('nudgeling2', JSON.stringify({ ...old, ...before }))
    }, before)
    await page.reload()
    await expect(title(page)).toHaveText('Toolbox')
    expect(await look(page)).toMatchObject({ winter: WINTER })
  }
  await page.locator('.menu').click()
  await snow(page).click()
  await page.reload()
  await expect(title(page)).toHaveText('Toolbox')
  expect(await look(page)).toMatchObject({ winter: !WINTER })
})

test('it comes with one switch, and stays until it is switched off', async ({ page }) => {
  await demo(page, 'today', (s) => ({ ...s, wears: 'beanie', bones: 20 }))
  expect(await look(page)).toEqual(OFF)
  expect((await saved(page, DEMO)).winter).toBe(false)

  await page.locator('.menu').click()
  await expect(snow(page)).toHaveAttribute('aria-checked', 'false')
  await snow(page).click()
  await expect(snow(page)).toHaveAttribute('aria-checked', 'true')
  expect(await look(page)).toEqual(ON)
  // The small one on top of the settings is dressed for it as well.
  await expect(page.locator('.side-dog .g-santa')).toHaveCount(1)
  await page.keyboard.press('Escape')
  await page.reload()
  await expect(title(page)).toHaveText('Three bones today')
  expect(await look(page)).toEqual(ON)

  // His own things wait for him.
  const now = await saved(page, DEMO)
  expect([now.winter, now.wears]).toEqual([true, 'beanie'])
  await page.locator('.menu').click()
  await snow(page).click()
  await expect.poll(() => look(page)).toEqual(OFF)
  await expect(page.locator('.w-actor:not(.w-pal) [data-wears="beanie"]')).toHaveCount(1)
})

/**
 * Every picture on the way to another world, as somebody would see it: is each thing in it from the
 * same world? `kind`: what the things say about it.
 */
const film = (page: Page, tap: string) =>
  page.evaluate(async (tap) => {
    const css = (q: string, what: string, before?: string) => getComputedStyle(document.querySelector(q)!, before).getPropertyValue(what)
    const now = () => ({
      sky: css('.w-sky', 'background-color'),
      veil: css('.w-sky', 'opacity', '::before'),
      stars: css('.w-night', 'opacity'),
      far: css('.w-far .w-land path', 'fill'),
      near: css('.w-near .w-land path', 'fill'),
      sun: css('.w-sun i', 'background-color'),
      side: css('.side', 'background-color'),
      air: css('.side-air', 'fill'),
      words: css('.side', 'color'),
      cap: String(document.querySelectorAll('.w-actor:not(.w-pal) .g-santa').length),
      firs: String(document.querySelectorAll('.w-hill .w-is-fir').length > 0),
      tree: document.querySelector('.w-tree') ? css('.w-tree', 'opacity') + css('.w-fir-in', 'opacity') : 'none',
      snow: document.querySelector('.w-snow') ? css('.w-snow', 'opacity') : 'none',
      at: String(Math.round(document.querySelector('.w-sun')!.getBoundingClientRect().x)),
    })
    const seen = [now()]
    document.querySelector<HTMLElement>(tap)!.click()
    const until = performance.now() + 1500
    while (performance.now() < until) {
      await new Promise(requestAnimationFrame)
      const next = now()
      if (JSON.stringify(next) !== JSON.stringify(seen.at(-1))) seen.push(next)
    }
    return seen
  }, tap)

test('another world or another sky comes in one piece: nothing of the old one is left in the new picture', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 760 })
  await demo(page, 'today', (s) => ({ ...s, winter: false }))
  await page.locator('.menu').click()
  await expect(snow(page)).toBeVisible()
  await page.waitForTimeout(700)
  for (const tap of ['#side-world li:nth-child(2) button', '.sky:nth-child(4)', '#side-world li:nth-child(2) button', '.sky:nth-child(3)', '.sky:nth-child(1)']) {
    const seen = await film(page, tap)
    // The old picture, the new one, and none between them.
    expect(seen.length, `${tap} ${JSON.stringify(seen, null, 1)}`).toBe(2)
  }
})

test('the settings stand still, whatever sky is chosen', async ({ page }) => {
  await demo(page, 'settings', (s) => ({ ...s, winter: true }))
  for (const [width, height, large] of [[390, 844, false], [390, 844, true], [1280, 760, false], [1280, 760, true]] as const) {
    await page.setViewportSize({ width, height })
    const letters = side(page).getByRole('switch', { name: /Larger letters/ })
    if ((await letters.getAttribute('aria-checked')) !== String(large)) await letters.click()
    await page.waitForTimeout(600)
    const at: number[] = []
    for (const sky of ['Auto', 'Day', 'Evening', 'Night']) {
      await side(page).getByRole('radio', { name: sky }).click()
      await expect(side(page).getByRole('radio', { name: sky })).toBeChecked()
      at.push(await snow(page).evaluate((el) => Math.round(el.getBoundingClientRect().top + el.closest('.side-list')!.scrollTop)))
    }
    expect(new Set(at).size, `${width}${large ? ', large letters' : ''}: the next line is at ${at}`).toBe(1)
  }
})

test('while the old picture fades, everything can be tapped', async ({ page }) => {
  await demo(page, 'today', (s) => ({ ...s, winter: false }))
  await page.locator('.menu').click()
  await expect(snow(page)).toBeVisible()
  // From here on it is tapped by place, so the drawer has to be at rest.
  await page.waitForTimeout(700)
  const boxes = await Promise.all([snow(page), side(page).getByRole('switch', { name: /Larger letters/ }), side(page).getByRole('radio', { name: 'Night' })].map((x) => x.boundingBox()))
  for (const b of boxes) await page.mouse.click(b!.x + b!.width / 2, b!.y + b!.height / 2)
  await expect.poll(async () => (({ winter, large, sky }) => ({ winter, large, sky }))(await saved(page, DEMO))).toEqual({ winter: true, large: true, sky: 'night' })
  await expect(page.locator('html')).toHaveAttribute('data-light', 'night')
})

test('with less movement the world changes at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await demo(page, 'today', (s) => ({ ...s, winter: false }))
  await page.evaluate(() => {
    const { startViewTransition } = document
    document.startViewTransition = ((...a: []) => ((document.documentElement.dataset.faded = ''), startViewTransition.apply(document, a))) as typeof startViewTransition
  })
  await page.locator('.menu').click()
  await snow(page).click()
  expect(await look(page)).toEqual(ON)
  await expect(page.locator('html')).not.toHaveAttribute('data-faded')
})

test('what he wears on his nose or his back stays on, and the wardrobe says where the rest is', async ({ page }) => {
  await demo(page, 'bones', (s) => ({ ...s, winter: true, wears: 'shades', bones: 60 }))
  const him = page.locator('.w-actor:not(.w-pal)')
  await expect(him.locator('.g-santa')).toHaveCount(1)
  await expect(him.locator('[data-wears="shades"]')).toHaveCount(1)
  await page.locator('.screen:not(.ghost)').getByRole('button', { name: 'Dress up' }).click()
  await expect(page.getByText('Out in the snow he wears his warm cap and his muffler.')).toBeVisible()
  // In the mirror are his own things.
  await expect(page.locator('dialog .g-santa')).toHaveCount(0)
})

test('with less movement nothing falls, and it is still winter', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await demo(page, 'today', (s) => ({ ...s, winter: true, tips: ['today'] }), '?demo&light=night')
  expect(await look(page)).toEqual(ON)
  await page.waitForTimeout(500)
  const moving = await page.evaluate(() => document.getAnimations().filter((a) => (a.effect as KeyframeEffect).target?.closest('.w-snow i, .w-tree, .w-fires')).map((a) => (a as CSSAnimation).animationName))
  expect(moving).toEqual([])
  await expect(page.locator('.w-fires')).toHaveCount(0)
})

test('fireworks belong to the night, and to places where nobody has to concentrate', async ({ page }) => {
  await demo(page, 'energy', (s) => ({ ...s, winter: true }), '?demo&light=night')
  await expect(page.locator('.w-burst')).toHaveCount(3)
  for (const where of ['start', 'focus', 'safe', 'music']) {
    await to(page, where)
    await expect(page.locator('.w-burst'), where).toHaveCount(0)
  }
  await demo(page, 'energy', (s) => ({ ...s, winter: true }), '?demo&light=day')
  await page.reload()
  await expect(title(page)).toBeVisible()
  await expect(page.locator('.w-burst')).toHaveCount(0)
})

test('@chrome a flake sinks down to his nose', async ({ page }) => {
  test.setTimeout(45_000)
  await demo(page, 'today', (s) => ({ ...s, winter: true, tips: ['today'] }))
  const r = await page.evaluate(async () => {
    const fly = document.querySelector<HTMLElement>('.w-fly')!
    let high = 1e6
    const until = performance.now() + 30_000
    while (performance.now() < until && fly.dataset.sits === undefined) {
      await new Promise(requestAnimationFrame)
      if (fly.dataset.on === undefined) continue
      high = Math.min(high, fly.getBoundingClientRect().top - document.querySelector('.screen:not(.ghost) [data-stage]')!.getBoundingClientRect().top)
    }
    const nose = document.querySelector('.w-actor:not(.w-pal, .away) .b-nose')?.getBoundingClientRect()
    const at = fly.getBoundingClientRect()
    return { sat: fly.dataset.sits !== undefined, clear: high > -4, off: nose ? Math.hypot(nose.x + nose.width / 2 - at.x, nose.y - at.y) : null }
  })
  expect(r.sat).toBe(true)
  expect(r.clear).toBe(true)
  if (r.off !== null) expect(r.off).toBeLessThan(14)
})

/* ---------- everything can be read and reached in the snow ---------- */

const white = (s: Parameters<NonNullable<Parameters<typeof demo>[2]>>[0]) => ({ ...s, winter: true, tips: [] })

test.describe('@chrome in the snow every screen fits', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } })
  for (const [width, height] of [[320, 568], [390, 664], [390, 844], [844, 390], [820, 1180], [1280, 720]] as const)
    test(`${width} by ${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await demo(page, 'today', (s) => ({ ...white(s), note: 'x', ai: 'new' }))
      const found: string[] = []
      for (const name of SCREENS) {
        await to(page, name)
        for (const w of await calm(page)) found.push(`${name}: ${w}`)
      }
      expect(found).toEqual([])
    })
})

test.describe('@chrome in the snow every word stands out', () => {
  test.use({ hasTouch: false, contextOptions: { reducedMotion: 'reduce' } })
  for (const light of ['day', 'evening', 'night'])
    for (const [width, height] of [[390, 844], [1280, 760]] as const)
      test(`${light}, ${width} by ${height}`, async ({ page }) => {
        test.setTimeout(60_000)
        await page.setViewportSize({ width, height })
        await demo(page, 'today', white, `?demo&light=${light}`)
        const base = await saved(page, DEMO)
        const found: string[] = []
        for (const name of SCREENS) {
          await to(page, name)
          for (const w of await faint(page)) found.push(`${name}: ${w}`)
        }
        for (const m of MOMENTS.filter((m) => /running|over|everything done|clear day|resting|written|breathing|sorted|friend at|further down|some tools put away/.test(m.name))) {
          await at(page, m, base)
          for (const w of await faint(page)) found.push(`${m.name}: ${w}`)
        }
        expect(found).toEqual([])
      })
})

test.describe('in the snow the edges of the window go on around the page', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } })
  for (const light of ['day', 'evening', 'night'])
    test(light, async ({ page }) => {
      test.setTimeout(45_000)
      await page.setViewportSize({ width: 402, height: 714 })
      await demo(page, 'today', (s) => ({ ...s, winter: true }), `?demo&light=${light}`)
      await hold(page)
      await page.waitForTimeout(150)
      const wrong: string[] = []
      for (const name of SCREENS) {
        await to(page, name)
        if (name === 'settings') await page.waitForTimeout(500)
        for (const end of ['top', 'bottom'] as const) {
          const e = await edges(page, end)
          if (e.off > 3) wrong.push(`${name}, ${end}: goes on with ${e.says}, but the picture ends with ${e.paint}`)
          if (!e.fits || (end === 'bottom' && !e.strip)) wrong.push(`${name}, ${end}: the strip is not where Safari looks`)
        }
      }
      expect(wrong).toEqual([])
    })
})
