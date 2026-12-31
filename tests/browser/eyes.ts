import type { Page } from '@playwright/test'
import type { State } from '../../frontend/src/app/state.ts'
import { button, play, title, today } from './app.ts'

/** Looks at a page the way a careful person would: is anything cut off, covered, or hard to read? */
export const SCREENS = ['door', 'energy', 'today', 'start', 'stuck', 'empty', 'task/new', 'bones', 'back', 'safe', 'tools', 'music', 'focus', 'dump', 'habits', 'breathe', 'buddy', 'pick', 'welcome', 'settings', 'hello', 'get']

export async function to(page: Page, name: string) {
  await page.evaluate((n) => {
    const s = JSON.parse(localStorage.getItem('nudgeling2.demo')!)
    location.hash = n === 'start' ? `#/start/${s.tasks[0].id}` : n === 'stuck' ? `#/stuck/${s.tasks[0].id}` : `#/${n}`
  }, name)
  await page.waitForTimeout(90)
}

/** Runs in the page: whatever is cut off, pushed out or lying on top of something else. */
function wrong(): string[] {
  const out: string[] = []
  const sheet = document.querySelector('dialog[open]')
  const root = sheet ?? document.querySelector('.screen:not(.ghost)')!
  const W = document.documentElement.clientWidth
  if (document.documentElement.scrollWidth > W) out.push(`scrolls sideways: ${document.documentElement.scrollWidth} in ${W}`)
  const seen = (el: Element) => {
    const s = getComputedStyle(el)
    const b = el.getBoundingClientRect()
    return s.visibility !== 'hidden' && s.display !== 'none' && b.width > 1 && b.height > 1 && !el.closest('.sr, [aria-hidden="true"]')
  }
  const say = (el: Element) => `<${el.className || el.tagName}> ${(el.textContent || (el as HTMLInputElement).placeholder || '').trim().slice(0, 30)}`
  const controls = [...root.querySelectorAll('button, a, input, textarea, [role="slider"]')].filter(seen)
  // The words themselves, not the boxes around them.
  const words = [...root.querySelectorAll('h1, h2, p, b, span, label, li')].filter((el) => seen(el) && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()))
  const box = (el: Element) => {
    if (controls.includes(el)) return el.getBoundingClientRect()
    const r = document.createRange()
    r.selectNodeContents(el)
    return r.getBoundingClientRect()
  }
  const edge = sheet?.getBoundingClientRect() ?? { left: 0, right: W }
  for (const el of [...controls, ...words]) {
    const b = box(el)
    if (b.left < edge.left - 0.5 || b.right > edge.right + 0.5) out.push(`out at the side: ${say(el)}`)
    // A line to type in may hold more than it shows.
    if (el.tagName !== 'INPUT' && el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflowX !== 'visible') out.push(`cut: ${say(el)}`)
  }
  const all = [...new Set([...controls, ...words])]
  for (let i = 0; i < all.length; i++)
    for (let j = i + 1; j < all.length; j++) {
      if (all[i].contains(all[j]) || all[j].contains(all[i])) continue
      // "Show" stands inside its field, which keeps that place free.
      if (all[j].className === 'field-eye' && all[i].parentElement === all[j].parentElement) continue
      // A note from above may cover the title until it is answered, and nothing else.
      if (!all[i].closest('.ai-note') !== !all[j].closest('.ai-note') && [all[i], all[j]].some((el) => el.closest('.head'))) continue
      const a = box(all[i])
      const b = box(all[j])
      const x = Math.min(a.right, b.right) - Math.max(a.left, b.left)
      const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
      if (x > 3 && y > 5) out.push(`${say(all[i])} lies on ${say(all[j])}`)
    }
  // Biscuit never sits on words or buttons: his body, without the soft edges of ears and tail.
  const dog = document.querySelector('.w-actor:not(.away) .b-all')?.getBoundingClientRect()
  const actor = document.querySelectorAll('.w-actor')[1] as HTMLElement
  if (!sheet && dog && actor.style.opacity !== '0') {
    const d = { left: dog.left + dog.width * 0.24, right: dog.right - dog.width * 0.24, top: dog.top + dog.height * 0.14, bottom: dog.bottom - 2 }
    for (const el of all) {
      const b = box(el)
      if (Math.min(d.right, b.right) - Math.max(d.left, b.left) > 2 && Math.min(d.bottom, b.bottom) - Math.max(d.top, b.top) > 3) out.push(`Biscuit sits on ${say(el)}`)
    }
    // On wide windows the page lies over the picture. All of him is beside it, ears and tail as well.
    if (document.querySelector('.world[data-wide]:not([data-scene="door"])') && dog.left < root.getBoundingClientRect().right - 1) out.push(`Biscuit stands behind the page: ${Math.round(root.getBoundingClientRect().right - dog.left)} px`)
  }
  // The arrow and the button of the settings have their own places.
  for (const own of ['.arrow button', '.menu']) {
    const it = document.querySelector(own)!
    if (sheet || !seen(it)) continue
    const m = it.getBoundingClientRect()
    if (m.left < 0) out.push(`${own} is out at the side`)
    for (const el of [...all, ...document.querySelectorAll('.arrow button, .menu, .demo button, .nav, .brand')].filter((el) => el !== it && seen(el))) {
      const b = box(el)
      if (Math.min(m.right, b.right) - Math.max(m.left, b.left) > 2 && Math.min(m.bottom, b.bottom) - Math.max(m.top, b.top) > 2) out.push(`${own} lies on ${say(el)}`)
    }
  }
  // At the very end, the last button is clear of the navigation and of the edge.
  const pane = sheet ? [sheet, ...sheet.querySelectorAll('*')].find((el) => el.scrollHeight > el.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(el).overflowY)) : null
  if (sheet) pane?.scrollTo(0, 1e6)
  else scrollTo(0, 1e6)
  const nav = sheet ? null : document.querySelector('.nav:not([data-off])')?.getBoundingClientRect()
  const floor = nav && nav.top > innerHeight / 2 ? nav.top : innerHeight
  for (const el of controls) if (el.getBoundingClientRect().bottom > floor + 1) out.push(`hidden below: ${say(el)}`)
  const brand = sheet ? null : document.querySelector('.brand:not([data-off])')?.getBoundingClientRect()
  if (brand?.width) for (const el of all) if (box(el).top < brand.bottom - 14 && box(el).left < brand.right && box(el).bottom > brand.top + 14) out.push(`runs through the name: ${say(el)}`)
  if (sheet) pane?.scrollTo(0, 0)
  else scrollTo(0, 0)
  if (nav && nav.top < innerHeight / 2) for (const el of all) if (box(el).top < nav.bottom && box(el).right > nav.left) out.push(`under the navigation: ${say(el)}`)
  return [...new Set(out)]
}

