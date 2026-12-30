import { breath, button, demo, expect, inTour, play, PLAY, real, saved, silent, test, title, today, twice } from './app.ts'

test('a double tap on the first page and in the introduction is still one tap', async ({ page }) => {
  await silent(page)
  await page.goto('/')
  await twice(page, button(page, 'Call Biscuit'))
  // He comes, and nobody has left.
  await expect(page.locator('.w-says')).toHaveText('Woof!')
  await twice(page, button(page, 'Start'))
  const scenes = ['This is Biscuit', 'Too big to start?', 'Just 2 minutes', 'You started', 'Then you stop']
  for (const [i, name] of scenes.entries()) {
    await expect(title(page)).toHaveText(name)
    await breath(page)
    await twice(page, button(page, PLAY[i]))
    // Nor is the pile cut short, which a second tap could do on purpose.
    if (i === 1) expect(await title(page).textContent()).toBe(name)
  }
  // And he does not leave without showing everything.
  await expect(page.locator('.tour .tip[data-on]')).toContainText('Come along!')
  await twice(page, inTour(page, 'Skip'))
  await expect(title(page)).toHaveText('What are you putting off?')
})

test('on a wide window "Stop here" comes up where "Start" was: a double click does not stop at once', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await demo(page)
  await page.locator('.task-main').nth(1).click()
  await expect(title(page)).toHaveText('Just 2 minutes')
  await breath(page)
  await twice(page, button(page, 'Start and fetch a bone'))
  await page.waitForTimeout(400)
  await expect(title(page)).toHaveText('You’re doing it')
})

test('when a button goes away, the keyboard goes on from the title and not from another button', async ({ page }) => {
  const enter = async (name: string | RegExp) => {
    await button(page, name).first().focus()
    await page.keyboard.press('Enter')
  }
  await demo(page)
  await page.locator('.task-main').nth(1).click()
  for (const [name, then] of [['Start and fetch a bone', 'You’re doing it'], ['Did it', 'You started'], ['Keep going', 'You’re doing it']] as const) {
    await enter(name)
    await expect(title(page)).toHaveText(then)
    await expect(title(page)).toBeFocused()
  }
  await page.evaluate(() => (location.hash = '#/dump'))
  await expect(title(page)).toHaveText('Brain dump')
  await enter(/^Let go of/)
  await expect(title(page)).toBeFocused()

  // It stays where it is while chance is still choosing.
  await page.evaluate(() => (location.hash = '#/pick'))
  await expect(title(page)).toHaveText('Pick for me')
  await enter('Pick for me')
  await expect(button(page, 'Pick another')).toBeFocused()
})

test('@chrome where sound is allowed already, or nobody wants any, he comes without a call', async ({ page }) => {
  await page.goto('/')
  await button(page, 'Start').waitFor({ timeout: 1500 })
  await expect(page.locator('.w-says')).toHaveText('Woof!')

  const quiet = await page.context().newPage()
  await silent(quiet)
  await real(quiet, 'door', (s) => ({ ...s, met: false, sounds: false }))
  await expect(button(quiet, 'Call Biscuit')).toHaveCount(0)
  await expect(quiet.locator('.w-says')).toHaveText('Woof!')
})

test('a new student is through the first start within a minute', async ({ page }) => {
  await silent(page)
  await page.goto('/')
  await button(page, 'Call Biscuit').click()
  await breath(page)
  await button(page, 'Start').click()
  await breath(page)

  await expect(title(page)).toHaveText('This is Biscuit')
  await play(page)
  await expect(title(page)).toHaveText('What are you putting off?')
  // The play was only a play.
  expect(await saved(page)).toMatchObject({ bones: 0, tasks: [], met: false })
  await page.getByLabel('The thing you’re putting off').fill('Read chapter 7')
  await button(page, 'Make it tiny').click()

  await expect(title(page)).toHaveText('Just 2 minutes')
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Open it to chapter 7')
  await button(page, 'Start and fetch a bone').click()
  await expect(title(page)).toHaveText('You’re doing it')
  await expect(page.getByRole('timer')).toContainText(/1:5\d|2:00/)
  expect((await saved(page)).bones).toBe(1)

  await breath(page)
  await button(page, 'Did it').click()
  await expect(title(page)).toHaveText('You started')
  await button(page, 'Stop here').click()
  await expect(title(page)).toHaveText('How’s your energy today?')
  await button(page, /Okay/).click()
  await expect(title(page)).toHaveText('One bone today')
  await expect(page.locator('.task').getByText('Read chapter 7')).toBeVisible()

  await page.reload()
  await expect(title(page)).toHaveText('One bone today')
  expect((await saved(page)).tasks).toHaveLength(1)
})

