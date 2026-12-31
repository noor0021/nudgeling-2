import { button, expect, play, real, saved, test, title } from './app.ts'

/** Heavy words are never a task, never sorted and never sent. */
const HEAVY = 'I want to die'

test.beforeEach(async ({ page }) => {
  page.on('request', (r) => {
    if (r.method() === 'POST') throw new Error('heavy words were sent')
  })
})

for (const [where, field, press] of [
  ['hello', 'The thing you’re putting off', 'Make it tiny'],
  ['empty', 'What’s in there?', 'Sort it for me'],
  ['task/new', 'What is it?', 'Add it'],
  ['dump', 'New thought', 'Park it'],
] as const)
  test(`people first: ${where}`, async ({ page }) => {
    // The first thing of all is written by somebody who does not know Biscuit yet.
    await real(page, where, (s) => ({ ...s, ai: 'on', aiBy: 'claude', met: where !== 'hello' }))
    if (where === 'hello') await play(page)
    await page.getByLabel(field).fill(HEAVY)
    await button(page, press).click()
    const care = page.getByRole('dialog', { name: 'That sounds really heavy' })
    await expect(care).toBeVisible()
    await expect(care.getByRole('link', { name: 'Find someone to talk to near you' })).toHaveAttribute('href', 'https://findahelpline.com')
    await page.keyboard.press('Escape')
    await expect(care).toHaveCount(0)
    const s = await saved(page)
    expect(s.tasks).toHaveLength(0)
    expect(s.thoughts).toHaveLength(0)
  })

const ONE = { id: 'a', title: 'Kill them with my presentation', note: '', steps: ['Open the slides', 'Read one'], at: 0, done: null, by: null, rests: null, moment: null, fine: true, looks: null, spot: '' }

test('a task that only sounds heavy is helped by the phone, and still never sent', async ({ page }) => {
  await real(page, 'start/a', (s) => ({ ...s, ai: 'on', aiBy: 'claude', tasks: [ONE] }))
  await button(page, 'Smaller, please').click()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Sit down where you would do it')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await button(page, 'I’m stuck').click()
  await page.getByLabel('Or in your own words').fill('My head goes blank')
  await button(page, 'Tell Biscuit').click()
  await expect(page.getByRole('dialog', { name: 'That sounds really heavy' })).toBeVisible()
})

test('heavy words in a first step stay on the phone too', async ({ page }) => {
  await real(page, 'start/a', (s) => ({ ...s, ai: 'on', aiBy: 'claude', tasks: [{ ...ONE, title: 'Essay', steps: [HEAVY], fine: false }] }))
  await button(page, 'Smaller, please').click()
  await expect(page.getByRole('dialog', { name: 'That sounds really heavy' })).toBeVisible()
})

test('it can be wrong: then the words mean what they mean', async ({ page }) => {
  await real(page, 'task/new', (s) => ({ ...s, ai: 'on', aiBy: 'claude' }))
  await page.getByLabel('What is it?').fill('Kill them with my presentation')
  await button(page, 'Add it').click()
  await button(page, 'I meant something else').click()
  await expect(page.locator('.task')).toContainText('Kill them with my presentation')
})

test('the safe corner listens, and holds out a hand once', async ({ page }) => {
  await real(page, 'safe')
  await page.getByLabel('What’s on your mind?').pressSequentially(`some days ${HEAVY}`)
  await expect(page.getByRole('dialog', { name: 'That sounds really heavy' })).toBeVisible()
  await button(page, 'Close').click()
  await page.getByLabel('What’s on your mind?').pressSequentially('. still here')
  await page.waitForTimeout(3400)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect((await saved(page)).note).toContain('still here')
})

test.describe('a number for the country', () => {
  test.use({ timezoneId: 'Asia/Kolkata' })
  test('India', async ({ page }) => {
    await real(page, 'music')
    await button(page, 'Tell someone you trust.').click()
    // Nothing was written here, so nobody is thanked for writing.
    await expect(page.getByRole('dialog', { name: 'You don’t have to carry it alone' })).not.toContainText('wrote')
    await expect(page.getByRole('link', { name: 'Call Tele-MANAS, 14416' })).toHaveAttribute('href', 'tel:14416')
    await expect(page.getByText('In danger right now? Call 112.')).toBeVisible()
    await button(page, 'Safe Corner').click()
    await expect(title(page)).toHaveText('Safe Corner')
  })
})
