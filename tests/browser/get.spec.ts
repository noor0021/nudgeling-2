import type { Page } from '@playwright/test'
import { breath, button, expect, real, test, title } from './app.ts'
import { calm, faint } from './eyes.ts'
import { qr } from '../../frontend/src/app/qr.ts'

/** "Get Nudgeling": where the code on a poster leads (docs/qr.png). It is another page on a computer, on an iPhone and on Android. */
const ADDRESS = 'https://nudgeling-2.vercel.app/#/get'

const fresh = (page: Page) => real(page, 'get', (s) => ({ ...s, met: false }))
/** How an iPhone or an iPad gives itself away: this word, and more than one finger. */
const iphone = (page: Page, standalone = false) =>
  page.addInitScript((standalone) => {
    Object.defineProperty(navigator, 'standalone', { value: standalone })
    Object.defineProperty(navigator, 'maxTouchPoints', { value: 5 })
  }, standalone)
const menu = (page: Page) => page.getByRole('button', { name: 'Settings', exact: true })
/** Chrome says that it could install the page now. Counts how often it was asked to, and answers for the person. */
const offer = (page: Page, outcome = 'accepted') =>
  page.evaluate((outcome) => {
    const e = new Event('beforeinstallprompt', { cancelable: true })
    Object.assign(e, { prompt: async () => ((document.documentElement.dataset.asked = String(Number(document.documentElement.dataset.asked ?? 0) + 1)), { outcome }) })
    dispatchEvent(e)
  }, outcome)
const asked = (page: Page) => page.evaluate(() => Number(document.documentElement.dataset.asked ?? 0))

test.describe('on a computer', () => {
  test.use({ viewport: { width: 1280, height: 760 }, hasTouch: false })

  // In Safari's engine too: Safari on a Mac knows `navigator.standalone` as well, and is still no iPhone.
  test('it shows the code for the phone', async ({ page }) => {
    await fresh(page)
    await expect(title(page)).toHaveText('Get Nudgeling')
    const drawn = await page.getByRole('img', { name: 'Code to scan with a phone camera' }).locator('path').last().getAttribute('d')
    const should = qr(ADDRESS).flatMap((row, y) => row.flatMap((on, x) => (on ? [`M${x + 4} ${y + 4}h1v1h-1z`] : []))).join('')
    expect(drawn).toBe(should)
    await expect(page.getByText('Or type nudgeling-2.vercel.app')).toBeVisible()
    await expect(page.locator('.taps')).toHaveCount(0)
    // Nothing to install before Chrome says so. Then it may live on the computer too.
    await expect(button(page, 'Install it on this computer')).toHaveCount(0)
    await offer(page)
    await breath(page)
    await button(page, 'Install it on this computer').click()
    expect(await asked(page)).toBe(1)
    await expect(title(page)).toHaveText('Get Nudgeling')
    await breath(page)
    await button(page, 'Just open it here').click()
    await expect(title(page)).toHaveText('Nudgeling')
  })

  test('from the settings there is a way to it, and a way back', async ({ page }) => {
    await real(page, 'bones')
    await menu(page).click()
    await page.locator('.side').getByRole('button', { name: /^On your phone too/ }).click()
    await expect(title(page)).toHaveText('Get Nudgeling')
    await expect(button(page, 'Just open it here')).toHaveCount(0)
    await breath(page)
    await button(page, 'Back').click()
    await expect(title(page)).toHaveText('Biscuit’s collection')
  })
})

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 744 }, isMobile: true, hasTouch: true })

  test('an iPhone is told the two taps', async ({ page }) => {
    await iphone(page)
    await fresh(page)
    await expect(title(page)).toHaveText('Get Nudgeling')
    await expect(page.locator('.taps li b')).toHaveText(['Tap Share', 'Tap “Add to Home Screen”'])
    await expect(button(page, 'Install Nudgeling')).toHaveCount(0)
    await expect(page.locator('.code')).toHaveCount(0)
    await breath(page)
    await button(page, 'Just open it here').click()
    await expect(title(page)).toHaveText('Nudgeling')
  })

  test('Android installs it with one button', async ({ page }) => {
    await fresh(page)
    await offer(page)
    await breath(page)
    await button(page, 'Install Nudgeling').click()
    expect(await asked(page)).toBe(1)
    await expect(title(page)).toHaveText('Biscuit is moving in')
    await expect(button(page, 'Install Nudgeling')).toHaveCount(0)
    await expect(page.locator('.taps')).toHaveCount(0)
  })

  test('whoever says no there can still change their mind', async ({ page }) => {
    await fresh(page)
    await offer(page, 'dismissed')
    await breath(page)
    await button(page, 'Install Nudgeling').click()
    await expect(title(page)).toHaveText('Get Nudgeling')
    await expect(page.locator('.taps')).toHaveCount(0)
    await breath(page)
    await button(page, 'Install Nudgeling').click()
    await expect(page.locator('.taps li b')).toHaveText(['Open the menu', 'Tap “Add to Home screen”'])
  })

  test('before Chrome can ask, the button shows the way through its menu', async ({ page }) => {
    await fresh(page)
    await expect(page.locator('.taps')).toHaveCount(0)
    await breath(page)
    await button(page, 'Install Nudgeling').click()
    await expect(page.locator('.taps li b')).toHaveText(['Open the menu', 'Tap “Add to Home screen”'])
    // Half a minute later it can. The words stay where they are, and the button does it now.
    await offer(page)
    await breath(page)
    await expect(page.locator('.taps')).toBeVisible()
    await button(page, 'Install Nudgeling').click()
    expect(await asked(page)).toBe(1)
    await expect(title(page)).toHaveText('Biscuit is moving in')
  })

  test('in the app itself there is nothing to get', async ({ page }) => {
    await iphone(page, true)
    await real(page, 'get')
    await expect(title(page)).toHaveText('Nudgeling')
    await page.goto('/#/bones')
    await menu(page).click()
    await expect(page.getByRole('heading', { name: 'Your things' })).toBeVisible()
    await expect(page.locator('.side').getByText('Keep it like an app')).toHaveCount(0)
  })

  test('the settings lead an iPhone there', async ({ page }) => {
    await iphone(page)
    await real(page, 'bones')
    await menu(page).click()
    await page.locator('.side').getByRole('button', { name: /^Keep it like an app/ }).click()
    await expect(title(page)).toHaveText('Get Nudgeling')
    await expect(page.locator('.taps li')).toHaveCount(2)
    await breath(page)
    await button(page, 'Back').click()
    await expect(title(page)).toHaveText('Biscuit’s collection')
  })
})

