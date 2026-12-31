import type { Page } from '@playwright/test'
import { breath, button, expect, real, saved, stopHere, test, title } from './app.ts'

const on = <T extends object>(s: T) => ({ ...s, ai: 'on' as const, aiBy: 'claude' as const })
const ONE = { id: 'a', title: 'Read chapter 4', note: '', steps: ['Open the book', 'Read a page'], at: 0, done: null, by: null, rests: null, moment: null, fine: false, looks: null, spot: '' }

test('an AI is asked only after a clear yes', async ({ page }) => {
  let sent = 0
  page.on('request', (r) => r.method() === 'POST' && r.url().includes('/api/') && sent++)
  await real(page, 'empty')
  await page.getByLabel('What’s in there?').fill('history essay for thursday, call mum, my room is a mess, I never answered Sam')
  await button(page, 'Sort it for me').click()
  const ask = page.getByRole('dialog', { name: 'Shall Claude help?' })
  await expect(ask).toContainText('sent to Anthropic')
  expect(sent).toBe(0)
  await ask.getByRole('button', { name: 'I’m 18 or older, turn it on' }).click()
  await expect(title(page)).toHaveText('Look, it’s smaller now')
  await expect(page.getByText('Sorted by Claude, an AI.')).toBeVisible()
  expect(sent).toBe(1)

  await page.locator('.found-one', { hasText: 'Tidy the room' }).click()
  await button(page, 'Put these in my day').click()
  await expect(page.locator('.task')).toHaveCount(2)
  await expect(page.locator('.task').first()).toContainText('About the harbour')
  const s = await saved(page)
  expect([s.ai, s.aiBy]).toEqual(['on', 'claude'])
  expect(s.tasks[0].steps[0]).toBe('Open a document and type the title')
  expect(s.thoughts.map((x) => x.text)).toEqual(['I never answered Sam'])
})

test('a no is a no: the phone sorts it, and nothing is sent, now or later', async ({ page }) => {
  let sent = 0
  page.on('request', (r) => r.method() === 'POST' && sent++)
  await real(page, 'empty')
  const head = page.getByLabel('What’s in there?')
  await head.fill('finish my essay by friday, call mum')
  await button(page, 'Sort it for me').click()
  await button(page, 'Keep it on my phone').click()
  await expect(page.getByText('Sorted on your phone.')).toBeVisible()
  await expect(page.locator('.found-one')).toHaveCount(2)
  await button(page, 'Back to my words').click()
  await expect(head).toHaveValue('finish my essay by friday, call mum')
  await button(page, 'Sort it for me').click()
  await expect(page.locator('.found-one')).toHaveCount(2)
  expect(sent).toBe(0)
})

for (const trouble of ['declined', 'cut', 'shape', 'nonsense', 'busy', 'broken'])
  test(`when the AI is ${trouble}, the phone takes over`, async ({ page }) => {
    await real(page, 'empty', on)
    await page.getByLabel('What’s in there?').fill(`call mum, buy milk, test-${trouble}`)
    await button(page, 'Sort it for me').click()
    await expect(title(page)).toHaveText('Look, it’s smaller now')
    await expect(page.getByText('Sorted on your phone.')).toBeVisible()
    await expect(page.locator('.found-one').first()).toContainText('Call mum')
  })

test('at one in the morning it is still tonight, for the AI too', async ({ page }) => {
  let body: Record<string, string> = {}
  page.on('request', (r) => r.method() === 'POST' && (body = r.postDataJSON()))
  await page.clock.setFixedTime(new Date('2027-01-01T01:00:00'))
  await real(page, 'empty', on)
  await page.getByLabel('What’s in there?').fill('history essay for tomorrow')
  await button(page, 'Sort it for me').click()
  await expect(title(page)).toHaveText('Look, it’s smaller now')
  expect(body.today).toBe('2026-12-31')
})

