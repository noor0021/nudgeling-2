import type { Page } from '@playwright/test'
import { breath, button, demo, expect, real, test, title } from './app.ts'
import { calm, SCREENS, to } from './eyes.ts'

/**
 * Phones with the bars of their browser around the page, and two with the app on the home screen. The
 * design is a whole phone: 844 high, with the clock in it. What a window is shorter comes off the empty
 * strips above and below (--short in ui.css), not off Biscuit.
 */
const WINDOWS = [[375, 553], [360, 640], [390, 664], [402, 682], [412, 785], [390, 797], [402, 812]] as const

/** Where the first words begin, how much is free under the last button, and how tall Biscuit is. */
const measure = (page: Page) =>
  page.evaluate(() => {
    const root = document.querySelector('.screen:not(.ghost)')!
    const last = [...root.querySelectorAll(':scope > button, :scope > .levels')].at(-1)!
    return {
      first: root.querySelector('.back, h1')!.getBoundingClientRect().top,
      free: innerHeight - last.getBoundingClientRect().bottom,
      dog: document.querySelector('.w-actor:not(.away) .b-all')!.getBoundingClientRect().height,
    }
  })
const top = (page: Page, what: string) => page.locator(`.screen:not(.ghost) ${what}`).evaluate((el) => el.getBoundingClientRect().top)

test.describe('a phone is used from edge to edge', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } })
  for (const [width, height] of WINDOWS)
    test(`${width} by ${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await page.route('**/api/account*', (r) => r.fulfill({ json: { ready: true, who: null } }))
      await real(page, 'enter', (s) => ({ ...s, met: false }))
      await expect(title(page)).toHaveText('Sign up')
      expect(await calm(page)).toEqual([])
      const enter = await measure(page)
      expect(enter.first, 'the word "Back" is right under the edge').toBeLessThanOrEqual(26)
      expect(enter.free, 'the last button is in sight').toBeGreaterThanOrEqual(0)
      expect(enter.free, 'and at the lower edge').toBeLessThanOrEqual(24)
      if (height > 660) expect(enter.dog, 'Biscuit is not squeezed').toBeGreaterThan(110)
    })

  // In the design he takes 18 of 100 of the height at most. Only where the page is about him it may be a little more.
  for (const [width, height] of WINDOWS)
    test(`Biscuit is never too large, ${width} by ${height}`, async ({ page }) => {
      test.setTimeout(45_000)
      await page.setViewportSize({ width, height })
      await demo(page)
      const large: string[] = []
      for (const name of SCREENS) {
        await to(page, name)
        await page.waitForTimeout(120)
        const tall = await page.evaluate(() => Math.max(0, ...[...document.querySelectorAll<HTMLElement>('.w-actor:not(.away)')].filter((el) => el.style.opacity !== '0').map((el) => el.querySelector('.b-all')?.getBoundingClientRect().height ?? 0)))
        if (tall / height > (name === 'door' || name === 'hello' ? 0.245 : 0.185)) large.push(`${name}: ${Math.round(tall)} of ${height}`)
      }
      expect(large).toEqual([])
    })

  for (const [width, height] of WINDOWS)
    test(`the start stands still, ${width} by ${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await demo(page)
      await page.locator('.task-main').first().click()
      await expect(title(page)).toHaveText('Just 2 minutes')
      await breath(page)
      const card = await top(page, '.step')
      const { first, free } = await measure(page)
      expect(first).toBeLessThanOrEqual(26)
      expect(free).toBeGreaterThanOrEqual(0)
      expect(free).toBeLessThanOrEqual(32)
      await button(page, 'Start and fetch a bone').click()
      await expect(title(page)).toHaveText('You’re doing it')
      await breath(page)
      expect(Math.abs((await top(page, '.step')) - card), 'only the words change').toBeLessThan(1)
      expect(await calm(page)).toEqual([])
      await button(page, 'Did it').click()
      await expect(title(page)).toHaveText('You started')
      await breath(page)
      expect(Math.abs((await top(page, '.step')) - card), 'only the words change').toBeLessThan(1)
      expect(await calm(page), 'the title keeps clear of the arrow').toEqual([])
    })

  for (const [width, height] of WINDOWS.filter(([w, h]) => w >= 390 && h >= 660))
    test(`a full day and the whole toolbox above the navigation, ${width} by ${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await demo(page, 'today', (s) => ({ ...s, energy: { ...s.energy!, level: 'okay' } }))
      await expect(page.locator('.task')).toHaveCount(5)
      const nav = () => page.locator('.nav').evaluate((el) => el.getBoundingClientRect().top)
      const end = (what: string) => page.locator(what).last().evaluate((el) => el.getBoundingClientRect().bottom)
      expect(await end('.today-go')).toBeLessThanOrEqual(await nav())
      await page.locator('.nav').getByRole('link', { name: 'Tools' }).click()
      await expect(title(page)).toHaveText('Toolbox')
      await breath(page)
      expect(await end('.screen:not(.ghost) .tile')).toBeLessThanOrEqual(await nav())
    })
})
