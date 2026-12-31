import { useSyncExternalStore } from 'react'
import { clean, fresh, isWinter, sample, type State, type Timer } from './state.ts'
import { arrive, timeUp } from './rules.ts'
import { dayOf, now, setAhead } from './time.ts'

/** The sample day of the design lives apart from real use: open the site with ?demo. */
export const DEMO = new URLSearchParams(location.search).has('demo')
const KEY = DEMO ? 'nudgeling2.demo' : 'nudgeling2'

let saving = true
/** False when the browser refuses to keep anything, for example in some private windows. */
export const isSaving = () => saving

/** What this tab wrote or read last. */
let known: string | null = null

function read(): State {
  const today = dayOf(Date.now())
  try {
    const saved = localStorage.getItem(KEY)
    if (saved) {
      known = saved
      const s = clean(JSON.parse(saved), today)
      if (DEMO) setAhead(s.ahead)
      return arrive(s, now())
    }
  } catch {
    // unreadable: begin again, as if new
  }
  return DEMO ? sample(today) : fresh(today)
}

function write(s: State) {
  try {
    const words = JSON.stringify(s)
    localStorage.setItem(KEY, words)
    known = words
    saving = true
  } catch {
    saving = false
  }
}

let state = read()
write(state)
/** The real day waits here while Biscuit shows a made-up one. */
let own: State | null = null
/** The time as the screens show it: moved on by the beat below, and by every change. */
let clock = now()

const listeners = new Set<() => void>()
const subscribe = (f: () => void) => {
  listeners.add(f)
  return () => listeners.delete(f)
}

export const get = () => state
/** For what is not a component: runs after every change. */
export const onChange = subscribe

/** What makes the whole picture another one: then every screen has to change in the same moment. */
const worldOf = (s: State) => `${isWinter(s)} ${s.sky}`
let drawn = worldOf(state)
let bring = (tell: () => void) => tell()
/** How another world comes to the screens (newPicture in ui/motion.ts). It is saved at once in any case. */
export const drawWith = (how: typeof bring) => void (bring = how)

let coming = false

function tell() {
  // Another world is on its way: they hear of this together with it.
  if (coming) return
  const all = () => {
    coming = false
    drawn = worldOf(state)
    for (const f of listeners) f()
  }
  if (worldOf(state) === drawn) return all()
  coming = true
  bring(all)
}

export function set(change: (s: State) => State) {
  const next = change(state)
  if (next === state) return
  state = next
  clock = now()
  if (!own) write(state)
  tell()
}

/** Shows a day that is not real: nothing that happens in it is kept. Null: back to the real one. */
export function pretend(day: State | null) {
  if (!day && !own) return
  const real = own ?? state
  own = day && real
  state = day ?? real
  tell()
  if (!day) newDay()
}

/** A part of the state, for a component. `pick` returns something that is already in it. */
export const useApp = <T,>(pick: (s: State) => T): T => useSyncExternalStore(subscribe, () => pick(state))

/** The real day, also while a made-up one is on the screens. */
export const real = () => own ?? state
/** The real day as the account has it, put together with this one (account.ts). */
export function adopt(next: State) {
  if (!own) return set(() => next)
  own = next
  write(next)
}

/** Another tab changed something: this one follows. */
function follow(words: string) {
  try {
    const next = clean(JSON.parse(words), dayOf(now()))
    known = words
    if (own) return void (own = next)
    state = next
    tell()
  } catch {
    // half written: the next one will be whole
  }
}
addEventListener('storage', (e) => e.key === KEY && e.newValue && follow(e.newValue))

/** A page that the browser had put aside heard nothing of what other tabs did. */
export function catchUp() {
  if (!saving) return
  const words = localStorage.getItem(KEY)
  if (words && words !== known) follow(words)
}
addEventListener('pageshow', (e) => e.persisted && catchUp())

/* ---------- the clock ---------- */

const ticks = new Set<() => void>()
const ended = new Set<(t: Timer) => void>()

/** Called when a timer has just run out, on any screen. */
export const onTimeUp = (f: (t: Timer) => void) => {
  ended.add(f)
  return () => void ended.delete(f)
}

function look() {
  const { state: next, ended: timer } = timeUp(state, now())
  if (timer) {
    // How long ago it ended decides whether to make a sound: nobody wants yesterday's bell.
    set(() => next)
    for (const f of ended) f(timer)
  }
  clock = now()
  for (const f of ticks) f()
}
setInterval(look, 250)
document.addEventListener('visibilitychange', () => !document.hidden && look())

/** The time, moving on four times a second while someone is looking at it. */
export function useNow(moving = true): number {
  const at = useSyncExternalStore(
    (f) => {
      if (!moving) return () => {}
      ticks.add(f)
      return () => ticks.delete(f)
    },
    () => (moving ? clock : 0),
  )
  return at === 0 ? now() : at
}

/* ---------- a new day, and the demo ---------- */

/** Turns the page to a new day. Answers whether anything changed. */
export function newDay(): boolean {
  const before = state
  set((s) => arrive(s, now()))
  return before !== state
}

export function jumpDays(days: number) {
  const ahead = get().ahead + days * 86_400_000
  setAhead(ahead)
  set((s) => arrive({ ...s, ahead }, now()))
}

export function startOver() {
  setAhead(0)
  set(() => (DEMO ? sample(dayOf(Date.now())) : fresh(dayOf(Date.now()))))
}
