import { breath, button, closet, demo, expect, real, saved, stopHere, test, title, twice } from './app.ts'

const DEMO = 'nudgeling2.demo'

test('every tile of the toolbox leads somewhere, and back again', async ({ page }) => {
  await demo(page, 'tools')
  for (const [tile, name] of [
    ['Music', 'Feeling down?'], ['Focus timer', 'Focus time'], ['Body double', 'Study buddy'], ['Pick for me', 'Pick for me'], ['Brain dump', 'Brain dump'],
    ['Habits', 'Tiny habits'], ['Welcome back', 'Good to see you'], ['Make it tiny', 'Just 2 minutes'], ['Breathing', 'Breathe'],
  ] as const) {
    await page.locator('.tile', { hasText: tile }).click()
    await expect(title(page)).toHaveText(name)
    await page.goBack()
    await expect(title(page)).toHaveText('Toolbox')
  }
})

test('Safe Corner is no tool: it has its own tab, and the Toolbox does not repeat it', async ({ page }) => {
  await demo(page, 'tools')
  await expect(page.locator('.tile')).toHaveCount(9)
  await expect(page.locator('.tiles')).not.toContainText('Safe Corner')
  await page.locator('.menu').click()
  await expect(page.locator('#side-toolbox')).not.toContainText('Safe Corner')
  await page.keyboard.press('Escape')
  await page.getByRole('link', { name: 'Safe' }).click()
  await expect(title(page)).toHaveText('Safe Corner')
})

test('music plays, changes and pauses, also while looking around', async ({ page }) => {
  await demo(page, 'music')
  await button(page, 'Play Soft morning').click()
  await expect(button(page, 'Pause Soft morning')).toBeVisible()
  await page.getByRole('radio', { name: /Rain on leaves/ }).click()
  await expect(button(page, 'Pause Rain on leaves')).toBeVisible()
  await page.getByRole('link', { name: 'Tools' }).click()
  await page.locator('.tile', { hasText: 'Music' }).click()
  await button(page, 'Pause Rain on leaves').click()
  await expect(button(page, 'Play Rain on leaves')).toBeVisible()
})

test('spotify: only a real link becomes a player', async ({ page }) => {
  await page.route('https://open.spotify.com/**', (r) => r.fulfill({ contentType: 'text/html', body: '<p>player</p>' }))
  await demo(page, 'music')
  await button(page, 'Connect Spotify').click()
  await page.getByLabel('Link from Spotify').fill('https://example.com/playlist/1')
  await button(page, 'Show the player').click()
  await expect(page.getByText('That doesn’t look like a Spotify link yet.')).toBeVisible()
  await page.getByLabel('Link from Spotify').fill('https://open.spotify.com/playlist/37i9dQZF1DWZqd5JICZI0u?si=1')
  await button(page, 'Show the player').click()
  await expect(page.locator('iframe.spotify')).toHaveAttribute('src', 'https://open.spotify.com/embed/playlist/37i9dQZF1DWZqd5JICZI0u')
})

test('focus: start, pause, go on, break, reset, and it ends by itself', async ({ page }) => {
  await page.clock.install()
  await demo(page, 'focus')
  const clock = page.getByRole('timer')
  await expect(clock).toHaveText('25:00')
  await button(page, 'Start').click()
  await page.clock.runFor(60_000)
  await expect(clock).toHaveText('24:00')
  await button(page, 'Pause').click()
  await page.clock.runFor(60_000)
  await expect(clock).toHaveText('24:00')
  await page.reload()
  await expect(clock).toHaveText('24:00')
  await button(page, 'Go on').click()
  await page.clock.runFor(30_000)
  await expect(clock).toHaveText('23:30')
  await button(page, 'Break 5 minutes').click()
  await expect(title(page)).toHaveText('Little break')
  await expect(clock).toHaveText('5:00')
  await button(page, 'Reset').click()
  await expect(clock).toHaveText('25:00')
  await button(page, 'Start').click()
  // It ends on another screen too, and says so there.
  await page.getByRole('link', { name: 'Safe' }).click()
  await page.clock.runFor(25 * 60_000 + 500)
  await expect(page.getByText('25 minutes. Stretch a little.')).toBeVisible()
  const days = Object.values((await saved(page, DEMO)).days)
  expect(Math.max(...days.map((d) => d.minutes))).toBeGreaterThanOrEqual(25)
})

