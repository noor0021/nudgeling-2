import type { Page } from '@playwright/test'
import { button, demo, expect, PLAY, saved, silent, test, title } from './app.ts'
import { edges, hold, SCREENS, to } from './eyes.ts'

/** Biscuit, not his friend. */
const him = (page: Page) =>
  page.evaluate(() => {
    const el = document.querySelectorAll<HTMLElement>('.w-actor')[1]
    const b = el.querySelector('.b-body')!.getBoundingClientRect()
    const { pose, mood, bone } = el.querySelector<SVGElement>('.biscuit')!.dataset
    return { x: b.left + b.width / 2, pose, mood, bone: bone !== undefined }
  })

/** Where he is once he really sits there. On a busy computer that takes longer than any fixed time. */
const atRest = async (page: Page) => {
  let last = NaN
  await expect
    .poll(async () => {
      const { x, pose } = await him(page)
      const same = pose === 'sit' && Math.abs(x - last) < 0.5
      last = x
      return same
    }, { intervals: [400], timeout: 8000 })
    .toBe(true)
  return last
}

/** How far the tail of the bubble ends from his nose, in his own size, and whether all of it is in sight. */
const bubble = (page: Page) =>
  page.evaluate(() => {
    const tip = document.querySelector<HTMLElement>('.screen:not(.ghost) .tip')!
    // On a very small phone the page is longer than the window, and he sits at its end.
    tip.scrollIntoView({ block: 'center', behavior: 'instant' })
    const box = tip.getBoundingClientRect()
    const n = tip.querySelector('path')!.getAttribute('d')!.match(/-?[\d.]+/g)!.map(Number)
    const own = tip.querySelector('svg')!.getBoundingClientRect()
    const dog = document.querySelectorAll<HTMLElement>('.w-actor')[1]
    const nose = dog.querySelector('.b-nose')!.getBoundingClientRect()
    const k = dog.querySelector('.biscuit')!.getBoundingClientRect().width / 160
    const far = Math.hypot(own.left + n[4] - nose.left - nose.width / 2, own.top + n[5] - nose.top - nose.height / 2) / k
    const covered = [...document.querySelectorAll('.screen:not(.ghost) :is(h1, .sub, .card, .tile, .btn, .chips), .nav:not([data-off]), .world:not([data-scene="step"]) .w-piece:not([data-out])')].filter((el) => {
      if (tip.contains(el)) return false
      const b = el.getBoundingClientRect()
      return b.width > 1 && Math.min(b.right, box.right) - Math.max(b.left, box.left) > 1 && Math.min(b.bottom, box.bottom) - Math.max(b.top, box.top) > 1
    })
    return { near: far < 34, inside: box.left >= 0 && box.right <= document.documentElement.clientWidth && box.top >= 0, covers: covered.map((el) => `${el.className || el.tagName} ${el.textContent!.trim().slice(0, 30)}`) }
  })

for (const [width, height] of [[390, 844], [768, 1024], [1280, 800]] as const) {
  test(`he stands in the same place, however you come there, on ${width} by ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await demo(page)
    const rests = async () => {
      await expect.poll(async () => (await him(page)).pose, { timeout: 4000 }).toBe('sit')
      await expect.poll(() => page.evaluate(() => document.querySelectorAll('.w-actor')[1].getAnimations().length)).toBe(0)
      // Where he stands. His body still settles for a moment after a walk.
      return page.evaluate(() => new DOMMatrixReadOnly(getComputedStyle(document.querySelectorAll('.w-actor')[1]).transform).e)
    }
    for (const [hash, tab] of [['bones', 'Bones'], ['tools', 'Tools'], ['today', 'Today']]) {
      await page.getByRole('link', { name: tab }).click()
      await expect(page).toHaveURL(new RegExp(`#/${hash}$`))
      await page.waitForTimeout(500)
      const walked = await rests()
      await page.reload()
      await page.waitForTimeout(500)
      expect(Math.abs((await rests()) - walked), hash).toBeLessThan(1.5)
    }
  })
}