/** What is still wrong once everything has come to rest. */
export async function calm(page: Page): Promise<string[]> {
  let found: string[] = []
  for (let i = 0; i < 8; i++) {
    found = await page.evaluate(wrong)
    if (found.length === 0) break
    await page.waitForTimeout(120)
  }
  return found
}

/** Colours hold still, so that they can be measured. Even less movement lets them fade (base.css): the doubled :root is stronger than that. */
export const hold = (page: Page) =>
  page.evaluate(() => {
    if (document.getElementById('hold')) return
    const on = ':root:root'
    document.head.append(Object.assign(document.createElement('style'), { id: 'hold', textContent: `${on}, ${on} *, ${on} ::before, ${on} ::after, ${on} ::backdrop { transition: none !important }` }))
  })

/** Words that hardly stand out from what is really painted behind them, sky, hills and drawings included. */
export async function faint(page: Page): Promise<string[]> {
  await hold(page)
  await page.waitForTimeout(30)
  const words = await page.evaluate(() => {
    const out: { text: string; color: string; large: boolean; alpha: number; x: number; y: number; w: number; h: number }[] = []
    const sheet = document.querySelector('.tour') ?? document.querySelector('dialog[open]')
    const add = (el: Element, text: string, s: CSSStyleDeclaration, b: DOMRect) => {
      if (b.width < 3 || b.height < 3 || b.left < 0 || b.top < 0 || b.right > innerWidth || b.bottom > innerHeight) return
      // Scrolled under the navigation, another layer, or an edge of the settings: nobody reads it there.
      const hill = el.closest('.side-list') && document.querySelector('.side-top')!.getBoundingClientRect().bottom
      if (hill && (b.top < hill || b.bottom > sheet!.getBoundingClientRect().bottom)) return
      const over = document.elementsFromPoint(b.left + b.width / 2, b.top + b.height / 2).find((x) => x.closest('.nav, .demo, .toast, .ai-note, dialog'))
      if (over && !over.closest('.nav, .demo, .toast, .ai-note, dialog')!.contains(el)) return
      let alpha = 1
      for (let p: Element | null = el; p; p = p.parentElement) alpha *= Number(getComputedStyle(p).opacity)
      const size = parseFloat(s.fontSize)
      if (alpha > 0.02) out.push({ text: text.trim().slice(0, 40), color: s.color, large: size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700), alpha, x: b.left, y: b.top, w: b.width, h: b.height })
    }
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const el = n.parentElement!
      if (!n.textContent!.trim() || el.closest('script, style, noscript, .sr, .ghost, :disabled, [data-off], svg') || (sheet && !sheet.contains(el))) continue
      const s = getComputedStyle(el)
      if (s.visibility === 'hidden') continue
      const r = document.createRange()
      r.selectNodeContents(n)
      for (const b of r.getClientRects()) add(el, n.textContent!, s, b)
    }
    for (const el of document.querySelectorAll<HTMLTextAreaElement>('.screen:not(.ghost) textarea, dialog[open] textarea')) {
      if (sheet && !sheet.contains(el)) continue
      const b = el.getBoundingClientRect()
      const first = new DOMRect(b.left + 16, b.top + 14, Math.min(120, b.width - 32), 20)
      add(el, el.value || el.placeholder, getComputedStyle(el, el.value ? undefined : '::placeholder'), first)
    }
    return out
  })
  const veil = await page.addStyleTag({ content: '*, ::placeholder { color: transparent !important; -webkit-text-fill-color: transparent !important; text-decoration-color: transparent !important; transition: none !important }' })
  const picture = (await page.screenshot({ scale: 'css' })).toString('base64')
  await veil.evaluate((el) => (el as Element).remove())
  return page.evaluate(
    async ({ words, picture }) => {
      const image = await createImageBitmap(new Blob([Uint8Array.from(atob(picture), (c) => c.charCodeAt(0))]))
      const c = new OffscreenCanvas(image.width, image.height).getContext('2d', { willReadFrequently: true })!
      c.drawImage(image, 0, 0)
      const shine = (rgb: ArrayLike<number>) => {
        const [r, g, b] = [0, 1, 2].map((i) => {
          const v = rgb[i] / 255
          return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
        })
        return 0.2126 * r + 0.7152 * g + 0.0722 * b
      }
      const out: string[] = []
      for (const w of words) {
        const ink = w.color.match(/[\d.]+/g)!.map(Number)
        const a = (ink[3] ?? 1) * w.alpha
        const px = c.getImageData(Math.round(w.x), Math.round(w.y), Math.max(1, Math.round(w.w)), Math.max(1, Math.round(w.h))).data
        const ratios: number[] = []
        for (let i = 0; i < px.length; i += 4 * 7) {
          const back = [px[i], px[i + 1], px[i + 2]]
          const front = back.map((v, j) => ink[j] * a + v * (1 - a))
          const [hi, lo] = [shine(back), shine(front)].sort((x, y) => y - x)
          ratios.push((hi + 0.05) / (lo + 0.05))
        }
        // A star or the tip of an ear behind a word is fine. A tenth of it is not.
        const ratio = ratios.sort((x, y) => x - y)[Math.floor(ratios.length * 0.1)]
        if (ratio < (w.large ? 3 : 4.5) - 0.05) out.push(`"${w.text}" stands out only ${ratio.toFixed(1)} to 1`)
      }
      return out
    },
    { words, picture },
  )
}