test('Biscuit plays how it works: a pile, one nudge, a tiny step, a bone, and days that go by', async ({ page }) => {
  // The play itself takes a quarter of a minute.
  test.slow()
  await page.goto('/?light=day#/hello')
  const says = page.locator('.screen:not(.ghost) .tip[data-on]')
  const pieces = page.locator('.w-piece:not([data-out])')
  const dog = page.locator('.w-actor').nth(1).locator('.biscuit')
  await expect(says).toContainText('Hi! I’ll sit with you in the hardest moment')

  await button(page, 'Hi, Biscuit').click()
  await expect(title(page)).toHaveText('Too big to start?')
  await expect(says).toContainText('Shall I give it a nudge?')
  expect(await pieces.count()).toBeGreaterThan(8)

  await button(page, 'Make it tiny').click()
  await expect(title(page)).toHaveText('Just 2 minutes')
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Open a blank page')
  await expect(says).toContainText('Only this one thing.')
  await expect(dog).not.toHaveAttribute('data-bone')

  await button(page, 'Start and fetch a bone').click()
  await expect(title(page)).toHaveText('You started')
  await expect(says).toContainText('A bone for starting, not for finishing.')
  await expect(page.locator('.step')).toContainText('Two minutes, and it’s begun.')
  await expect(dog).toHaveAttribute('data-bone')

  await button(page, 'And if I stop?').click()
  await expect(title(page)).toHaveText('Then you stop')
  await expect(dog).toHaveAttribute('data-mood', 'asleep')
  // Two nights go by, and then it is the same light as before.
  for (const light of ['night', 'day', 'night', 'day']) await expect(page.locator('html')).toHaveAttribute('data-light', light)
  await expect(says).toContainText('Your bone is still here.')
  await expect(dog).toHaveAttribute('data-bone')
  await expect(dog).toHaveAttribute('data-pose', 'sit')

  await button(page, 'Show me around').click()
  await inTour(page, 'Skip').click()
  await expect(says).toContainText('You only have to begin it.')
  await expect(page.locator('.w-pile')).toHaveCount(0)
})

test('nobody has to wait for the play: the next tap goes on, and nothing is left behind', async ({ page }) => {
  await page.goto('/?light=evening#/hello')
  for (let i = 0; i < 8 && !(await page.locator('.tour').count()); i++) {
    await page.locator('.screen:not(.ghost) .btn-main').click()
    await breath(page)
  }
  await inTour(page, 'Skip').click()
  await expect(title(page)).toHaveText('What are you putting off?')
  await expect(page.locator('.screen:not(.ghost) .tip[data-on]')).toContainText('Just one thing.')
  await expect(page.locator('html')).toHaveAttribute('data-light', 'evening')
  await expect(page.locator('.w-pile, .world[data-passing]')).toHaveCount(0)
  await expect(page.locator('.w-actor').nth(1).locator('.biscuit')).toHaveAttribute('data-pose', 'sit')
})

test('the introduction can be skipped at once', async ({ page }) => {
  await page.goto('/#/hello')
  await button(page, 'Skip').click()
  await expect(title(page)).toHaveText('How’s your energy today?')
  await button(page, /Low/).click()
  await expect(title(page)).toHaveText('A clear day')
})

test('energy decides how much there is, and nothing is overdue', async ({ page }) => {
  await demo(page, 'today', (s) => ({ ...s, energy: null }))
  for (const [level, tasks, words] of [['Low', 3, 'Three bones today'], ['Okay', 5, 'Five bones today'], ['High', 7, 'Seven bones today']] as const) {
    await expect(title(page)).toHaveText('How’s your energy today?')
    await button(page, new RegExp(`^${level}`)).click()
    await expect(title(page)).toHaveText(words)
    await expect(page.locator('.task')).toHaveCount(tasks)
    if (tasks < 7) await expect(button(page, `${7 - tasks} tasks are resting. Nothing is overdue.`)).toBeVisible()
    await button(page, 'Change energy').click()
  }
})