for (const [width, height] of [[390, 844], [320, 568], [844, 390], [768, 1024], [1440, 900]] as const) {
  test(`he explains it himself, with the bubble at his mouth, on ${width} by ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await demo(page, 'today', (s) => ({ ...s, tips: [] }))
    for (const where of ['today', 'bones', 'tools', 'hello']) {
      await page.evaluate((h) => (location.hash = `#/${h}`), where)
      await expect(page.locator('.screen:not(.ghost) .tip[data-on]'), where).toBeVisible()
      await expect.poll(() => bubble(page), { message: where }).toEqual({ near: true, inside: true, covers: [] })
    }
  })

  test(`also in every part of the introduction, on ${width} by ${height}`, async ({ page }) => {
    // The whole play is meant to be watched, and takes its time.
    test.setTimeout(45_000)
    await page.setViewportSize({ width, height })
    await page.goto('/?light=day#/hello')
    for (const tap of [null, ...PLAY]) {
      // What comes before his own turn is the tour, which has its own tests.
      if (tap === PLAY.at(-1)) await page.evaluate(() => (location.hash = '#/hello/yours'))
      else if (tap) await button(page, tap).click()
      await expect(page.locator('.screen:not(.ghost) .tip[data-on]'), tap ?? 'at first').toBeVisible({ timeout: 9000 })
      await expect.poll(() => bubble(page), { message: tap ?? 'at first' }).toEqual({ near: true, inside: true, covers: [] })
    }
  })
}

test('a hint is said once, and closing it leads back to the title', async ({ page }) => {
  await demo(page, 'today', (s) => ({ ...s, tips: [] }))
  const tip = page.locator('.screen:not(.ghost) .tip')
  await expect(tip).toHaveAttribute('data-on', 'true')
  await expect(tip).toContainText('Tap a task and we start with just two minutes.')
  await button(page, 'Got it').focus()
  await page.keyboard.press('Enter')
  await expect(tip).toHaveCount(0)
  await expect(title(page)).toBeFocused()
  expect((await saved(page, 'nudgeling2.demo')).tips).toEqual(['today'])
  await page.reload()
  await expect(title(page)).toBeVisible()
  await page.waitForTimeout(900)
  await expect(tip).toHaveCount(0)
})

test('the last circle of the day: the hint goes, and he comes to the middle for it', async ({ page }) => {
  await demo(page, 'today', (s) => ({ ...s, tips: [] }))
  await expect.poll(async () => (await him(page)).x).toBeGreaterThan(260)
  const open = page.getByRole('checkbox', { checked: false })
  for (let n = await open.count(); n > 0; n--) await open.first().click()
  await expect(title(page)).toHaveText('That’s today done')
  await expect(page.locator('.screen:not(.ghost) .tip')).toHaveCount(0)
  await expect.poll(async () => Math.abs((await him(page)).x - 195), { timeout: 8000 }).toBeLessThan(30)
  await expect.poll(async () => (await him(page)).pose).toBe('sit')
  // And back, when one of them was not done after all.
  await page.getByRole('checkbox', { checked: true }).first().click()
  await expect.poll(async () => (await him(page)).x, { timeout: 8000 }).toBeGreaterThan(260)
})

for (const after of [150, 700, 1350])
  test(`petting him ${after} ms into fetching never leaves him standing there`, async ({ page }) => {
    await demo(page, 'today')
    await page.locator('.task-main').first().click()
    await expect(button(page, 'Start and fetch a bone')).toBeVisible()
    const home = await atRest(page)
    await button(page, 'Start and fetch a bone').click()
    await page.waitForTimeout(after)
    await page.evaluate(() => document.querySelector<HTMLElement>('.w-pet')!.click())
    await expect.poll(async () => { const d = await him(page); return [d.pose, d.bone, Math.abs(d.x - home) < 6] }, { timeout: 8000 }).toEqual(['sit', true, true])
  })

test('@chrome his head stays on while he walks, runs, turns and sits down', async ({ page }) => {
  await demo(page, 'today')
  await page.waitForTimeout(800)
  await page.evaluate(() => {
    const w = window as unknown as { joints: { head: number; body: number; pose: string }[] }
    w.joints = []
    const dog = document.querySelectorAll<HTMLElement>('.w-actor')[1]
    const mid = (s: string) => {
      const b = dog.querySelector(s)!.getBoundingClientRect()
      return { x: b.left + b.width / 2, y: b.top + b.height / 2 }
    }
    const look = () => {
      const k = dog.querySelector('.biscuit')!.getBoundingClientRect().width / 160
      const neck = mid('.b-nape')
      const [head, body] = [mid('.b-tilt > .b-fur'), mid('.b-body')].map((p) => Math.hypot(p.x - neck.x, p.y - neck.y) / k)
      w.joints.push({ head, body, pose: dog.querySelector<SVGElement>('.biscuit')!.dataset.pose! })
      requestAnimationFrame(look)
    }
    look()
  })
  for (const where of ['bones', 'today', 'pick', 'music', 'today']) {
    await page.evaluate((h) => (location.hash = `#/${h}`), where)
    await page.waitForTimeout(1500)
  }
  const joints = await page.evaluate(() => (window as unknown as { joints: { head: number; body: number; pose: string }[] }).joints)
  const most = (part: 'head' | 'body') => Math.max(...joints.map((j) => j[part]))
  expect(joints.length).toBeGreaterThan(200)
  expect(joints.some((j) => j.pose === 'walk')).toBe(true)
  // The neck is 32 long, his head 30 high and his chest 36 to each side. So both of its ends stay well inside.
  expect(most('head')).toBeLessThan(36)
  expect(most('body')).toBeLessThan(46)
})