/* ---------- the moments between the screens ---------- */

type Moment = {
  name: string
  hash: string | ((s: State) => string)
  /** what is different from the sample day */
  change?: (s: State) => Partial<State>
  /** what is tapped to get there */
  tap?: (page: Page) => Promise<unknown>
}

const inMinutes = (n: number) => Date.now() + n * 60_000
const first = (s: State) => s.tasks[0]
const begun = (s: State, over: boolean) => ({ task: first(s).id, step: first(s).steps[0], day: today(), over, bone: true, why: null, looked: null, size: null })
const SPOT = 'Page 3, second paragraph'
const PILE = 'history essay due friday, call mum, clean my room, I never answered Sam, am I even good at this'

export const MOMENTS: Moment[] = [
  { name: 'two minutes running', hash: (s) => `start/${first(s).id}`, change: (s) => ({ bones: 40, timer: { kind: 'start', minutes: 2, endsAt: inMinutes(1.9), left: null }, start: begun(s, false) }) },
  { name: 'two minutes over', hash: (s) => `start/${first(s).id}`, change: (s) => ({ start: begun(s, true) }) },
  { name: 'make it tiny, with the AI on offer', hash: (s) => `start/${first(s).id}~tiny`, tap: (p) => p.getByRole('switch', { name: /Help from an AI/ }).waitFor() },
  {
    name: 'make it tiny, minutes later',
    hash: (s) => `start/${first(s).id}~tiny`,
    tap: async (p) => {
      await p.getByRole('switch', { name: /Help from an AI/ }).waitFor()
      await p.evaluate(() => {
        const real = Date.now
        Date.now = () => real() + 5 * 60_000
        setTimeout(() => (Date.now = real), 1500)
      })
      await button(p, 'Turn it on').waitFor()
    },
  },
  { name: 'it looks big', hash: (s) => `start/${first(s).id}`, change: (s) => ({ tasks: s.tasks.map((x, i) => (i ? x : { ...x, looks: 10 })) }) },
  { name: 'it looks big, with the AI on offer', hash: (s) => `start/${first(s).id}~tiny`, change: (s) => ({ tasks: s.tasks.map((x, i) => (i ? x : { ...x, looks: 10 })) }), tap: (p) => p.getByRole('switch', { name: /Help from an AI/ }).waitFor() },
  { name: 'how big is it now?', hash: (s) => `start/${first(s).id}`, change: (s) => ({ start: { ...begun(s, true), looked: 10 } }) },
  { name: 'it was smaller', hash: (s) => `start/${first(s).id}`, change: (s) => ({ start: { ...begun(s, true), looked: 10, size: 'now' }, sizes: [{ id: 'now', task: first(s).id, title: first(s).title, day: today(), looked: 10, now: 3 }, ...s.sizes] }) },
  { name: 'where were you?', hash: (s) => `start/${first(s).id}`, change: (s) => ({ timer: { kind: 'start', minutes: 2, endsAt: inMinutes(1.9), left: null }, start: begun(s, false) }), tap: (p) => button(p, 'Stop here, that’s fine').click() },
  { name: 'a place kept', hash: (s) => `start/${first(s).id}`, change: (s) => ({ tasks: s.tasks.map((x, i) => (i ? x : { ...x, spot: SPOT, looks: 7 })) }) },
  { name: 'a place kept, two minutes running', hash: (s) => `start/${first(s).id}`, change: (s) => ({ tasks: s.tasks.map((x, i) => (i ? x : { ...x, spot: SPOT })), timer: { kind: 'start', minutes: 2, endsAt: inMinutes(1.9), left: null }, start: begun(s, false) }) },
  { name: 'a place kept, on Today', hash: 'today', change: (s) => ({ tasks: s.tasks.map((x) => ({ ...x, spot: SPOT })) }) },
  { name: 'a place kept, days later', hash: 'today', change: (s) => ({ back: true, tasks: s.tasks.map((x, i) => (i ? x : { ...x, spot: SPOT })) }), tap: (p) => p.getByText('Biscuit kept your place').waitFor() },
  { name: 'a place kept, editing', hash: (s) => `task/${first(s).id}`, change: (s) => ({ tasks: s.tasks.map((x, i) => (i ? x : { ...x, spot: SPOT })) }) },
  { name: 'too big, and what became of it', hash: (s) => `stuck/${first(s).id}`, tap: (p) => p.getByText('It’s too big').click() },
  { name: 'focus running', hash: 'focus', change: () => ({ timer: { kind: 'focus', minutes: 25, endsAt: inMinutes(17), left: null } }) },
  { name: 'break running', hash: 'focus', change: () => ({ timer: { kind: 'break', minutes: 5, endsAt: inMinutes(3), left: null } }) },
  { name: 'a friend at the desk', hash: 'buddy', change: () => ({ timer: { kind: 'buddy', minutes: 25, endsAt: inMinutes(20), left: null }, seat: { endsAt: inMinutes(20), minutes: 25, hat: 'beanie' } }) },
  { name: 'everything done', hash: 'today', change: (s) => ({ tasks: s.tasks.map((x) => ({ ...x, done: today() })) }) },
  { name: 'a clear day', hash: 'today', change: () => ({ tasks: [] }) },
  { name: 'lots of energy', hash: 'today', change: (s) => ({ energy: { day: today(), level: 'high' }, tasks: [...s.tasks, ...s.tasks.map((x, i) => ({ ...x, id: `more${i}`, moment: 'After dinner', by: today() }))] }) },
  { name: 'a tip', hash: 'today', change: () => ({ tips: [] }) },
  { name: 'a new kennel', hash: 'bones', change: () => ({ bones: 26, wears: 'bandana' }) },
  { name: 'no thoughts', hash: 'dump', change: () => ({ thoughts: [] }) },
  { name: 'no habits', hash: 'habits', change: () => ({ habits: [] }) },
  { name: 'nothing to look back at', hash: 'back', change: () => ({ days: {}, helped: {} }) },
  { name: 'something written', hash: 'safe', change: () => ({ note: 'Today was a lot. I did one thing though.' }) },
  { name: 'editing a task', hash: (s) => `task/${first(s).id}` },
  { name: 'the pile', hash: 'hello', tap: (p) => play(p, 1) },
  { name: 'the tiny step', hash: 'hello', tap: (p) => play(p, 2) },
  { name: 'the bone for it', hash: 'hello', tap: (p) => play(p, 3) },
  { name: 'days later', hash: 'hello', tap: (p) => play(p, 4) },
  { name: 'the first thing', hash: 'hello/yours' },
  { name: 'one way in', hash: (s) => `stuck/${first(s).id}`, tap: (p) => p.getByText('What if it’s bad?').click() },
  { name: 'picked', hash: 'pick', tap: (p) => button(p, 'Pick for me').click().then(() => button(p, 'Pick another').waitFor()) },
  {
    name: 'a sorted head',
    hash: 'empty',
    change: () => ({ ai: 'off' }),
    tap: async (p) => {
      await p.getByLabel('What’s in there?').fill(PILE)
      await button(p, 'Sort it for me').click()
      await title(p).getByText('Look, it’s smaller now').waitFor()
    },
  },
  { name: 'resting tasks', hash: 'today', tap: (p) => p.getByText('tasks are resting').click() },
  { name: 'the wardrobe', hash: 'bones', tap: (p) => button(p, 'Dress up').click() },
  { name: 'a full wardrobe', hash: 'bones', change: () => ({ bones: 60, wears: 'cape' }), tap: (p) => button(p, 'Dress up').click() },
  { name: 'inviting a friend', hash: 'buddy', tap: (p) => button(p, 'Invite').click() },
  { name: 'the code', hash: 'buddy', change: () => ({ timer: { kind: 'buddy', minutes: 25, endsAt: inMinutes(20), left: null }, seat: { endsAt: inMinutes(20), minutes: 25, hat: null } }), tap: (p) => button(p, 'Show code').click() },
  { name: 'asking about the AI', hash: 'settings', tap: (p) => p.getByText('Help from an AI').click() },
  { name: 'the settings, further down', hash: 'settings', change: () => ({ away: ['pick', 'habits', 'tiny'], sky: 'outside' }), tap: (p) => p.locator('.side-list').evaluate((e) => e.scrollTo(0, e.clientHeight * 0.7)) },
  { name: 'the end of the settings', hash: 'settings', tap: (p) => p.locator('.side-list').evaluate((e) => e.scrollTo(0, 1e6)) },
  { name: 'starting over?', hash: 'settings', tap: (p) => p.locator('.side').getByRole('button', { name: /^Start over/ }).click() },
  { name: 'some tools put away', hash: 'tools', change: () => ({ away: ['music', 'pick', 'habits'] }) },
  { name: 'all tools put away', hash: 'tools', change: () => ({ away: ['music', 'focus', 'buddy', 'pick', 'dump', 'habits', 'welcome', 'tiny', 'breathe'] }) },
  { name: 'no question about energy', hash: 'today', change: () => ({ asks: false, energy: null }) },
  { name: 'long rounds', hash: 'focus', change: () => ({ round: 50 }) },
  { name: 'three hours of my own', hash: 'focus', change: () => ({ round: 180 }) },
  { name: 'three hours running', hash: 'focus', change: () => ({ timer: { kind: 'focus', minutes: 180, endsAt: inMinutes(180), left: null } }) },
  { name: 'three hours together', hash: 'buddy', change: () => ({ round: 180 }) },
  { name: 'typing the minutes', hash: 'focus', change: () => ({ round: 180 }), tap: (p) => button(p, '180:00, type another number').click() },
  { name: 'typing the minutes at the desk', hash: 'buddy', change: () => ({ round: 180 }), tap: (p) => button(p, '180:00, type another number').click() },
  { name: 'Spotify', hash: 'music', tap: (p) => button(p, 'Connect Spotify').click() },
  { name: 'someone to talk to', hash: 'music', tap: (p) => button(p, 'Tell someone you trust.').click() },
  { name: 'breathing', hash: 'safe', tap: (p) => button(p, 'Breathe with Biscuit').click() },
  { name: 'breathing along a hand', hash: 'breathe', tap: async (p) => (await button(p, /Along your hand/).click(), await p.getByText('Finger 1 of 5').waitFor()) },
]

