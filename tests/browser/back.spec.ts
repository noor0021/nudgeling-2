import type { Page } from '@playwright/test'
import { breath, button, demo, expect, inTour, real, saved, test, title, twice } from './app.ts'

/* The way back: an arrow on every page that has a last page. */

const DEMO = 'nudgeling2.demo'
const arrow = (page: Page) => page.locator('.arrow').getByRole('button', { name: 'Back' })
const tab = (page: Page, name: string) => page.getByRole('navigation').getByRole('link', { name, exact: true })
const tile = (page: Page, name: string) => page.locator('.tile', { hasText: name })
const at = async (page: Page, name: string) => expect(title(page)).toHaveText(name)

test('it leads through the pages in the order they were visited, and is not there on the first one', async ({ page }) => {
  await demo(page)
  await at(page, 'Three bones today')
  await expect(arrow(page)).toHaveCount(0)
  await tab(page, 'Tools').click()
  await tile(page, 'Music').click()
  await at(page, 'Feeling down?')
  await tab(page, 'Bones').click()
  await button(page, 'Looking back').click()
  await at(page, 'Looking back')
  await page.reload()
  for (const name of ['Biscuit’s collection', 'Feeling down?', 'Toolbox', 'Three bones today']) {
    await arrow(page).click()
    await at(page, name)
    await expect(title(page)).toBeFocused()
    await breath(page)
  }
  await expect(arrow(page)).toHaveCount(0)
})

test('a tool that was opened by its address belongs to the Toolbox', async ({ page }) => {
  await demo(page, 'habits')
  await arrow(page).click()
  await at(page, 'Toolbox')
  await expect(arrow(page)).toHaveCount(0)
  // Another address, typed by hand: the page before is behind it, like after any other step.
  await page.evaluate(() => (location.hash = '#/safe'))
  await at(page, 'Safe Corner')
  await breath(page)
  await arrow(page).click()
  await at(page, 'Toolbox')
})

test('what is over is left out: a task that is done, and the same page twice', async ({ page }) => {
  await demo(page, 'safe')
  await tab(page, 'Today').click()
  await page.locator('.task-main').first().click()
  await button(page, 'Start and fetch a bone').click()
  await at(page, 'You’re doing it')
  // Back leaves the two minutes running, and a tap on the task leads to them again.
  await breath(page)
  await arrow(page).click()
  await at(page, 'Three bones today')
  expect((await saved(page, DEMO)).timer).toMatchObject({ kind: 'start' })
  await breath(page)
  await page.locator('.task-main').first().click()
  await at(page, 'You’re doing it')
  await breath(page)
  await button(page, 'Did it').click()
  await at(page, 'You started')
  await breath(page)
  await button(page, 'It’s finished').click()
  await at(page, 'Three bones today')
  await breath(page)
  // Behind us are now: the Safe Corner, Today, the task. The task is done, and Today is here.
  await arrow(page).click()
  await at(page, 'Safe Corner')
})

test('a task that was only paused is still there', async ({ page }) => {
  await demo(page)
  await page.locator('.task-main').first().click()
  await button(page, 'Start and fetch a bone').click()
  await breath(page)
  await button(page, 'Stop here, that’s fine').click()
  await at(page, 'Three bones today')
  await breath(page)
  await arrow(page).click()
  await at(page, 'Just 2 minutes')
  // This page has the word as well. There is only one of them.
  await expect(page.getByRole('button', { name: 'Back' })).toHaveCount(1)
  await breath(page)
  await button(page, 'Back').click()
  await at(page, 'Three bones today')
})

test('choosing the energy again, or adding a task, never makes a step that leads nowhere', async ({ page }) => {
  await demo(page, 'bones')
  await tab(page, 'Today').click()
  await page.evaluate(() => (location.hash = '#/energy'))
  await button(page, /^Okay/).click()
  await breath(page)
  await button(page, 'Add a task').click()
  await page.getByLabel('What is it?').fill('Water the plant')
  await button(page, 'Add it').click()
  await expect(page.locator('.task', { hasText: 'Water the plant' })).toBeVisible()
  await breath(page)
  await arrow(page).click()
  await at(page, 'Biscuit’s collection')
})

test('the back button of the phone does the same', async ({ page }) => {
  await demo(page, 'bones')
  await tab(page, 'Today').click()
  await page.evaluate(() => (location.hash = '#/energy'))
  await button(page, /^Okay/).click()
  await expect(page.locator('.task')).toHaveCount(5)
  await page.goBack()
  await at(page, 'Biscuit’s collection')
  await page.goForward()
  await expect(page.locator('.task')).toHaveCount(5)
  await expect(arrow(page)).toBeVisible()
})

test('a double tap goes back once', async ({ page }) => {
  await demo(page, 'safe')
  await tab(page, 'Tools').click()
  await tile(page, 'Habits').click()
  await at(page, 'Tiny habits')
  await breath(page)
  await twice(page, arrow(page))
  await at(page, 'Toolbox')
  await breath(page)
  await at(page, 'Toolbox')
})

test('out of the settings, and past a tool that was put away', async ({ page }) => {
  await demo(page, 'safe')
  await tab(page, 'Tools').click()
  await tile(page, 'Habits').click()
  await page.evaluate(() => (location.hash = '#/settings'))
  await page.locator('.side').getByRole('switch', { name: 'Habits' }).click()
  await page.keyboard.press('Escape')
  await at(page, 'Toolbox')
  await breath(page)
  // The page with the habits is the Toolbox now, and so is the one behind it.
  await arrow(page).click()
  await at(page, 'Safe Corner')

  await page.evaluate(() => (location.hash = '#/settings'))
  await page.locator('.side').getByRole('button', { name: /How it works/ }).click()
  await expect(page.locator('.tour .tip[data-on]')).toBeVisible()
  await inTour(page, 'Skip').click()
  await at(page, 'Three bones today')
  await breath(page)
  await arrow(page).click()
  await at(page, 'Safe Corner')
})

test('on the first page and in the introduction there is none, afterwards it leads to the first page', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await real(page, '', (s) => ({ ...s, met: false, energy: null }))
  await expect(page.locator('.name')).toBeVisible()
  await expect(page.locator('.arrow')).toBeHidden()
  await button(page, 'Start').click()
  await at(page, 'This is Biscuit')
  await expect(page.locator('.arrow')).toBeHidden()
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('nudgeling2')!)
    const words = JSON.stringify({ ...s, met: true })
    localStorage.setItem('nudgeling2', words)
    dispatchEvent(new StorageEvent('storage', { key: 'nudgeling2', newValue: words }))
  })
  await page.goBack()
  await breath(page)
  await button(page, 'Carry on').click()
  await at(page, 'How’s your energy today?')
  await breath(page)
  await arrow(page).click()
  await expect(page.locator('.name')).toBeVisible()
})

test('with the keyboard, and beside the button of the settings', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'There the Tab key passes over buttons, unless somebody changes it in their system.')
  await demo(page, 'bones')
  await tab(page, 'Tools').click()
  await at(page, 'Toolbox')
  await arrow(page).focus()
  await page.keyboard.press('Tab')
  await expect(page.locator('.menu')).toBeFocused()
  // It slides aside for the arrow, so look once it has arrived.
  await expect
    .poll(async () => {
      const [a, b] = await Promise.all(['.arrow button', '.menu'].map((x) => page.locator(x).boundingBox()))
      return b!.x - (a!.x + a!.width)
    })
    .toBeGreaterThanOrEqual(0)
  await page.keyboard.press('Shift+Tab')
  await page.keyboard.press('Enter')
  await at(page, 'Biscuit’s collection')
})