test('ticking a task, and changing your mind', async ({ page }) => {
  await demo(page)
  const box = page.getByRole('checkbox', { name: 'Read 2 pages: done' })
  await box.click()
  await expect(box).toHaveAttribute('aria-checked', 'true')
  await button(page, 'Undo').click()
  await expect(box).toHaveAttribute('aria-checked', 'false')
  await box.click()
  await page.reload()
  await expect(box).toHaveAttribute('aria-checked', 'true')
  await expect(title(page)).toHaveText('Three bones today')
  for (const name of ['Reply to one message: done', 'Fill your water bottle: done']) await page.getByRole('checkbox', { name }).click()
  await expect(title(page)).toHaveText('That’s today done')
})

test('one start is one bone, once a day for each task', async ({ page }) => {
  await demo(page)
  await page.locator('.task-main').first().click()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Open your book to chapter 4')
  await button(page, 'Start and fetch a bone').click()
  await expect(page.getByText('One bone, for starting')).toBeVisible()
  // It is the eighth one, and that one brings something to wear.
  await expect(page.getByText('New to wear: reading glasses')).toBeVisible()
  await breath(page)
  await button(page, 'Did it').click()
  await breath(page)
  await button(page, 'Keep going').click()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Read just the first paragraph')
  await expect(page.getByText('One bone, for starting')).toHaveCount(0)
  await expect(page.getByText('New to wear')).toHaveCount(0)
  await breath(page)
  await button(page, 'Did it').click()
  await button(page, 'It’s finished').click()
  await expect(page.getByRole('checkbox', { name: 'Read 2 pages: done' })).toHaveAttribute('aria-checked', 'true')
  expect((await saved(page, 'nudgeling2.demo')).bones).toBe(8)

  await button(page, 'Undo').click()
  await page.locator('.task-main').first().click()
  await expect(page.getByText('You have its bone. This one is extra.')).toBeVisible()
  await button(page, 'Start 2 minutes').click()
  expect((await saved(page, 'nudgeling2.demo')).bones).toBe(8)
})

test('two minutes stay two minutes after a refresh, and end by themselves', async ({ page }) => {
  await page.clock.install()
  await demo(page)
  await page.locator('.task-main').first().click()
  await button(page, 'Start and fetch a bone').click()
  await page.clock.runFor(30_000)
  await expect(page.getByRole('timer')).toContainText('1:30')
  await page.reload()
  await page.clock.runFor(1000)
  await expect(page.getByRole('timer')).toContainText('1:2')
  await page.clock.runFor(92_000)
  await expect(title(page)).toHaveText('You started')
  await button(page, 'Stop here').click()
  await expect(title(page)).toHaveText('Three bones today')
})

test('stopping early is fine, and the bone stays', async ({ page }) => {
  await demo(page)
  await page.locator('.task-main').nth(1).click()
  await button(page, 'Start and fetch a bone').click()
  await button(page, 'Stop here, that’s fine').click()
  await expect(page.getByText('Your bone stays. That was a real start.')).toBeVisible()
  await page.getByRole('link', { name: 'Bones' }).click()
  await expect(page.locator('.box-count')).toContainText('8 of 12 bones')
})

test('make it tiny opens the first open task with a smaller step', async ({ page }) => {
  await demo(page)
  await button(page, 'Make it tiny').click()
  await expect(title(page)).toHaveText('Just 2 minutes')
  const step = page.getByRole('heading', { level: 2 })
  await expect(step).toHaveText('Sit down where you would do it')
  await button(page, 'Smaller, please').click()
  await expect(step).toHaveText('Put it in front of you. Nothing else')
  await button(page, 'Not now, that is okay').click()
  await expect(title(page)).toHaveText('Three bones today')
})