/** Goes to such a moment without loading the page again: the app follows what "another tab" saved. */
export async function at(page: Page, m: Moment, base: State) {
  const s: State = { ...base, ...m.change?.(base) }
  // One window can lie over another.
  for (let i = 0; i < 4 && (await page.locator('dialog').count()); i++) {
    if (await page.locator('dialog[open]').count()) await page.keyboard.press('Escape')
    await page.waitForTimeout(i ? 280 : 60)
  }
  await page.evaluate(
    ([hash, value]) => {
      // What stands behind the ~ makes no new page (`alike` in route.ts).
      if (location.hash.split('~')[0] === `#/${hash}`.split('~')[0]) location.hash = '#/energy'
      localStorage.setItem('nudgeling2.demo', value)
      dispatchEvent(new StorageEvent('storage', { key: 'nudgeling2.demo', newValue: value }))
    },
    [typeof m.hash === 'string' ? m.hash : m.hash(s), JSON.stringify(s)] as const,
  )
  await page.waitForTimeout(60)
  await page.evaluate((hash) => void (location.hash = `#/${hash}`), typeof m.hash === 'string' ? m.hash : m.hash(s))
  await page.waitForTimeout(90)
  await m.tap?.(page)
  await page.waitForTimeout(60)
}

/** What the browser goes on with at both edges, and what is really painted there, as [red, green, blue]. */
export async function edges(page: Page, end: 'top' | 'bottom') {
  await page.evaluate((e) => scrollTo(0, e === 'top' ? 0 : 1e6), end)
  await page.waitForTimeout(40)
  const { width, height } = page.viewportSize()!
  const line = (await page.screenshot({ clip: { x: 0, y: end === 'top' ? 0 : height - 1, width, height: 1 } })).toString('base64')
  return page.evaluate(
    async ({ line, end }) => {
      const c = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })!
      const strip = [...document.querySelectorAll<HTMLElement>(`.edge-${end}`)].filter((el) => getComputedStyle(el).display !== 'none').pop()
      c.fillStyle = getComputedStyle(strip ?? document.documentElement).backgroundColor
      c.fillRect(0, 0, 1, 1)
      const says = [...c.getImageData(0, 0, 1, 1).data].slice(0, 3)
      const image = await createImageBitmap(new Blob([Uint8Array.from(atob(line), (x) => x.charCodeAt(0))]))
      // The very last line of a sharp screen: a page may end in the middle of a pixel.
      const d = new OffscreenCanvas(image.width, 1).getContext('2d')!
      d.drawImage(image, 0, end === 'top' ? 0 : 1 - image.height)
      const px = d.getImageData(0, 0, image.width, 1).data
      // A flower or a cloud may touch the edge. Most of the line is sky, or grass. In the settings cards end there, so what counts is beside them.
      const paint = [0, 1, 2].map((i) => (document.querySelector('.side') ? px[4 * 5 + i] : [...px].filter((_, n) => n % 4 === i).sort((a, b) => a - b)[Math.floor(image.width / 2)]))
      const b = strip?.getBoundingClientRect()
      return { says, paint, off: Math.max(...says.map((v, i) => Math.abs(v - paint[i]))), fits: !b || (b.width >= innerWidth * 0.9 && b.height > 10 && (end === 'top' ? b.top === 0 : Math.abs(b.bottom - innerHeight) < 0.5)), strip: !!strip }
    },
    { line, end },
  )
}