test('study buddy counts down with you', async ({ page }) => {
  await page.clock.install()
  await demo(page, 'buddy')
  await button(page, 'Study together').click()
  await page.clock.runFor(10_000)
  await expect(page.getByRole('timer')).toHaveText('24:50')
  await button(page, 'Pause').click()
  await button(page, 'Reset').click()
  await expect(page.getByRole('timer')).toHaveText('25:00')
})

test('pick for me chooses one and starts it', async ({ page }) => {
  await demo(page, 'pick')
  await button(page, 'Pick for me').click()
  await expect(button(page, 'Pick another')).toBeEnabled()
  const chosen = await page.locator('.which h2').textContent()
  expect(['Read 2 pages', 'Reply to one message', 'Fill your water bottle']).toContain(chosen)
  await button(page, 'Start this one').click()
  await expect(title(page)).toHaveText('Just 2 minutes')
  expect(page.url()).toContain((await saved(page, DEMO)).tasks.find((x) => x.title === chosen)!.id)
})

test('brain dump: park, do today, let go, undo', async ({ page }) => {
  await demo(page, 'dump')
  const field = page.getByLabel('New thought')
  await field.fill('Water the plant')
  await field.press('Enter')
  await expect(page.locator('.thought')).toHaveCount(3)
  await expect(field).toHaveValue('')
  await page.getByRole('button', { name: 'Let go of Call Dad' }).click()
  await expect(page.locator('.thought')).toHaveCount(2)
  await button(page, 'Undo').click()
  await expect(page.locator('.thought')).toHaveCount(3)
  await page.getByRole('button', { name: 'Do today: Water the plant' }).click()
  await page.getByRole('link', { name: 'Today' }).click()
  await expect(page.locator('.task').first()).toContainText('Water the plant')
})

test('habits: tap, add, remove, undo', async ({ page }) => {
  await demo(page, 'habits')
  await expect(page.getByText('1 of 4 today. Every one counts.')).toBeVisible()
  await page.locator('.habit', { hasText: 'Stretch' }).click()
  await expect(page.getByText('2 of 4 today. Every one counts.')).toBeVisible()
  await button(page, 'Edit').click()
  await page.getByLabel('A new habit').fill('Open a window')
  await button(page, 'Add habit').click()
  await page.getByRole('button', { name: 'Remove Take meds' }).click()
  await button(page, 'Close').click()
  await expect(page.locator('.habit')).toHaveCount(4)
  await button(page, 'Undo').click()
  await expect(page.locator('.habit')).toHaveCount(5)
})