test('a slow answer shows that Biscuit is busy, and leaving is fine', async ({ page }) => {
  await real(page, 'empty', on)
  await page.getByLabel('What’s in there?').fill('call mum, test-slow')
  await button(page, 'Sort it for me').click()
  await expect(button(page, 'Biscuit is sniffing through it…')).toBeDisabled()
  await page.getByRole('link', { name: 'Safe' }).click()
  await expect(title(page)).toHaveText('Safe Corner')
  await page.waitForTimeout(2800)
  await expect(title(page)).toHaveText('Safe Corner')
})

test('when it takes long, nobody has to wait', async ({ page }) => {
  await page.route('**/api/biscuit', async (r) => {
    if (r.request().method() === 'GET') return r.fulfill({ json: { ready: true, by: 'claude' } })
    await new Promise((done) => setTimeout(done, 12_000))
    await r.abort().catch(() => {})
  })
  await real(page, 'empty', on)
  await page.getByLabel('What’s in there?').fill('call mum, buy milk')
  await button(page, 'Sort it for me').click()
  await button(page, 'Don’t wait, sort it here').click({ timeout: 8000 })
  await expect(page.getByText('Sorted on your phone.')).toBeVisible()
  await expect(page.locator('.found-one')).toHaveCount(2)
})

test('a reason can still be tapped while the AI thinks, and a late answer changes nothing', async ({ page }) => {
  await real(page, 'stuck/a', (s) => on({ ...s, tasks: [ONE] }))
  await page.getByLabel('Or in your own words').fill('test-slow')
  await button(page, 'Tell Biscuit').click()
  await expect(button(page, 'Biscuit is thinking…')).toBeDisabled()
  await page.getByText('It’s so boring').click()
  await expect(title(page)).toHaveText('Boring is allowed')
  await page.waitForTimeout(2900)
  await expect(title(page)).toHaveText('Boring is allowed')
  await expect(page.getByText('From Claude')).toHaveCount(0)
})

test('a photo of a worksheet goes along, made small first', async ({ page }) => {
  let body: { photo?: { type: string; data: string } } = {}
  page.on('request', (r) => r.method() === 'POST' && (body = r.postDataJSON()))
  await real(page, 'empty', on)
  // A real picture, drawn here: 3000 x 2000.
  const big = await page.evaluate(() => {
    const c = Object.assign(document.createElement('canvas'), { width: 3000, height: 2000 })
    const g = c.getContext('2d')!
    g.fillStyle = '#fff'
    g.fillRect(0, 0, 3000, 2000)
    g.fillStyle = '#222'
    g.font = '90px serif'
    for (let i = 0; i < 12; i++) g.fillText(`Question ${i + 1}: explain in your own words`, 100, 160 + i * 150)
    return c.toDataURL('image/png').split(',')[1]
  })
  await page.locator('input[type=file]').setInputFiles({ name: 'sheet.png', mimeType: 'image/png', buffer: Buffer.from(big, 'base64') })
  await expect(page.getByAltText('Your photo')).toBeVisible()
  await button(page, 'Sort it for me').click()
  await expect(title(page)).toHaveText('Look, it’s smaller now')
  expect(body.photo!.type).toBe('image/jpeg')
  expect(body.photo!.data.length).toBeLessThan(700_000)
})

test('in your own words: the AI understands what is in the way', async ({ page }) => {
  await real(page, 'today', (s) => on({ ...s, tasks: [{ id: 'a', title: 'History essay', note: '', steps: ['Open the file'], at: 0, done: null, by: null, rests: null, moment: null, fine: false, looks: null, spot: '' }] }))
  await page.locator('.task-main').click()
  await button(page, 'I’m stuck').click()
  await page.getByLabel('Or in your own words').fill('I keep thinking it will be terrible')
  await button(page, 'Tell Biscuit').click()
  await expect(title(page)).toHaveText('Make it bad on purpose')
  await expect(page.getByText('It matters to you, and that makes the first line feel dangerous.')).toBeVisible()
  await expect(page.getByText('From Claude, an AI. It can be wrong.')).toBeVisible()
  await breath(page)
  await button(page, 'Start and fetch a bone').click()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Write one bad sentence on purpose')
  expect((await saved(page)).tasks[0].steps).toEqual(['Write a second one', 'Circle a word you like', 'Open the file'])
})


