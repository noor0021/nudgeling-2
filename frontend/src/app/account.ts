import { useSyncExternalStore } from 'react'
import { clean } from './state.ts'
import { join, merge, same, share, type Shared } from './merge.ts'
import { DEMO, adopt, catchUp, isSaving, onChange, real, startOver } from './store.ts'
import { dayOf, now } from './time.ts'

/**
 * An account, for whoever wants the same day on every device. The app never waits for it: everything
 * happens on this device first, as without an account, and is saved a moment later. When two devices
 * changed something, merge.ts puts both together. The Safe Corner is never part of it.
 */
export type Account = {
  /** Does this site have accounts? Null: nobody has answered yet. */
  ready: boolean | null
  /** who is logged in here */
  who: string | null
  /** 18 or older, as said at the sign-up. Null: nobody is logged in, or it was never asked. */
  adult: boolean | null
  /** nothing on this device is waiting to be saved */
  saved: boolean
}
export type Trouble = 'name' | 'age' | 'password' | 'taken' | 'wrong' | 'busy' | 'away'

/** Whose account this device knows, and the day as both had it when they last met. */
type Memory = { who: string; version: number; base: Shared | null; sent: Shared | null; adult?: boolean | null; over?: true }
const MEMORY = 'nudgeling2.account'
/** Somebody said that they want no account. They are not asked again. */
const WITHOUT = 'nudgeling2.without'

let memory: Memory | null = null
/** Always from the storage, because another tab may have been quicker. */
function recall(): Memory | null {
  if (DEMO) return null
  if (!isSaving()) return memory
  try {
    const m = JSON.parse(localStorage.getItem(MEMORY) ?? 'null')
    memory = m && typeof m.who === 'string' && Number.isInteger(m.version) ? m : null
  } catch {
    memory = null
  }
  return memory
}
function keep(m: Memory | null) {
  memory = m
  try {
    if (m) localStorage.setItem(MEMORY, JSON.stringify(m))
    else localStorage.removeItem(MEMORY)
  } catch {
    // Then it is known until this page closes, like everything else in such a window.
  }
  tell({ adult: m?.adult ?? null })
}
const mark = (without: boolean) => {
  try {
    if (without) localStorage.setItem(WITHOUT, '1')
    else localStorage.removeItem(WITHOUT)
  } catch {
    // asked again next time
  }
}
const said = () => {
  try {
    return localStorage.getItem(WITHOUT) !== null
  } catch {
    return false
  }
}

const inside = (m: Memory | null) => (m && !m.over ? m.who : null)
let account: Account = { ready: DEMO ? false : null, who: inside(recall()), adult: recall()?.adult ?? null, saved: true }
const listeners = new Set<() => void>()
function tell(change: Partial<Account>) {
  const next = { ...account, ...change }
  if (same(next, account)) return
  account = next
  for (const f of listeners) f()
}
/** Under 18 there is no AI in the app, on no screen and in no setting. It also holds after the time here was over by itself. */
export const isYoung = () => account.adult === false
/** A yes to the AI from before the sign-up does not count then. */
function noAi() {
  if (isYoung() && real().ai !== 'new') adopt({ ...real(), ai: 'new', aiBy: null })
}
export const useAccount = () => useSyncExternalStore((f) => (listeners.add(f), () => void listeners.delete(f)), () => account)

/* ---------- the way to the server ---------- */

type Reply = { status: number; a: Record<string, any> }
async function call(what: Record<string, unknown> | number): Promise<Reply> {
  const words = typeof what === 'number' ? undefined : JSON.stringify(what)
  const r = await fetch(typeof what === 'number' ? `/api/account?have=${what}` : '/api/account', {
    ...(words && { method: 'POST', headers: { 'content-type': 'application/json' }, body: words }),
    // Somebody closes the page: what was just changed still gets there. Browsers do that for small things only.
    keepalive: words !== undefined && words.length < 20_000,
    signal: AbortSignal.timeout(12_000),
  })
  return { status: r.status, a: (r.headers.get('content-type') ?? '').includes('json') ? await r.json() : {} }
}

/** One after the other, in all tabs together. */
let line: Promise<unknown> = Promise.resolve()
function inTurn<T>(f: () => Promise<T>): Promise<T> {
  if (navigator.locks) return navigator.locks.request('nudgeling-account', f) as Promise<T>
  const mine = line.then(f, f)
  line = mine.catch(() => {})
  return mine
}

/* ---------- putting both together ---------- */

function take(version: number, words: unknown) {
  const m = recall()
  if (!m) return
  catchUp()
  const today = dayOf(now())
  const theirs = share(clean(typeof words === 'string' ? JSON.parse(words) : {}, today))
  // The last save did arrive, only its answer got lost on the way.
  const base = m.sent && same(m.sent, theirs) ? theirs : m.base
  const day = merge(base, share(real()), theirs)
  if (!same(day, share(real()))) adopt(clean(join(real(), day, theirs, today), today))
  keep({ who: m.who, version, base: theirs, sent: null, adult: m.adult })
}

/** The time here is over, from outside: it was too long ago, or the account is gone. The day stays on this device. */
function over() {
  const m = recall()
  if (m) keep({ ...m, over: true })
  mark(false)
  tell({ who: null, saved: true })
}

