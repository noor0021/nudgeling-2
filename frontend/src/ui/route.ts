import { useSyncExternalStore } from 'react'
import { codeIn, MARK } from '../app/together.ts'

/**
 * Where we are, kept after the # of the address. The page itself never loads again, so Biscuit
 * can walk from one screen to the next.
 */
const ROUTES = [
  'door', 'enter', 'hello', 'energy', 'today', 'task', 'start', 'stuck', 'empty', 'bones', 'safe', 'tools', 'music', 'focus', 'buddy', 'pick', 'dump', 'habits', 'welcome', 'back', 'join',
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

place = read()
let side = atSide()
/** 1 when going deeper, -1 when coming back, 0 when it is a jump */
let way = 0
const depth = () => (typeof history.state?.depth === 'number' ? (history.state.depth as number) : 0)
let at = depth()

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
  if (!replace) at = depth() + 1
  history[replace ? 'replaceState' : 'pushState']({ depth: at }, '', url(name, arg))
  place = { name, arg }
  side = false
  tell()
}

/* ---------- the settings, over the screen ---------- */

let closing = false

function openSide(part: string | null) {
  if (side) return
  at = depth() + 1
  history.pushState({ depth: at, under: place }, '', url('settings', part))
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
  history.replaceState({ depth: 0 }, '', url(place.name, place.arg))
  side = false
  tell()
}

/** Which part of the settings somebody asked for. */
export const sidePart = () => (side ? (words()[1] ?? null) : null)

/** Back to where we came from. After a direct visit there is nothing behind us: then `home`. */
export function back(home: Route = 'today') {
  if (depth() > 0) history.back()
  else go(home, null, { replace: true, way: -1 })
}

addEventListener('popstate', () => {
  closing = false
  const was = side
  const next = read()
  side = atSide()
  const same = next.name === place.name && next.arg === place.arg
  if (same && side === was) return
  if (!same) turn(depth() < at ? -1 : 1)
  at = depth()
  place = next
  tell()
})

const listen = (f: () => void) => {
  listeners.add(f)
  return () => void listeners.delete(f)
}
export const usePlace = () => useSyncExternalStore(listen, () => place)
export const useSide = () => useSyncExternalStore(listen, () => side)