test('nothing in the picture lies over a button', async ({ page }) => {
  for (const [width, height] of [[390, 844], [1440, 900]] as const) {
    await page.setViewportSize({ width, height })
    await demo(page, 'today', (s) => ({ ...s, tips: [] }))
    for (const where of ['today', 'bones', 'tools', 'music', 'pick']) {
      await page.evaluate((h) => (location.hash = `#/${h}`), where)
      await page.waitForTimeout(700)
      // What he says comes once he sits. Until then there is no button to tap.
      await expect(page.locator('.screen:not(.ghost) .tip:not([data-on])')).toHaveCount(0)
      const under = await page.evaluate(() =>
        [...document.querySelectorAll('.screen:not(.ghost) :is(button, a), .nav a, .nav button')].flatMap((el) => {
          const b = el.getBoundingClientRect()
          const [x, y] = [b.left + b.width / 2, b.top + b.height / 2]
          if (b.width < 2 || y < 0 || y > innerHeight) return []
          const top = document.elementFromPoint(x, y)
          return top?.closest('.world') ? [`${el.textContent!.trim().slice(0, 30)} under ${top.outerHTML.slice(0, 60)}`] : []
        }),
      )
      expect(under, `${where} on ${width}`).toEqual([])
    }
  }
})

test('@chrome the butterfly comes to his nose, and never crosses words', async ({ page }) => {
  test.setTimeout(45_000)
  const context = page.context()
  const seen = await Promise.all(
    ['sorted', 'today', 'bones', 'habits'].map(async (where, i) => {
      const p = i ? await context.newPage() : page
      await demo(p, where === 'sorted' ? 'empty' : where, (s) => ({ ...s, ai: 'off' }))
      if (where === 'sorted') {
        await p.getByLabel('What’s in there?').fill('history essay, call mum, the room is a mess, am I even good at this')
        await button(p, 'Sort it for me').click()
        await expect(title(p)).toHaveText('Look, it’s smaller now')
      }
      return p.evaluate(async (name) => {
        const fly = document.querySelector<HTMLElement>('.w-fly')!
        let high = 1e6
        let sat = false
        const until = performance.now() + 26_000
        while (performance.now() < until) {
          await new Promise(requestAnimationFrame)
          if (fly.dataset.sits !== undefined) sat = true
          if (fly.dataset.on === undefined) {
            if (high < 1e6) break
            continue
          }
          const stage = document.querySelector('.screen:not(.ghost) [data-stage]')!.getBoundingClientRect().top
          for (const w of fly.querySelectorAll('.w-wing')) high = Math.min(high, w.getBoundingClientRect().top - stage)
        }
        return { name, came: high < 1e6, clear: high > -4, sat }
      }, where)
    }),
  )
  expect(seen).toEqual(['sorted', 'today', 'bones', 'habits'].map((name) => ({ name, came: true, clear: true, sat: true })))
  // Where someone starts, writes or listens, nothing flies around.
  for (const where of ['safe', 'music', 'focus']) {
    await page.evaluate((h) => (location.hash = `#/${h}`), where)
    await expect(page.locator('.w-fly'), where).toHaveCSS('opacity', '0')
  }
})

test('@chrome a butterfly in the air makes room when words come', async ({ page }) => {
  await demo(page, 'empty', (s) => ({ ...s, ai: 'off' }))
  await page.getByLabel('What’s in there?').fill('history essay, call mum, the room is a mess, am I even good at this')
  // Wait until it is over the page, then put a list where the grass was.
  await page.waitForFunction(() => {
    const fly = document.querySelector<HTMLElement>('.w-fly[data-on]')
    return fly !== null && new DOMMatrixReadOnly(getComputedStyle(fly).transform).e > 60 && new DOMMatrixReadOnly(getComputedStyle(fly).transform).e < 330
  }, null, { timeout: 15_000 })
  await button(page, 'Sort it for me').click()
  await expect(title(page)).toHaveText('Look, it’s smaller now')
  const over = await page.evaluate(async () => {
    const fly = document.querySelector<HTMLElement>('.w-fly')!
    await new Promise((go) => setTimeout(go, 650))
    let worst = 0
    const until = performance.now() + 3000
    while (performance.now() < until) {
      await new Promise(requestAnimationFrame)
      const stage = document.querySelector('.screen:not(.ghost) [data-stage]')!.getBoundingClientRect().top
      const high = Math.min(...[...fly.querySelectorAll('.w-wing')].map((w) => w.getBoundingClientRect().top)) - stage
      if (Number(getComputedStyle(fly).opacity) > 0.02 && high < -4) worst = Math.min(worst, high)
    }
    return worst
  })
  expect(over).toBe(0)
})

