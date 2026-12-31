import type { Page } from '@playwright/test'
import { breath, button, demo, expect, real, saved, stopHere, test, title, today, twice } from './app.ts'

/** The two questions around a start, and nobody has to answer either: "How big does it look?" and "Where were you?" */
const DEMO = 'nudgeling2.demo'
const pile = (page: Page) => page.locator('.screen:not(.ghost) .books')
const slider = (page: Page, name = 'How big does it look?') => page.locator('.screen:not(.ghost)').getByRole('slider', { name })
const step = (page: Page) => page.locator('.screen:not(.ghost) .step')
const sub = (page: Page) => page.locator('.screen:not(.ghost) .sub')
const first = async (page: Page) => (await saved(page, DEMO)).tasks[0]
const open = async (page: Page, change: Parameters<typeof demo>[2] = (s) => s) => {
  await demo(page, 'today', change)
  await page.locator('.task-main').first().click()
  await expect(title(page)).toHaveText('Just 2 minutes')
}
const looking = (n: number) => (s: Parameters<NonNullable<Parameters<typeof demo>[2]>>[0]) => ({ ...s, tasks: s.tasks.map((x, i) => (i ? x : { ...x, looks: n })) })

/** The foot of the pile, the middle of its grip, and how far a finger goes for one book. */
const where = async (page: Page) => {
  await expect(pile(page)).toHaveAttribute('data-part', 'there')
  await expect.poll(() => page.locator('.screen:not(.ghost) .books-grip').evaluate((el) => el.getAnimations().length), { message: 'the grip stands still' }).toBe(0)
  return pile(page).evaluate((el) => {
    const grip = el.querySelector('.books-grip')!.getBoundingClientRect()
    const book = 22 * Number((el as HTMLElement).style.getPropertyValue('--k'))
    return { x: grip.x + grip.width / 2, y: grip.y + grip.height / 2, foot: el.getBoundingClientRect().top, book, each: Math.max(14, book) }
  })
}
/** Pulled up by so many books, or pushed down. */
async function pull(page: Page, books: number) {
  const { x, y, each } = await where(page)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x, y - books * each, { steps: 8 })
  await page.mouse.up()
}

test('the bigger it looks, the smaller the first step', async ({ page }) => {
  await open(page)
  await expect(step(page)).toContainText('Open your book to chapter 4')
  await expect(slider(page)).toHaveAttribute('aria-valuetext', 'Not said yet')
  await expect(pile(page)).toContainText('How big does it look?')
  expect((await first(page)).looks).toBeNull()

  await pull(page, 3)
  await expect(slider(page)).toHaveAttribute('aria-valuetext', '6 books')
  await expect(step(page)).toContainText('Sit down where you would do it')
  await pull(page, 6)
  await expect(slider(page), 'ten is as high as it gets').toHaveAttribute('aria-valuetext', '10 books')
  await expect(step(page)).toContainText('Look at it for ten seconds')
  // What he remembers is what this person said themselves, on another day.
  await expect(step(page)).toContainText('This one shrank from 8 to 3 last time.')

  await page.reload()
  await expect(slider(page)).toHaveAttribute('aria-valuetext', '10 books')
  await pull(page, -8)
  await expect(slider(page)).toHaveAttribute('aria-valuetext', '2 books')
  await expect(step(page)).toContainText('Open your book to chapter 4')
  await expect(step(page)).toContainText('Starting earns the bone.')
})

test('the step gets smaller while the pile is still being pulled, and nothing is said before it is let go', async ({ page }) => {
  await open(page)
  const { x, y, each } = await where(page)
  await page.mouse.move(x, y)
  await page.mouse.down()
  for (const [n, words] of [[5, 'Sit down where you would do it'], [7, 'Put it in front of you. Nothing else'], [9, 'Look at it for ten seconds'], [4, 'Open your book to chapter 4'], [8, 'Put it in front of you. Nothing else']] as const) {
    await page.mouse.move(x, y - (n - 3) * each, { steps: 4 })
    await expect(pile(page)).toContainText(`${n} books`)
    await expect(step(page).getByRole('heading')).toHaveText(words)
  }
  expect((await first(page)).looks).toBeNull()
  await page.mouse.up()
  await expect(step(page).getByRole('heading')).toHaveText('Put it in front of you. Nothing else')
  await expect.poll(async () => (await first(page)).looks).toBe(8)
})