test('the safe corner keeps words, and lets them go', async ({ page }) => {
  await demo(page, 'safe')
  const diary = page.getByLabel('What’s on your mind?')
  await diary.fill('Today was a lot.')
  await page.reload()
  await expect(diary).toHaveValue('Today was a lot.')
  await button(page, 'Let it go').click()
  await expect(diary).toHaveValue('')
  await button(page, 'Undo').click()
  await expect(diary).toHaveValue('Today was a lot.')
  await button(page, 'Breathe with Biscuit').click()
  await expect(page.getByRole('heading', { name: 'Breathe in' })).toBeVisible()
  await button(page, 'That’s enough').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('breathing: four ways, each at its own pace, and it stops whenever somebody wants', async ({ page }) => {
  await page.clock.install()
  await demo(page, 'breathe')
  const says = page.locator('.care h1')
  const left = page.locator('.breathe-left')
  for (const [name, beats] of [
    ['Long breath out', [['Breathe in', 4], ['And let it out', 6], ['Breathe in', 4]]],
    ['Four corners', [['Breathe in', 4], ['Hold it softly', 4], ['And let it out', 4], ['Rest', 4], ['Breathe in', 4]]],
    ['Two sips of air', [['Breathe in', 2], ['One more sip', 1], ['And let it out', 6], ['Breathe in', 2]]],
    ['Along your hand', [['Up a finger, breathe in', 4], ['Down again, breathe out', 4], ['Up a finger, breathe in', 4]]],
  ] as const) {
    await button(page, new RegExp(name)).click()
    await expect(says).toHaveText('Get comfortable')
    await page.clock.runFor(1000)
    for (const [word, seconds] of beats) {
      await expect(says).toHaveText(word)
      await expect(left).toHaveText(String(seconds))
      await page.clock.runFor(seconds * 1000)
    }
    if (name === 'Along your hand') await expect(page.getByText('Finger 2 of 5')).toBeVisible()
    await button(page, 'That’s enough').click()
    await page.clock.runFor(400)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(title(page)).toHaveText('Breathe')
    await page.clock.runFor(600)
    await breath(page)
  }
})

test('bones: the collection, the wardrobe, and a new kennel at twelve', async ({ page }) => {
  await demo(page, 'bones', (s) => ({ ...s, bones: 11 }))
  await expect(page.locator('.box-count')).toContainText('11 of 12 bones')
  await expect(page.getByText('1 more for a new kennel. Saved bones stay.')).toBeVisible()
  await closet(page).click()
  await page.getByRole('button', { name: /reading glasses/i }).click()
  expect((await saved(page, DEMO)).wears).toBe('glasses')
  await button(page, 'Close').click()
  await page.getByRole('link', { name: 'Today' }).click()
  await page.locator('.task-main').first().click()
  await button(page, 'Start and fetch a bone').click()
  await breath(page)
  await stopHere(page)
  await page.getByRole('link', { name: 'Bones' }).click()
  await expect(page.locator('.box-count')).toContainText('0 of 12 bones')
  await expect(page.getByText('1 full kennel')).toBeVisible()
  await expect(page.getByText('A new kennel. All your bones are safe.')).toBeVisible()
})

for (const [bones, mine, words] of [
  [0, 0, '1 more bone until the bow tie.'],
  [8, 4, '3 more bones until the woolly scarf.'],
  [21, 4, '3 more bones until the flower crown.'],
  [60, 5, 'He has everything a puppy could wish for.'],
] as const)
  test(`with ${bones} bones the wardrobe is the first thing on their page, and shows what they are good for`, async ({ page }) => {
    await demo(page, 'bones', (s) => ({ ...s, bones }))
    await expect(closet(page)).toContainText(words)
    await expect(page.locator('.hung')).toHaveCount(5)
    await expect(page.locator('.hung:not([data-later])')).toHaveCount(mine)
    // Right under the title, before the bones, and nobody has to scroll for anything on this phone.
    const [line, card, box] = await Promise.all(['.sub', '.closet', '.box'].map((q) => page.locator(`.screen:not(.ghost) ${q}`).evaluate((el) => el.getBoundingClientRect())))
    expect(card.top - line.bottom).toBeLessThan(32)
    expect(card.bottom).toBeLessThan(box.top)
    expect(card.height).toBeGreaterThan(120)
    expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBe(0)
  })

test('the whole card opens the wardrobe, from the keyboard too, and the place is kept', async ({ page }) => {
  await demo(page, 'bones')
  await page.locator('.rail').click()
  const inside = page.getByRole('dialog', { name: 'Biscuit’s wardrobe' })
  await expect(inside).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(inside).toHaveCount(0)
  await closet(page).focus()
  await breath(page)
  await page.keyboard.press('Enter')
  await expect(inside).toBeVisible()
})

test('the wardrobe: what is still to come can be tried on, but only in the mirror', async ({ page, browserName }) => {
  await demo(page, 'bones', (s) => ({ ...s, bones: 12 }))
  await closet(page).click()
  const thing = (name: string) => page.locator('.wear button', { hasText: name })
  const mirror = page.locator('.mirror .biscuit')
  const he = page.locator('.w-actor').nth(1).locator('.biscuit')
  await expect(page.locator('.wear button')).toHaveCount(15)
  expect(await page.locator('.wear .biscuit').evaluateAll((all) => all.filter((el) => !el.querySelector('[class^="g-"]')).map((el) => (el as SVGElement).dataset.wears))).toEqual([])

  const moves = (where: string) => page.evaluate((q) => document.getAnimations().filter((a) => (a.effect as KeyframeEffect).target?.closest(q)).length, where)
  await expect.poll(() => moves('.mirror')).toBeGreaterThan(0)
  await expect.poll(() => moves('.wear .biscuit')).toBe(0)

  await thing('Woolly scarf').click()
  await expect(thing('Woolly scarf')).toContainText('Wearing it')
  await expect(mirror).toHaveAttribute('data-wears', 'scarf')
  await expect(he).toHaveAttribute('data-wears', 'scarf')

  await thing('Hero cape').click()
  await expect(mirror).toHaveAttribute('data-wears', 'cape')
  // The list is long. The mirror stays in view.
  await expect(mirror).toBeInViewport({ ratio: 0.99 })
  await expect(page.getByText('Just trying it on. Yours in 38 more bones.')).toBeAttached()
  await expect(thing('Hero cape')).toContainText('At 50 bones')
  // With the keyboard, the ring around the next thing is the same as everywhere. Safari skips buttons with Tab unless a setting is on.
  if (browserName !== 'webkit') {
    await page.keyboard.press('Shift+Tab')
    await expect(thing('Crown').last()).toBeFocused()
    await expect(thing('Crown').last()).toHaveCSS('outline-style', 'solid')
  }
  await expect(he).toHaveAttribute('data-wears', 'scarf')
  expect((await saved(page, DEMO)).wears).toBe('scarf')

  // Back to his own scarf, and then without it.
  await thing('Woolly scarf').click()
  await expect(mirror).toHaveAttribute('data-wears', 'scarf')
  expect((await saved(page, DEMO)).wears).toBe('scarf')
  await breath(page)
  await thing('Woolly scarf').click()
  await expect(mirror).not.toHaveAttribute('data-wears')
  expect((await saved(page, DEMO)).wears).toBe(null)
})

test('looking back tells only what happened', async ({ page }) => {
  await demo(page, 'back')
  await expect(page.locator('.week')).toContainText('starts')
  await expect(page.locator('.days li').first()).toContainText('Yesterday')
  await expect(page.locator('.screen')).not.toContainText(/overdue|missed|streak|\b0 /i)
})

test('settings: sounds, a copy that comes back, and starting over', async ({ page }) => {
  await real(page, 'settings', (s) => ({ ...s, bones: 5, note: 'mine' }))
  const sounds = page.getByRole('switch', { name: /Sounds/ })
  await sounds.click()
  await expect(sounds).toHaveAttribute('aria-checked', 'false')
  const [file] = await Promise.all([page.waitForEvent('download'), button(page, /Save a copy/).click()])
  const path = await file.path()

  await button(page, /Start over/).click()
  await page.getByRole('dialog', { name: 'Start over?' }).getByRole('button', { name: 'Start over' }).click()
  await expect(page.locator('.name')).toBeVisible()
  expect(await saved(page)).toMatchObject({ bones: 0, note: '', met: false })

  await page.goto('/#/settings')
  await page.locator('input[type=file]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') })
  await expect(page.getByText('That file isn’t a Nudgeling copy.')).toBeVisible()
  await page.locator('input[type=file]').setInputFiles(path)
  await expect(page.getByText('Your copy is back')).toBeVisible()
  expect(await saved(page)).toMatchObject({ bones: 5, note: 'mine', sounds: false })
})