test('@chrome leaving the first page, the butterfly does not end up in the words', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  // It lives on the meadow. Always from the left, where the words of the next page will be.
  await page.addInitScript(() => {
    Math.random = () => 0.3
    localStorage.setItem('nudgeling2', '{"winter":false,"aiTried":false}')
  })
  await page.goto('/?light=day')
  await page.waitForFunction(() => {
    const fly = document.querySelector<HTMLElement>('.w-fly[data-on]')
    const x = fly ? new DOMMatrixReadOnly(getComputedStyle(fly).transform).e : 0
    return x > 120 && x < 380
  }, null, { timeout: 15_000 })
  await button(page, 'Start').click()
  const over = await page.evaluate(async () => {
    const fly = document.querySelector<HTMLElement>('.w-fly')!
    await new Promise((go) => setTimeout(go, 700))
    const hit = new Set<string>()
    const until = performance.now() + 2500
    while (performance.now() < until) {
      await new Promise(requestAnimationFrame)
      if (Number(getComputedStyle(fly).opacity) < 0.02) continue
      const wings = [...fly.querySelectorAll('.w-wing')].map((w) => w.getBoundingClientRect())
      for (const el of document.querySelectorAll('.screen:not(.ghost) :is(h1, .btn, .dots, .head-action, .sub)')) {
        const b = el.getBoundingClientRect()
        if (wings.some((w) => w.right > b.left && w.left < b.right && w.bottom > b.top && w.top < b.bottom)) hit.add(el.textContent || el.className)
      }
    }
    return [...hit]
  })
  expect(over).toEqual([])
})

for (const [width, height] of [[320, 568], [390, 844], [844, 390], [667, 375], [960, 600], [1440, 900]] as const) {
  test(`“Woof!” can be read at ${width} by ${height}: under the name, and all of it in sight`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await silent(page)
    await page.goto('/?light=day')
    await button(page, 'Call Biscuit').click()
    await page.locator('.w-says', { hasText: 'Woof!' }).waitFor()
    // Grown to its full size.
    await page.waitForTimeout(400)
    const seen = await page.evaluate(() => {
      const w = document.querySelector('.w-says')!.getBoundingClientRect()
      const over = [...document.querySelectorAll('.name span')].filter((el) => {
        const b = el.getBoundingClientRect()
        return w.right > b.left + 1 && w.left < b.right - 1 && w.bottom > b.top + 1 && w.top < b.bottom - 1
      })
      return { covers: over.map((el) => el.textContent), inside: w.left >= 0 && w.right <= innerWidth && w.top >= 0 }
    })
    expect(seen).toEqual({ covers: [], inside: true })
  })
}

test('with less motion the hint is simply there, and nothing flies', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await demo(page, 'today', (s) => ({ ...s, tips: [] }))
  await expect(page.locator('.tip[data-on]')).toBeVisible({ timeout: 700 })
  await page.waitForTimeout(3600)
  await expect(page.locator('.w-drift, .w-fly[data-on]')).toHaveCount(0)
})

/* ---------- a phone shows the page behind its clock and behind the bar of its browser ---------- */

test.describe('the colours at both edges of the window go on around the page', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } })
  for (const light of ['day', 'evening', 'night'])
    for (const [width, height] of [[402, 714], [1280, 760]] as const)
      test(`${light}, ${width} by ${height}`, async ({ page }) => {
        test.setTimeout(45_000)
        await page.setViewportSize({ width, height })
        await demo(page, 'today', (s) => s, `?demo&light=${light}`)
        // Colours change slowly. Here nobody waits for them.
        await hold(page)
        await page.waitForTimeout(150)
        const wrong: string[] = []
        for (const name of SCREENS) {
          // On wide windows the settings float over the page, which goes on behind them.
          if (name === 'settings' && width > 599) continue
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
