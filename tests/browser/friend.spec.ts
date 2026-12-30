import { breath, button, expect, real, saved, test, title } from './app.ts'

test('two phones, one clock, no server', async ({ page, browser }) => {
  await real(page, 'buddy', (s) => ({ ...s, bones: 9, wears: 'glasses' }))
  await button(page, 'Invite').click()
  await page.getByRole('radio', { name: '15 min' }).click()
  await button(page, 'Start 15 minutes').click()
  await expect(page.getByRole('img', { name: /Code to scan/ })).toBeVisible()
  const seat = (await saved(page)).seat!
  const link = `/#with=${Math.round(seat.endsAt / 1000).toString(36)}-15-glasses`
  await button(page, 'Close').click()

  const other = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const friend = await other.newPage()
  await friend.goto(link)
  await expect(title(friend)).toHaveText('A friend saved you a seat')
  await button(friend, 'Sit down with them').click()
  await expect(title(friend)).toHaveText('Study buddy')
  await expect(friend.getByText('Two puppies, one clock.')).toBeVisible()
  await expect(async () => {
    const [a, b] = await Promise.all([page, friend].map((p) => p.getByRole('timer').textContent()))
    expect(a).toBe(b)
    expect(a).toMatch(/^14:\d\d$/)
  }).toPass()
  await button(friend, 'Leave the desk').click()
  await expect(friend.getByRole('timer')).toHaveText('25:00')
  await expect(page.getByRole('timer')).toHaveText(/^14:/)
  await other.close()
})

test('a seat can be left empty, and an old one says so', async ({ page }) => {
  const soon = (ms: number) => Math.round((Date.now() + ms) / 1000).toString(36)
  await page.goto(`/#with=${soon(5 * 60_000)}-15`)
  await expect(title(page)).toHaveText('A friend saved you a seat')
  await button(page, 'Not now').click()
  await expect(page.locator('.name')).toBeVisible()
  // Opened in a tab where Nudgeling is open already, and in a new one.
  for (const bad of [`${soon(-60_000)}-15`, `${soon(9 * 3_600_000)}-15`, `${soon(60_000)}-0`, `${soon(60_000)}-181`, 'x', '%3Cscript%3E']) {
    await page.evaluate((code) => (location.hash = `#with=${code}`), bad)
    await expect(title(page)).toHaveText('That one is over')
    if (bad === 'x') {
      await page.reload()
      await expect(title(page)).toHaveText('That one is over')
    }
    await breath(page)
    await button(page, 'Just look around').click()
    await expect(page.locator('.name')).toBeVisible()
  }
  await page.evaluate(() => (location.hash = '#with=x'))
  await breath(page)
  await button(page, 'Start a new one').click()
  await expect(title(page)).toHaveText('Study buddy')
})
