import { breath, button, demo, expect, real, saved, test, title } from './app.ts'

const DEMO = 'nudgeling2.demo'

/* Somebody's own number of minutes: for the timer, for the desk, for a friend, and in the settings. */

const typed = (page: import('@playwright/test').Page, n: number) => button(page, `${n}:00, type another number`)

test('focus: a little less, a little more, or typed', async ({ page }) => {
  await page.clock.install()
  await demo(page, 'focus')
  const clock = page.getByRole('timer')
  const [less, more] = [button(page, 'Less time'), button(page, 'More time')]
  await more.click()
  await more.click()
  await expect(clock).toHaveText('35:00')
  await expect(page.getByRole('status').filter({ hasText: '35 minutes' })).toHaveCount(1)
  await less.click()
  await expect(clock).toHaveText('30:00')

  await typed(page, 30).click()
  const field = page.getByLabel('Minutes, from 1 to 180')
  await expect(field).toBeFocused()
  await expect(field).toHaveValue('30')
  // What is there gives way to the first key. Only numbers count, and no more than three hours.
  await page.keyboard.type('4x2')
  await expect(field).toHaveValue('42')
  await page.keyboard.press('Enter')
  await expect(clock).toHaveText('42:00')
  await expect(typed(page, 42)).toBeFocused()
  await less.click()
  await expect(clock).toHaveText('40:00')

  // Escape takes it back.
  await typed(page, 40).click()
  await page.keyboard.type('999')
  await expect(field).toHaveValue('180')
  await page.keyboard.press('Escape')
  await expect(clock).toHaveText('40:00')
  // An empty field changes nothing, and neither does a zero.
  await page.clock.runFor(600)
  await breath(page)
  await typed(page, 40).click()
  await page.keyboard.press('Backspace')
  await page.keyboard.type('0')
  await page.keyboard.press('Enter')
  await expect(clock).toHaveText('40:00')

  await page.reload()
  await expect(clock).toHaveText('40:00')
  await expect(button(page, 'Break 10 minutes')).toBeVisible()
})

test('focus: "Start" takes the number that is being typed, and it cannot change on the way', async ({ page }) => {
  await page.clock.install()
  await demo(page, 'focus')
  await typed(page, 25).click()
  await page.keyboard.type('1')
  await button(page, 'Start').click()
  const clock = page.getByRole('timer')
  await expect(clock).toHaveText('1:00')
  await expect(button(page, 'More time')).toBeHidden()
  await page.clock.runFor(20_000)
  await expect(clock).toHaveText('0:40')
  await page.clock.runFor(41_000)
  await expect(page.getByText('1 minute. Stretch a little.')).toBeVisible()
  // It is there again for the next one.
  await expect(clock).toHaveText('1:00')
  await expect(button(page, 'More time')).toBeVisible()
  const days = Object.values((await saved(page, DEMO)).days)
  expect(days.reduce((n, d) => n + d.minutes, 0)).toBeGreaterThanOrEqual(1)
})

test('both ends: one minute and three hours', async ({ page }) => {
  await demo(page, 'focus')
  const clock = page.getByRole('timer')
  await typed(page, 25).click()
  await page.keyboard.type('6')
  await page.keyboard.press('Enter')
  const less = button(page, 'Less time')
  for (const left of ['5:00', '4:00', '3:00', '2:00', '1:00', '1:00']) {
    // Playwright waits for a button that says it is off, a person just taps it.
    await less.click({ force: true })
    await expect(clock).toHaveText(left)
  }
  await expect(less).toHaveAttribute('aria-disabled', 'true')
  await typed(page, 1).click()
  await page.keyboard.type('177')
  await page.keyboard.press('Enter')
  const more = button(page, 'More time')
  for (let i = 0; i < 2; i++) await more.click({ force: true })
  await expect(clock).toHaveText('180:00')
  await expect(more).toHaveAttribute('aria-disabled', 'true')
})

test('the desk has the same number, and a friend gets it too', async ({ page, browser }) => {
  await real(page, 'buddy', (s) => ({ ...s, bones: 9 }))
  const clock = page.getByRole('timer')
  await button(page, 'More time').click()
  await expect(clock).toHaveText('30:00')
  await button(page, 'Invite').click()
  const sheet = page.locator('.sheet')
  // None of the quick choices is 30, and one of them can still be reached with the keyboard.
  await expect(sheet.getByRole('radio', { checked: true })).toHaveCount(0)
  await expect(sheet.locator('[role="radio"][tabindex="0"]')).toHaveCount(1)
  await sheet.getByRole('button', { name: '30 min, type another number' }).click()
  await page.keyboard.type('37')
  // Escape only leaves the field, the window stays open.
  await page.keyboard.press('Escape')
  await expect(button(page, 'Start 30 minutes')).toBeVisible()
  await breath(page)
  await sheet.getByRole('button', { name: '30 min, type another number' }).click()
  await page.keyboard.type('137')
  await button(page, 'Start 137 minutes').click()
  await expect(page.getByRole('img', { name: /Code to scan/ })).toBeVisible()
  const seat = (await saved(page)).seat!
  expect(seat.minutes).toBe(137)
  // A number only for this once.
  expect((await saved(page)).round).toBe(30)
  await button(page, 'Close').click()

  const other = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const friend = await other.newPage()
  await friend.goto(`/#with=${Math.round(seat.endsAt / 1000).toString(36)}-137`)
  await expect(title(friend)).toHaveText('A friend saved you a seat')
  await breath(friend)
  await button(friend, 'Sit down with them').click()
  await expect(async () => {
    const [a, b] = await Promise.all([page, friend].map((p) => p.getByRole('timer').textContent()))
    expect(a).toBe(b)
    expect(a).toMatch(/^13[67]:\d\d$/)
  }).toPass()
  await other.close()
})

test('settings: the same number, with three quick choices', async ({ page }) => {
  await demo(page, 'focus')
  await page.evaluate(() => (location.hash = '#/settings'))
  const side = page.locator('.side')
  await side.getByRole('radio', { name: '50 min' }).click()
  await side.getByRole('button', { name: 'More time' }).click()
  const rounds = side.getByRole('radiogroup', { name: 'Focus rounds' })
  await expect(rounds.getByRole('radio', { checked: true })).toHaveCount(0)
  await side.getByRole('button', { name: '55 min, type another number' }).click()
  await page.keyboard.type('25')
  await expect(side.getByRole('radio', { name: '25 min' })).toHaveAttribute('aria-checked', 'true')
  await page.keyboard.press('Backspace')
  await page.keyboard.press('Backspace')
  await page.keyboard.type('90')
  await page.keyboard.press('Enter')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('timer')).toHaveText('90:00')
  await expect(button(page, 'Break 15 minutes')).toBeVisible()
  await page.getByRole('link', { name: 'Tools' }).click()
  await expect(page.locator('.tile', { hasText: 'Focus timer' })).toContainText('90 min, then rest')
})