test('a tap on the grip is one book, a tap beside it is as high as the finger, and the arrows work as well', async ({ page }) => {
  await open(page)
  let at = await where(page)
  await page.mouse.click(at.x, at.y)
  await expect(slider(page)).toHaveAttribute('aria-valuenow', '4')
  await page.mouse.click(at.x, at.foot - 8.5 * at.book)
  await expect(slider(page)).toHaveAttribute('aria-valuenow', '9')
  await breath(page)
  at = await where(page)
  await page.mouse.click(at.x, at.foot - 1.5 * at.book)
  await expect(slider(page)).toHaveAttribute('aria-valuenow', '2')

  await slider(page).focus()
  for (const [key, n] of [['ArrowUp', 3], ['ArrowRight', 4], ['PageUp', 7], ['ArrowDown', 6], ['End', 10], ['ArrowUp', 10], ['Home', 1], ['ArrowLeft', 1]] as const) {
    await page.keyboard.press(key)
    await expect(slider(page), key).toHaveAttribute('aria-valuenow', `${n}`)
  }
  expect((await first(page)).looks).toBe(1)
  await expect(slider(page)).toHaveAttribute('aria-valuetext', '1 book')
})

test('after the start the same pile is back, and what was only fear flies off', async ({ page }) => {
  await open(page, looking(8))
  const before = (await saved(page, DEMO)).sizes.length
  await button(page, 'Start and fetch a bone').click()
  await expect(title(page)).toHaveText('You’re doing it')
  // While somebody works there is nothing to answer.
  await expect(pile(page)).toBeHidden()
  await breath(page)
  await button(page, 'Did it').click()
  await expect(title(page)).toHaveText('You started')
  await expect(sub(page)).toHaveText('That was the hard part.')
  await expect(slider(page, 'How big is it now?')).toHaveAttribute('aria-valuenow', '8')

  await pull(page, -5)
  await expect(sub(page)).toHaveText('It looked like 8 books. Now it’s 3.')
  await expect(page.locator('.book[data-air]')).toHaveCount(5)
  let s = await saved(page, DEMO)
  expect(s.sizes).toHaveLength(before + 1)
  expect(s.sizes[0]).toMatchObject({ title: 'Read 2 pages', looked: 8, now: 3 })
  // Another answer to the same start replaces the first one. And all of them are fine.
  const { x, y } = await where(page)
  await page.mouse.click(x, y)
  await expect(sub(page)).toHaveText('It looked like 8 books. Now it’s 2.')
  await slider(page, 'How big is it now?').press('End')
  await expect(sub(page)).toHaveText('It’s a big one. You started anyway.')
  await expect(page.locator('.book[data-air]')).toHaveCount(0)
  for (let i = 0; i < 2; i++) await slider(page, 'How big is it now?').press('ArrowDown')
  await expect(sub(page)).toHaveText('Still 8, and you started anyway.')
  await slider(page, 'How big is it now?').press('PageDown')
  s = await saved(page, DEMO)
  expect(s.sizes).toHaveLength(before + 1)
  expect(s.sizes[0].now).toBe(5)
})

test('the answer is still there after a reload, and in "Looking back"', async ({ page }) => {
  await open(page, looking(8))
  await button(page, 'Start and fetch a bone').click()
  await breath(page)
  await button(page, 'Did it').click()
  await slider(page, 'How big is it now?').press('PageDown')
  await expect(sub(page)).toHaveText('It looked like 8 books. Now it’s 5.')
  await page.reload()
  await expect(sub(page)).toHaveText('It looked like 8 books. Now it’s 5.')
  // Another start is another look.
  await button(page, 'Keep going').click()
  await expect(title(page)).toHaveText('You’re doing it')
  await breath(page)
  await stopHere(page)
  expect((await first(page)).looks).toBeNull()

  await page.goto('/?demo#/back')
  const card = page.locator('.sizes')
  await expect(card.getByRole('heading')).toHaveText('It looked bigger than it was')
  await expect(card.locator('li').first()).toContainText('Read 2 pages')
  await expect(card.getByRole('img').first()).toHaveAccessibleName('It looked like 8 books. After starting it was 5.')
})

test('whoever says nothing about it is not asked again', async ({ page }) => {
  await open(page)
  const { sizes } = await saved(page, DEMO)
  await button(page, 'Start and fetch a bone').click()
  await breath(page)
  await button(page, 'Did it').click()
  await expect(title(page)).toHaveText('You started')
  await expect(sub(page)).toHaveText('That was the hard part.')
  await expect(page.locator('.books')).toHaveCount(0)
  await breath(page)
  await button(page, 'Keep going').click()
  await expect(title(page)).toHaveText('You’re doing it')
  expect((await saved(page, DEMO)).sizes).toEqual(sizes)
})