test('smaller steps that fit this very task, and the old ones wait behind them', async ({ page }) => {
  let body: Record<string, string> = {}
  page.on('request', (r) => r.method() === 'POST' && (body = r.postDataJSON()))
  await real(page, 'start/a', (s) => on({ ...s, tasks: [ONE] }))
  const step = page.getByRole('heading', { level: 2 })
  await expect(step).toHaveText('Open the book')
  await button(page, 'Smaller, please').click()
  await expect(step).toHaveText('Put the book on the desk')
  await expect(page.getByText('From Claude, an AI. It can be wrong.')).toBeVisible()
  // Only this one task was sent, and the step that was too much.
  expect(body).toEqual({ ask: 'steps', by: 'claude', text: 'Read chapter 4', note: '', tried: 'Open the book' })
  // Looking changes nothing. Starting does.
  expect((await saved(page)).tasks[0].steps).toEqual(['Open the book', 'Read a page'])
  await button(page, 'Start and fetch a bone').click()
  await expect(title(page)).toHaveText('You’re doing it')
  expect((await saved(page)).tasks[0].steps).toEqual(['Put the book on the desk', 'Open it anywhere', 'Read one line aloud', 'Mark the next line', 'Open the book', 'Read a page'])
  await page.waitForTimeout(500)
  await button(page, 'Did it').click()
  await expect(step).toHaveText('Open it anywhere')
})

test('a very quick tap waits a moment for the server, instead of missing the AI', async ({ page }) => {
  await page.route('**/api/biscuit', async (r) => {
    if (r.request().method() === 'GET') await new Promise((done) => setTimeout(done, 900))
    await r.fallback()
  })
  await real(page, 'start/a', (s) => on({ ...s, tasks: [ONE] }))
  await button(page, 'Smaller, please').click()
  await expect(button(page, 'Thinking…')).toBeDisabled()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Put the book on the desk')
})

test('without the AI the phone finds a smaller step, and sends nothing', async ({ page }) => {
  let sent = 0
  page.on('request', (r) => r.method() === 'POST' && sent++)
  await real(page, 'start/a', (s) => ({ ...s, tasks: [ONE] }))
  await button(page, 'Smaller, please').click()
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Sit down where you would do it')
  expect(sent).toBe(0)
})

for (const trouble of ['declined', 'broken', 'nonsense'])
  test(`a smaller step comes from the phone when the AI is ${trouble}`, async ({ page }) => {
    await real(page, 'start/a', (s) => on({ ...s, tasks: [{ ...ONE, title: `Read test-${trouble}` }] }))
    await button(page, 'Smaller, please').click()
    await expect(page.getByRole('heading', { level: 2 })).toHaveText('Sit down where you would do it')
    await expect(page.getByText('From Claude')).toHaveCount(0)
  })

test('nobody has to wait: starting while the AI still thinks keeps the step on the card', async ({ page }) => {
  await real(page, 'start/a', (s) => on({ ...s, tasks: [{ ...ONE, title: 'Read test-slow' }] }))
  // With the keyboard: the focus stays where it is while the AI thinks. (Safari never focuses a button on a click.)
  await button(page, 'Smaller, please').focus()
  await page.keyboard.press('Enter')
  await expect(button(page, 'Thinking…')).toBeDisabled()
  await expect(button(page, 'Thinking…')).toBeFocused()
  await button(page, 'Start and fetch a bone').click()
  await expect(title(page)).toHaveText('You’re doing it')
  await page.waitForTimeout(2900)
  await expect(page.getByRole('heading', { level: 2 })).toHaveText('Open the book')
  expect((await saved(page)).tasks[0].steps).toEqual(['Open the book', 'Read a page'])
})