test('a double tap never reaches what has just come up under the finger', async ({ page }) => {
  await demo(page, 'tools')
  const before = await saved(page, DEMO)
  await twice(page, page.locator('.tile', { hasText: 'No streak guilt' }))
  await expect(title(page)).toHaveText('Tiny habits')
  await page.waitForTimeout(400)
  expect((await saved(page, DEMO)).habits, 'no habit is ticked').toEqual(before.habits)
  // What opens over the page stays open.
  await twice(page, button(page, 'Edit'))
  await expect(page.getByRole('dialog')).toBeVisible()

  await page.goto('/?demo#/dump')
  const parked = before.thoughts.length
  expect(parked).toBeGreaterThan(1)
  await twice(page, page.getByRole('button', { name: /^Let go of/ }).first())
  await expect.poll(async () => (await saved(page, DEMO)).thoughts.length).toBe(parked - 1)
  await page.waitForTimeout(400)
  expect((await saved(page, DEMO)).thoughts.length, 'only one thought is gone').toBe(parked - 1)

  await page.evaluate(() => (location.hash = '#/today'))
  await expect(title(page)).toHaveText('Three bones today')
  await breath(page)
  await twice(page, page.locator('.task-main').last())
  await expect(title(page)).toHaveText('Just 2 minutes')
  await page.waitForTimeout(400)
  await expect(title(page)).toHaveText('Just 2 minutes')
})

test('the same button may be tapped as often as somebody likes, and a tap beside it is no tap', async ({ page }) => {
  await demo(page, 'today')
  const circle = page.getByRole('checkbox', { checked: false }).first()
  const name = await circle.getAttribute('aria-label')
  await page.waitForTimeout(900)
  // On and off again, as with any other box.
  await twice(page, circle)
  await expect(page.getByRole('checkbox', { name: name! })).not.toBeChecked()
  expect((await saved(page, DEMO)).tasks.every((t) => !t.done)).toBe(true)
  await breath(page)

  const b = (await page.locator('.task-main').first().boundingBox())!
  await page.mouse.click(b.x + 60, b.y - 9)
  await page.mouse.click(b.x + 60, b.y + 6)
  await expect(title(page)).toHaveText('Just 2 minutes')
})