test.describe('nothing is cut off, covered or hard to read', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' }, isMobile: true, hasTouch: true })
  for (const [width, height] of [[320, 568], [360, 560], [375, 553], [390, 664], [402, 812], [667, 331], [800, 360], [844, 390], [820, 1106], [1180, 746]] as const)
    for (const kind of ['iPhone', 'Android'] as const)
      test(`${kind}, ${width} by ${height}`, async ({ page }) => {
        await page.setViewportSize({ width, height })
        if (kind === 'iPhone') await iphone(page)
        await fresh(page)
        for (const [sky, large] of [['night', true], ['day', true], ['night', false], ['day', false]] as const) {
          await page.evaluate((how) => localStorage.setItem('nudgeling2', JSON.stringify({ ...JSON.parse(localStorage.getItem('nudgeling2')!), ...how })), { sky, large })
          await page.reload()
          await expect(title(page)).toHaveText('Get Nudgeling')
          await breath(page)
          if (kind === 'Android') await button(page, 'Install Nudgeling').click()
          await expect(page.locator('.taps')).toBeVisible()
          expect(await calm(page), `${sky}, ${large ? 'large' : 'usual'} letters`).toEqual([])
          expect(await faint(page), `${sky}, ${large ? 'large' : 'usual'} letters`).toEqual([])
        }
        // With the usual letters both ways are in sight on a phone that is held upright.
        if (width >= 360 && width < 560) {
          const low = await button(page, 'Just open it here').evaluate((el) => el.getBoundingClientRect().bottom - innerHeight)
          expect(low, 'the last button is in sight').toBeLessThanOrEqual(0)
        }
      })
})