/** Is there anything new? */
async function ask() {
  const m = recall()
  const { status, a } = await call(m && !m.over ? m.version : -1)
  if (status !== 200) throw new Error(String(status))
  tell({ ready: a.ready === true })
  if (!a.ready) return
  if (typeof a.who !== 'string') return void (inside(m) && over())
  // Also when the browser forgot everything but the cookie, as Safari does after a week.
  if (!m || m.over || m.who !== a.who) keep({ who: a.who, version: -1, base: m?.who === a.who ? m.base : null, sent: m?.who === a.who ? m.sent : null, adult: a.adult })
  else if ((m.adult ?? null) !== a.adult) keep({ ...m, adult: a.adult })
  if (a.day !== null) take(a.version, a.day)
  tell({ who: a.who })
  noAi()
}

/** Whatever is new here goes to the account. */
async function send() {
  for (let i = 0; i < 5; i++) {
    catchUp()
    const m = recall()
    if (!inside(m)) return
    const mine = share(real())
    if (same(mine, m!.base)) return tell({ saved: true })
    tell({ saved: false })
    keep({ ...m!, sent: mine })
    const { status, a } = await call({ do: 'save', version: m!.version, day: JSON.stringify(mine) })
    if (status === 200) keep({ who: m!.who, version: a.version, base: mine, sent: null, adult: m!.adult })
    else if (status === 409) take(a.version, a.day)
    else if (status === 401) return over()
    else throw new Error(String(status))
  }
}

/** Never in the way: without a connection it simply tries again later. */
const sync = (first: () => Promise<void> = ask) => inTurn(async () => (await first(), await send())).catch(() => {})

/* ---------- for the screens ---------- */

let looked: Promise<void> | null = null
/** Asks once whether there are accounts, and who is here. After a failure the next one who wants to know asks again. */
export function lookUp(): Promise<void> {
  if (DEMO || account.ready !== null) return Promise.resolve()
  return (looked ??= sync().then(() => void (looked = null)))
}

/** At the first door, once. Whoever says no is not asked again. */
export const mustAsk = () => account.ready === true && !account.who && !said()
export const goWithout = () => mark(true)
/** Who was here before, if the time was over by itself. */
export const lastWho = () => recall()?.who ?? ''

const NO: Record<string, Trouble> = { name: 'name', age: 'age', password: 'password', taken: 'taken', wrong: 'wrong', busy: 'busy' }

/** Signs up or logs in. What is on this device already comes along. */
export async function enter(how: 'signup' | 'login', name: string, password: string, age?: number): Promise<Trouble | null> {
  try {
    const no = await inTurn(async () => {
      catchUp()
      const mine = share(real())
      const { status, a } = await call({ do: how, name, password, ...(how === 'signup' && { age, day: JSON.stringify(mine) }) })
      if (status !== 200) return NO[a.error] ?? 'away'
      const was = recall()
      if (how === 'signup') keep({ who: a.who, version: a.version, base: mine, sent: null, adult: a.adult })
      else {
        keep({ who: a.who, version: -1, base: was?.who === a.who ? was!.base : null, sent: was?.who === a.who ? was!.sent : null, adult: a.adult })
        take(a.version, a.day)
      }
      mark(false)
      tell({ ready: true, who: a.who, saved: true })
      noAi()
      return null
    })
    if (!no) void sync(async () => {})
    return no
  } catch {
    return 'away'
  }
}

/** Everything is saved first. Then this device is as new, for whoever comes next. */
export async function logOut(): Promise<Trouble | null> {
  try {
    return await inTurn(async () => {
      await send()
      const m = recall()
      // It was over already, from outside. Then the day stays here, because nobody else may have all of it.
      if (!inside(m)) return null
      if (!same(share(real()), m!.base)) return 'away'
      const { status } = await call({ do: 'logout' })
      if (status !== 200) return 'away'
      leave()
      startOver()
      return null
    })
  } catch {
    return 'away'
  }
}

/** The account goes from the server. What is on this device stays. */
export async function removeAccount(password: string): Promise<Trouble | null> {
  try {
    return await inTurn(async () => {
      const { status, a } = await call({ do: 'remove', password })
      if (status !== 200 && a.error !== 'out') return NO[a.error] ?? 'away'
      leave()
      mark(true)
      return null
    })
  } catch {
    return 'away'
  }
}

/** First nobody is logged in any more, in all tabs. Only then may the day change: otherwise an empty one would be saved. */
function leave() {
  keep(null)
  mark(false)
  tell({ who: null, saved: true })
}

/* ---------- by itself ---------- */

const SOON = 1_200
/** Two devices side by side: what is added on one shows up on the other. */
const PACE = 8_000
/** Nobody touched anything for so long: then nobody needs to know what is new elsewhere, and the database may sleep. */
const REST = 180_000

if (!DEMO) {
  let later = 0
  onChange(() => {
    if (!account.who || same(share(real()), recall()?.base)) return
    tell({ saved: false })
    clearTimeout(later)
    later = window.setTimeout(() => void sync(async () => {}), SOON)
  })

  let touched = Date.now()
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => (touched = Date.now()), { capture: true, passive: true })
  setInterval(() => account.who && !document.hidden && Date.now() - touched < REST && void sync(), PACE)

  document.addEventListener('visibilitychange', () => {
    if (!account.who) return
    touched = Date.now()
    // On the way out: now or never. On the way back: what happened meanwhile?
    if (!document.hidden) return void sync()
    clearTimeout(later)
    if (!account.saved) void sync(async () => {})
  })
  addEventListener('online', () => account.who && void sync())
  // Another tab logged in or out.
  addEventListener('storage', (e) => e.key === MEMORY && tell({ who: inside(recall()), adult: recall()?.adult ?? null, saved: true }))

  // Whoever said no is not even looked up.
  if (account.who || !said()) void lookUp()
}