for (const before of ['new', 'off'] as const)
  test(`“Make it tiny” offers the AI on the spot, with a switch (${before})`, async ({ page }) => {
    let sent = 0
    page.on('request', (r) => r.method() === 'POST' && r.url().includes('/api/') && sent++)
    await real(page, 'tools', (s) => ({ ...s, ai: before, tasks: [ONE] }))
    await page.locator('.tile', { hasText: 'Make it tiny' }).click()
    const step = page.getByRole('heading', { level: 2 })
    const help = page.getByRole('switch', { name: /Help from an AI/ })
    await expect(step).toHaveText('Sit down where you would do it')
    await expect(help).toHaveAttribute('aria-checked', 'false')
    // First it is said what is sent. A look at that changes nothing.
    await help.click()
    const ask = page.getByRole('dialog', { name: 'Shall Claude help?' })
    await expect(ask).toContainText('sent to Anthropic')
    await page.keyboard.press('Escape')
    await expect(ask).toHaveCount(0)
    await expect(help).toHaveAttribute('aria-checked', 'false')
    expect([(await saved(page)).ai, sent]).toEqual([before, 0])
    // Turned on, it helps at once, and nobody was sent to another page.
    await help.click()
    await ask.getByRole('button', { name: 'I’m 18 or older, turn it on' }).click()
    await expect(step).toHaveText('Put the book on the desk')
    await expect(help).toHaveAttribute('aria-checked', 'true')
    await expect(help).toContainText('From Claude, an AI. It can be wrong.')
    await expect(page).toHaveURL(/#\/start\/a~tiny$/)
    expect([(await saved(page)).ai, sent]).toEqual(['on', 1])
    // And off again, right there.
    await breath(page)
    await help.click()
    await expect(help).toHaveAttribute('aria-checked', 'false')
    await expect(step).toHaveText('Sit down where you would do it')
    expect((await saved(page)).ai).toBe('off')
  })

test('whoever has the AI already, or no way to reach it, sees no switch at “Make it tiny”', async ({ page }) => {
  await real(page, 'start/a~tiny', (s) => on({ ...s, tasks: [ONE] }))
  await button(page, 'Smaller, please').click()
  await expect(page.getByText('From Claude, an AI. It can be wrong.')).toBeVisible()
  await expect(page.getByRole('switch')).toHaveCount(0)
  await page.route('**/api/biscuit', (r) => r.fulfill({ status: 500, body: '' }))
  await page.evaluate(() => localStorage.setItem('nudgeling2', JSON.stringify({ ...JSON.parse(localStorage.getItem('nudgeling2')!), ai: 'new' })))
  await page.reload()
  await expect(button(page, 'Smaller, please')).toBeVisible()
  await page.waitForTimeout(1500)
  await expect(page.getByRole('switch')).toHaveCount(0)
})

/* The note after minutes at “Make it tiny”. The clock jumps, as after some time in a pocket. */
const MINUTE = 60_000
const tiny = async (page: Page) => {
  await page.locator('.tile', { hasText: 'Make it tiny' }).click()
  await expect(button(page, 'Smaller, please')).toBeVisible()
}

for (const before of ['new', 'off'] as const)
  test(`after more than four minutes at “Make it tiny” a note offers the AI, until it was on once (${before})`, async ({ page }) => {
    let sent = 0
    page.on('request', (r) => r.method() === 'POST' && r.url().includes('/api/') && sent++)
    await page.clock.install()
    await real(page, 'tools', (s) => ({ ...s, ai: before, tasks: [ONE] }))
    const note = page.locator('.ai-note')
    const step = page.locator('.step h2')
    const help = page.getByRole('switch', { name: /Help from an AI/ })
    await tiny(page)
    await expect(help).toBeVisible()
    await page.clock.fastForward(4 * MINUTE)
    await expect(note).toHaveCount(0)
    await page.clock.fastForward(35_000)
    await expect(note).toContainText('Claude can find a tiny step for exactly this task.')
    // "Later": then it is quiet for this time, and the keyboard is not lost.
    await button(page, 'Later').focus()
    await page.keyboard.press('Enter')
    await expect(note).toHaveCount(0)
    await expect(title(page)).toBeFocused()
    await page.clock.fastForward(15 * MINUTE)
    await expect(note).toHaveCount(0)
    expect([(await saved(page)).ai, sent]).toEqual([before, 0])

    // The next time it is hard, it comes again.
    await button(page, 'Not now, that is okay').click()
    await expect(title(page)).toHaveText('Toolbox')
    await page.clock.fastForward(5 * MINUTE)
    await tiny(page)
    await page.clock.fastForward(4 * MINUTE)
    await expect(note).toHaveCount(0)
    await page.clock.fastForward(35_000)
    await button(page, 'Turn it on').click()
    // Before anything is sent, everybody is told what. A look at that changes nothing.
    const ask = page.getByRole('dialog', { name: 'Shall Claude help?' })
    await expect(ask).toContainText('sent to Anthropic')
    await expect(note).toHaveCount(0)
    expect(sent).toBe(0)
    await page.keyboard.press('Escape')
    await expect(ask).toHaveCount(0)
    await expect(help).toBeFocused()
    await help.click()
    await ask.getByRole('button', { name: 'I’m 18 or older, turn it on' }).click()
    await expect(step).toHaveText('Put the book on the desk')
    expect([(await saved(page)).ai, (await saved(page)).aiTried, sent]).toEqual(['on', true, 1])

    // It was on once. Even when it is off again, no note comes any more.
    await breath(page)
    await help.click()
    await expect(help).toHaveAttribute('aria-checked', 'false')
    await page.clock.fastForward(15 * MINUTE)
    await expect(note).toHaveCount(0)
    await page.reload()
    await expect(help).toBeVisible()
    await page.clock.fastForward(15 * MINUTE)
    await expect(note).toHaveCount(0)
  })

test('a yes to the note helps at once', async ({ page }) => {
  await page.clock.install()
  await real(page, 'start/a~tiny', (s) => ({ ...s, tasks: [ONE] }))
  await expect(page.getByRole('switch', { name: /Help from an AI/ })).toBeVisible()
  await page.clock.runFor(4 * MINUTE + 35_000)
  await button(page, 'Turn it on').click()
  await page.getByRole('dialog').getByRole('button', { name: 'I’m 18 or older, turn it on' }).click()
  await expect(page.locator('.step h2')).toHaveText('Put the book on the desk')
  await expect(page.locator('.ai-note')).toHaveCount(0)
  await expect(page).toHaveURL(/#\/start\/a~tiny$/)
})

test('a look at another page does not start the minutes again, but a start does', async ({ page }) => {
  await page.clock.install()
  await real(page, 'tools', (s) => ({ ...s, tasks: [ONE] }))
  const note = page.locator('.ai-note')
  await tiny(page)
  await expect(page.getByRole('switch', { name: /Help from an AI/ })).toBeVisible()
  await page.clock.fastForward(3 * MINUTE)
  await button(page, 'I’m stuck').click()
  await expect(title(page)).toHaveText('What’s in the way?')
  await page.clock.fastForward(3 * MINUTE)
  await expect(note).toHaveCount(0)
  await page.goBack()
  await expect(button(page, 'Smaller, please')).toBeVisible()
  await page.clock.fastForward(MINUTE)
  await expect(note).toHaveCount(0)
  await page.clock.fastForward(35_000)
  await expect(note).toBeVisible()
  // Not answered, and it does not have to be: whoever starts needs no help with starting.
  await button(page, 'Start and fetch a bone').click()
  await expect(title(page)).toHaveText('You’re doing it')
  await expect(note).toHaveCount(0)
  await breath(page)
  await stopHere(page)
  await page.getByRole('link', { name: 'Tools' }).click()
  await tiny(page)
  await page.clock.fastForward(4 * MINUTE)
  await expect(note).toHaveCount(0)
})

for (const [who, how] of [
  ['has the AI on', on],
  ['had it on before', <T extends object>(s: T) => ({ ...s, ai: 'off' as const, aiTried: true })],
  ['wants no hints', <T extends object>(s: T) => ({ ...s, hints: false })],
] as const)
  test(`no note for somebody who ${who}`, async ({ page }) => {
    await page.clock.install()
    await real(page, 'start/a~tiny', (s) => how({ ...s, tasks: [ONE] }))
    await expect(button(page, 'Smaller, please')).toBeVisible()
    await page.waitForTimeout(600)
    await page.clock.fastForward(12 * MINUTE)
    await expect(page.locator('.ai-note')).toHaveCount(0)
  })

test('it can be turned off again in the settings', async ({ page }) => {
  await real(page, 'settings', on)
  const help = page.getByRole('switch', { name: /Help from an AI/ })
  await expect(help).toHaveAttribute('aria-checked', 'true')
  await help.click()
  expect((await saved(page)).ai).toBe('off')
  await help.click()
  await expect(page.getByRole('dialog', { name: 'Shall Claude help?' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(help).toHaveAttribute('aria-checked', 'false')
})

test('with Groq the app names Groq, and a yes for Claude does not count for it', async ({ page }) => {
  const sent: Record<string, unknown>[] = []
  await page.route('**/api/biscuit', (r) => {
    if (r.request().method() === 'GET') return r.fulfill({ json: { ready: true, by: 'groq' } })
    sent.push(r.request().postDataJSON())
    return r.fulfill({ json: { care: false, tasks: [{ title: 'Call mum', step: 'Find her name in your phone', note: '', due: null }], thoughts: [], say: 'One small call.' } })
  })
  await real(page, 'empty', on)
  await expect(page.getByText('Nothing is sent before you say so.')).toBeVisible()
  await page.getByLabel('What’s in there?').fill('call mum')
  await button(page, 'Sort it for me').click()
  const ask = page.getByRole('dialog', { name: 'Shall an AI help?' })
  await expect(ask).toContainText('sent to Groq')
  await expect(ask).not.toContainText('Claude')
  expect(sent).toHaveLength(0)
  await ask.getByRole('button', { name: 'I’m 18 or older, turn it on' }).click()
  await expect(page.getByText('Sorted by an AI at Groq. It can be wrong')).toBeVisible()
  expect(sent.map((x) => x.by)).toEqual(['groq'])
  expect((await saved(page)).aiBy).toBe('groq')
})

test('after a no, the settings still offer the AI, also when the page is opened again', async ({ page }) => {
  await real(page, 'settings', (s) => ({ ...s, ai: 'off' }))
  const ai = page.getByRole('switch', { name: 'Help from an AI' })
  await expect(ai).toHaveAttribute('aria-checked', 'false')
  await ai.click()
  await button(page, 'I’m 18 or older, turn it on').click()
  await expect(ai).toHaveAttribute('aria-checked', 'true')
  expect((await saved(page)).ai).toBe('on')
})

test('an AI that was away for a moment comes back by itself, or with a tap', async ({ page }) => {
  let away = true
  await page.clock.install()
  await page.route('**/api/biscuit', (r) => (away ? r.fulfill({ status: 500, body: '' }) : r.fallback()))
  await real(page, 'settings')
  const ai = page.getByRole('switch', { name: 'Help from an AI' })
  const again = page.getByRole('button', { name: 'Help from an AI' })
  await page.clock.runFor(1000)
  await expect(again).toContainText('Not reachable right now. Tap to try again.')
  await again.click()
  await expect(again).toContainText('One moment')
  await page.clock.runFor(2000)
  await expect(again).toContainText('Not reachable right now.')
  // Nobody touches anything: after a few seconds the switch is there.
  away = false
  await page.clock.runFor(11_000)
  await expect(ai).toHaveAttribute('aria-checked', 'false')
  await ai.click()
  await button(page, 'I’m 18 or older, turn it on').click()
  await expect(ai).toHaveAttribute('aria-checked', 'true')
})

test('one short fault of the server is not even noticed', async ({ page }) => {
  let asked = 0
  await page.route('**/api/biscuit', (r) => (asked++ ? r.fallback() : r.fulfill({ status: 500, body: '' })))
  await real(page, 'settings')
  await expect(page.getByRole('switch', { name: 'Help from an AI' })).toBeVisible()
  expect(asked).toBe(2)
})
