import { useSyncExternalStore } from 'react'
import { get } from '../app/store.ts'
import type { State } from '../app/state.ts'
import { codeIn, MARK } from '../app/together.ts'
import type { ToolId } from '../app/tools.ts'

/**
 * Where we are, kept after the # of the address. The page itself never loads again, so Biscuit
 * can walk from one screen to the next.
 */
const ROUTES = [
  'door', 'enter', 'hello', 'energy', 'today', 'task', 'start', 'stuck', 'empty', 'bones', 'safe', 'tools', 'music', 'focus', 'buddy', 'pick', 'dump', 'habits', 'breathe', 'welcome', 'back', 'join', 'get',
] as const
export type Route = (typeof ROUTES)[number]
/** The settings are no screen. They open over the one that is there. */
export type Address = Route | 'settings'
type Place = { name: Route; arg: string | null }

const words = () => location.hash.replace(/^#\/?/, '').split('/')
const atSide = () => words()[0] === 'settings'

let place: Place = { name: 'today', arg: null }

/** The address of the settings does not say what is under them, so the history remembers it. */
function under(): Place {
  const was = history.state?.under as Partial<Place> | undefined
  return ROUTES.includes(was?.name as Route) ? { name: was!.name as Route, arg: typeof was!.arg === 'string' ? was!.arg : null } : place
}

function read(): Place {
  if (atSide()) return under()
  const code = codeIn(location.hash)
  if (code !== null) return { name: 'join', arg: code }
  const [name, arg] = words()
  if (name === 'join' || !ROUTES.includes(name as Route)) return { name: 'door', arg: null }
  try {
    return { name: name as Route, arg: arg ? decodeURIComponent(arg) : null }
  } catch {
    return { name: name as Route, arg: null }
  }
}

// The first page. Whatever comes later without a note of ours is an address that somebody typed.
if (!history.state) history.replaceState({ depth: 0, path: [] }, '')

place = read()
let side = atSide()
/** 1 when going deeper, -1 when coming back, 0 when it is a jump */
let way = 0
const depth = () => (typeof history.state?.depth === 'number' ? (history.state.depth as number) : 0)
let at = depth()

/* ---------- the pages behind us ---------- */

/** More than anybody goes back. */
const MOST = 40
const isPlace = (p: Partial<Place> | null) => ROUTES.includes(p?.name as Route)
/** The last one is at the end. The history keeps them with each of its steps, so they are right after a reload too. */
const pathOf = (): Place[] => (Array.isArray(history.state?.path) ? (history.state.path as Place[]).filter(isPlace) : [])
let path = pathOf()
const andHere = () => [...path, place].slice(-MOST)

/** Over as soon as somebody leaves them. */
const ONCE: Route[] = ['enter', 'hello', 'join', 'get']
const idOf = (p: Place) => (p.arg ?? '').split('~')[0]
const alike = (a: Place, b: Place) => a.name === b.name && idOf(a) === idOf(b)

/** What such a page shows now, or null when it is over: a task that is done needs no start any more. */
function nowAt(p: Place, s: State): Place | null {
  if (ONCE.includes(p.name)) return null
  if (s.away.includes(p.name as ToolId)) return { name: 'tools', arg: null }
  if (['start', 'stuck', 'task'].includes(p.name) && p.arg !== 'new') {
    const x = s.tasks.find((t) => t.id === idOf(p))
    if (!x || (x.done && p.name !== 'task')) return null
  }
  return p
}

/** How many steps behind us the last page is that is still there and is not this one. 0: there is none. */
export function lastPage(s: State): number {
  const here = nowAt(place, s) ?? place
  for (let i = path.length - 1; i >= 0; i--) {
    const p = nowAt(path[i], s)
    if (p && !alike(p, here)) return path.length - i
  }
  return 0
}

const listeners = new Set<() => void>()
const before = new Set<(way: number) => void>()
const tell = () => {
  for (const f of listeners) f()
}

/** Runs just before the screen changes, while the old one can still be measured. */
export const beforeLeaving = (f: (way: number) => void) => {
  before.add(f)
  return () => void before.delete(f)
}

export const currentPlace = () => place
export const direction = () => way

export const href = (name: Address, arg?: string | null) => (name === 'door' ? '#/' : name === 'join' ? `${MARK}${arg ?? ''}` : `#/${name}${arg ? `/${encodeURIComponent(arg)}` : ''}`)

/** One address can show something else in time: Today asks for the energy first. */
export function turn(to: number) {
  way = to
  for (const f of before) f(way)
}

const url = (name: Address, arg: string | null) => location.pathname + location.search + href(name, arg)

export function go(name: Address, arg: string | null = null, how: { replace?: boolean; way?: number } = {}) {
  if (name === 'settings') return openSide(arg)
  if (place.name === name && place.arg === arg) return closeSide()
  turn(how.way ?? (how.replace ? 0 : 1))
  // From the settings to somewhere else: they close, and the way back does not lead through them.
  const replace = how.replace || side
  // The page we leave is behind us then, unless the new one takes its place. Under the settings it stays in any case.
  if (side ? depth() > 0 : !replace) path = andHere()
  if (!replace) at = depth() + 1
  history[replace ? 'replaceState' : 'pushState']({ depth: at, path }, '', url(name, arg))
  place = { name, arg }
  side = false
  tell()
}

/* ---------- the settings, over the screen ---------- */

let closing = false

function openSide(part: string | null) {
  if (side) return
  at = depth() + 1
  history.pushState({ depth: at, under: place, path }, '', url('settings', part))
  side = true
  tell()
}

/** The same as the Back button of the phone, which closes them too. */
export function closeSide() {
  if (!side || closing) return
  if (depth() > 0) {
    closing = true
    return history.back()
  }
  history.replaceState({ depth: 0, path }, '', url(place.name, place.arg))
  side = false
  tell()
}

/** Which part of the settings somebody asked for. */
export const sidePart = () => (side ? (words()[1] ?? null) : null)

/** Back to the last page. After a direct visit there is nothing behind us: then `home`. */
export function back(home: Route = 'today') {
  const steps = lastPage(get())
  if (steps) history.go(-steps)
  else go(home, null, { replace: true, way: -1 })
}

addEventListener('popstate', () => {
  closing = false
  if (!history.state) history.replaceState({ depth: at + 1, ...(atSide() ? { under: place, path } : { path: andHere() }) }, '')
  const was = side
  const next = read()
  side = atSide()
  path = pathOf()
  const backwards = depth() < at
  at = depth()
  if (alike(next, place) && side === was) {
    // The same page once more is no step for anybody who goes back.
    place = next
    if (backwards && at > 0) history.back()
    return
  }
  if (!alike(next, place)) turn(backwards ? -1 : 1)
  place = next
  tell()
})

const listen = (f: () => void) => {
  listeners.add(f)
  return () => void listeners.delete(f)
}
export const usePlace = () => useSyncExternalStore(listen, () => place)
export const useSide = () => useSyncExternalStore(listen, () => side)