test('for somebody new he promises nothing', async ({ page }) => {
  await real(page, 'task/new')
  await page.getByLabel('What is it?').fill('History essay')
  await button(page, 'Add it').click()
  await page.locator('.task-main').first().click()
  await pull(page, 5)
  await expect(slider(page)).toHaveAttribute('aria-valuetext', '8 books')
  await expect(step(page)).toContainText('It looks big, so we start tiny.')
})

test('"It’s too big" is answered with what became of the last big ones', async ({ page }) => {
  await open(page)
  await button(page, 'I’m stuck').click()
  await button(page, /It’s too big/).click()
  await expect(title(page)).toHaveText('Then we cut it smaller')
  await expect(step(page)).toContainText('This one shrank from 8 to 3 last time.')
  // About fear it says nothing: that is not a question of size.
  await breath(page)
  await button(page, 'It’s something else').click()
  await button(page, /What if it’s bad/).click()
  await expect(step(page)).toContainText('That’s all. Starting earns the bone.')
})

test('@chrome a finger pulls the pile, and the page stays where it is', async ({ page }) => {
  // So low that the page itself could scroll.
  await page.setViewportSize({ width: 390, height: 480 })
  await open(page)
  await expect(pile(page)).toHaveAttribute('data-part', 'there')
  await slider(page).scrollIntoViewIfNeeded()
  const { x, y, each } = await where(page)
  const scrolled = await page.evaluate(() => scrollY)
  const cdp = await page.context().newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', at?: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at === undefined ? [] : [{ x, y: at }] })
  await touch('touchStart', y)
  for (let i = 1; i <= 10; i++) await touch('touchMove', y - (4 * each * i) / 10)
  await expect(slider(page)).toHaveAttribute('aria-valuenow', '7')
  await touch('touchEnd')
  await expect(slider(page)).toHaveAttribute('aria-valuetext', '7 books')
  expect(await page.evaluate(() => scrollY)).toBe(scrolled)
})

/* ---------- "Where were you?" ---------- */

const line = (page: Page) => page.getByLabel('Where were you?')

test('where were you? One line, and it is there when somebody comes back', async ({ page }) => {
  await open(page)
  await button(page, 'Start and fetch a bone').click()
  await breath(page)
  await button(page, 'Stop here, that’s fine').click()
  await expect(title(page)).toHaveText('Where were you?')
  // It has ended already, with its bone, whatever happens to the question.
  let s = await saved(page, DEMO)
  expect([s.start, s.timer, s.bones]).toEqual([null, null, 8])
  await line(page).fill('Page 3, second paragraph')
  await button(page, 'Keep my place').click()
  await expect(page.getByText('Your bone stays. So does your place.')).toBeVisible()
  await expect(title(page)).toHaveText('Three bones today')
  const card = page.locator('.task').first()
  await expect(card).toContainText('You were here: Page 3, second paragraph')
  // It is a task like all the others: open, and not late. When it is for is still said.
  await page.evaluate(([key, by]) => {
    const s = JSON.parse(localStorage.getItem(key)!)
    s.tasks[0].by = by
    const newValue = JSON.stringify(s)
    localStorage.setItem(key, newValue)
    dispatchEvent(new StorageEvent('storage', { key, newValue }))
  }, [DEMO, today()] as const)
  await expect(card).toContainText('For today. You were here: Page 3, second paragraph')
  await expect(page.getByRole('checkbox', { name: 'Read 2 pages: done' })).not.toBeChecked()
  await expect(page.locator('.screen:not(.ghost)')).not.toContainText(/overdue(?! |\.)|late\b/i)

  await page.reload()
  await page.locator('.task-main').first().click()
  await expect(step(page)).toContainText('You were here: Page 3, second paragraph')
  await expect(step(page)).toContainText('No rush.')
  await breath(page)
  await button(page, /^Start/).click()
  await expect(title(page)).toHaveText('You’re doing it')
  await expect(step(page)).toContainText('You were here: Page 3, second paragraph')
  await breath(page)
  // The next time it begins with the old line, and a new one takes its place.
  await button(page, 'Stop here, that’s fine').click()
  await expect(line(page)).toHaveValue('Page 3, second paragraph')
  await breath(page)
  await button(page, 'Nearly done').click()
  await expect(line(page)).toHaveValue('Nearly done')
  await line(page).press('Enter')
  await expect(card).toContainText('You were here: Nearly done')
  // Once it is done, there is nothing to come back to.
  await page.getByRole('checkbox', { name: 'Read 2 pages: done' }).click()
  await expect(card).not.toContainText('You were here')
})