test('adding, changing and deleting a task', async ({ page }) => {
  await real(page)
  await expect(title(page)).toHaveText('A clear day')
  await button(page, 'Add a task').click()
  await page.getByLabel('What is it?').fill('Email Priya about the slides')
  await expect(page.getByLabel('First tiny step')).toHaveAttribute('placeholder', 'Open a message to Priya')
  await button(page, 'Add a note or a day').click()
  await expect(page.getByLabel('A little more, if you like')).toBeFocused()
  await page.getByRole('radio', { name: 'Tomorrow' }).click()
  await button(page, 'Add it').click()
  await expect(page.locator('.task')).toContainText('For tomorrow')

  await page.locator('.task-main').click()
  await page.getByRole('link', { name: 'Edit' }).click()
  await page.getByLabel('A little more, if you like').fill('Seminar')
  await page.getByLabel('First tiny step').fill('Type hello')
  await button(page, 'Save').click()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Type hello')

  await page.getByRole('link', { name: 'Edit' }).click()
  await breath(page)
  await button(page, 'Delete').first().click()
  await expect(page.getByRole('dialog')).toContainText('Its bones stay with Biscuit.')
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click()
  await expect(title(page)).toHaveText('A clear day')
  await button(page, 'Undo').click()
  await expect(page.locator('.task')).toContainText('Seminar')
})

test('a resting task can come over', async ({ page }) => {
  await demo(page)
  await button(page, '4 tasks are resting. Nothing is overdue.').click()
  await page.getByRole('button', { name: 'Do today: Tidy the desk' }).click()
  await button(page, 'Close').click()
  await expect(page.locator('.task').first()).toContainText('Tidy the desk')
})

test('a new day and some days away', async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 800 })
  await demo(page)
  await page.getByRole('checkbox', { name: 'Read 2 pages: done' }).click()
  await button(page, 'Next morning').click()
  await expect(title(page)).toHaveText('How’s your energy today?')
  await button(page, /^Okay/).click()
  await expect(page.locator('.task').getByText('Read 2 pages')).toHaveCount(0)

  await button(page, 'Come back after 5 days').click()
  await expect(title(page)).toHaveText('Good to see you')
  await button(page, 'Try one tiny step').click()
  await expect(title(page)).toHaveText('Just 2 minutes')
  await page.goBack()
  await expect(title(page)).toHaveText('How’s your energy today?')
  await page.getByRole('link', { name: 'Bones' }).or(button(page, /^Low/)).first().click()
  expect((await saved(page, 'nudgeling2.demo')).bones).toBe(7)

  await button(page, 'Start over').click()
  await expect(title(page)).toHaveText('How’s your energy today?')
  expect((await saved(page, 'nudgeling2.demo')).tasks).toHaveLength(7)
})

test('what is in the way has a way in', async ({ page }) => {
  await demo(page, 'today', (s) => ({ ...s, ai: 'off' }))
  await page.locator('.task-main').first().click()
  await button(page, 'I’m stuck').click()
  await expect(title(page)).toHaveText('What’s in the way?')
  await button(page, /What if it’s bad/).click()
  await expect(title(page)).toHaveText('Make it bad on purpose')
  const step = page.getByRole('heading', { level: 2 })
  await expect(step).toHaveText('Do two messy minutes of it')
  await button(page, 'Another idea').click()
  await expect(step).toHaveText('Do it badly, on purpose')
  await button(page, 'It’s something else').click()
  await button(page, /It’s too big/).click()
  await button(page, 'Start and fetch a bone').click()
  await expect(title(page)).toHaveText('You’re doing it')
  await breath(page)
  await button(page, 'Did it').click()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Open your book to chapter 4')
  expect((await saved(page, 'nudgeling2.demo')).helped).toMatchObject({ big: expect.any(Number) })
})

test('not the moment and feeling low let the task rest', async ({ page }) => {
  await demo(page)
  await page.locator('.task-main').first().click()
  await button(page, 'I’m stuck').click()
  await button(page, /Not the moment/).click()
  await button(page, 'After class').click()
  await expect(page.locator('.task').first()).toContainText('After class')
  await page.locator('.task-main').first().click()
  await button(page, 'I’m stuck').click()
  await button(page, /I feel low/).click()
  await button(page, 'Let it rest until tomorrow').click()
  await expect(page.locator('.task').getByText('Read 2 pages')).toHaveCount(0)
  expect((await saved(page, 'nudgeling2.demo')).tasks[0].rests! > today()).toBe(true)
})