for (const [width, height] of [[390, 844], [375, 553], [360, 560], [320, 568]])
  test(`the box says that it is no must, and the way past it is in sight, ${width} by ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await open(page)
    await button(page, 'Start and fetch a bone').click()
    await breath(page)
    await button(page, 'Stop here, that’s fine').click()
    await expect(title(page)).toHaveText('Where were you?')
    await expect(step(page)).toContainText('No pressure. You can skip it. Nothing is marked overdue.')
    await breath(page)
    expect(await button(page, 'Skip').evaluate((el) => Math.round(el.getBoundingClientRect().bottom - innerHeight))).toBeLessThanOrEqual(0)
  })

test('nobody has to say where they were, and skipping changes nothing', async ({ page }) => {
  await open(page, (s) => ({ ...s, tasks: s.tasks.map((x, i) => (i ? x : { ...x, spot: 'Page 2' })) }))
  await button(page, 'Start and fetch a bone').click()
  await breath(page)
  // "Skip" comes up where "Stop here" was: a double tap does not answer for them.
  await twice(page, button(page, 'Stop here, that’s fine'))
  await expect(title(page)).toHaveText('Where were you?')
  await line(page).fill('half a word')
  await breath(page)
  await button(page, 'Skip').click()
  await expect(page.getByText('Your bone stays. That was a real start.')).toBeVisible()
  await expect(title(page)).toHaveText('Three bones today')
  expect((await first(page)).spot).toBe('Page 2')

  // It can be changed with the task, or taken away.
  await page.goto(`/?demo#/task/${(await first(page)).id}`)
  await page.getByLabel('Where you were').fill('')
  await button(page, 'Save').click()
  await expect(title(page)).toHaveText('Three bones today')
  expect((await first(page)).spot).toBe('')
  await expect(page.getByText('You were here')).toHaveCount(0)
})

test('days later Biscuit still knows the place, and one tap leads there', async ({ page }) => {
  await demo(page, 'today', (s) => ({ ...s, back: true, tasks: s.tasks.map((x, i) => (i === 1 ? { ...x, spot: 'Problem 4, part b' } : x)) }))
  await expect(title(page)).toHaveText('Good to see you')
  const { title: name } = (await saved(page, DEMO)).tasks[1]
  const card = page.locator('.kept')
  await expect(card).toContainText('Biscuit kept your place')
  await expect(card).toContainText(name)
  await expect(card).toContainText('You were here: Problem 4, part b')
  await button(page, 'Try one tiny step').click()
  await expect(title(page)).toHaveText('Just 2 minutes')
  await expect(step(page)).toContainText('You were here: Problem 4, part b')
})

test('people first: heavy words about where somebody was are not kept', async ({ page }) => {
  page.on('request', (r) => {
    if (r.method() === 'POST') throw new Error('heavy words were sent')
  })
  await open(page)
  await button(page, 'Start and fetch a bone').click()
  await breath(page)
  await button(page, 'Stop here, that’s fine').click()
  await line(page).fill('I want to die')
  await button(page, 'Keep my place').click()
  const care = page.getByRole('dialog', { name: 'That sounds really heavy' })
  await expect(care).toBeVisible()
  expect((await first(page)).spot).toBe('')
  await page.keyboard.press('Escape')
  await expect(care).toHaveCount(0)
  await expect(title(page)).toHaveText('Where were you?')
})

test('neither the place nor the pile is ever sent to the AI', async ({ page }) => {
  const sent: string[] = []
  page.on('request', (r) => r.method() === 'POST' && r.url().includes('/api/biscuit') && sent.push(r.postData() ?? ''))
  await open(page, (s) => ({ ...looking(9)(s), ai: 'on', aiBy: 'claude', tasks: looking(9)(s).tasks.map((x) => ({ ...x, spot: 'behind the blue folder' })) }))
  await button(page, 'Smaller, please').click()
  await expect.poll(() => sent.length).toBe(1)
  expect(sent[0]).not.toMatch(/blue folder|looks|spot|sizes|looked/)
})
