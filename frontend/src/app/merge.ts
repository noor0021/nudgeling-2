import { daysBetween } from './time.ts'
import type { DayLog, State } from './state.ts'

/**
 * One day on two devices. What both have in common from the last time they met (`base`) shows who
 * changed what: so a task that was deleted on the phone does not come back from the laptop, and a
 * bone that was earned on each of them counts twice. Pure rules, no network (account.ts).
 */

/** What stays on this device: the Safe Corner above all, and whatever is only going on right here. */
const OWN = ['note', 'timer', 'start', 'seat', 'back', 'tells', 'ahead'] as const
export type Shared = Omit<State, (typeof OWN)[number]>

export function share(s: State): Shared {
  const { note: _note, timer: _timer, start: _start, seat: _seat, back: _back, tells: _tells, ahead: _ahead, ...rest } = s
  return rest
}

export function same(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b || Array.isArray(a) !== Array.isArray(b)) return false
  const [x, y] = [a as Record<string, unknown>, b as Record<string, unknown>]
  const keys = Object.keys(x)
  return keys.length === Object.keys(y).length && keys.every((k) => k in y && same(x[k], y[k]))
}

/** Changed here: then it is as here. Otherwise as there. */
const newer = <T>(base: T, mine: T, theirs: T): T => (same(mine, base) ? theirs : mine)

type Thing = { id: string }
function things<T extends Thing>(base: T[], mine: T[], theirs: T[]): T[] {
  if (same(mine, base)) return theirs
  if (same(theirs, base)) return mine
  const by = (list: T[]) => new Map(list.map((x) => [x.id, x]))
  const [b, m, t] = [by(base), by(mine), by(theirs)]
  // Somebody deleted it, here or there: then it is gone.
  const stays = (id: string) => (m.has(id) && t.has(id)) || !b.has(id)
  const both = (id: string): T => {
    const [was, here, there] = [b.get(id), m.get(id), t.get(id)]
    if (!here || !there) return (here ?? there)!
    if (!was || same(here, there)) return there
    return Object.fromEntries(Object.keys(there).map((k) => [k, newer(was[k as keyof T], here[k as keyof T], there[k as keyof T])])) as unknown as T
  }
  // The order of the side that changed it, and what the other side added goes behind the same neighbour as there.
  const order = (list: T[]) => list.filter((x) => m.has(x.id) && t.has(x.id) && b.has(x.id)).map((x) => x.id)
  const [first, second] = same(order(mine), order(base)) ? [theirs, mine] : [mine, theirs]
  const ids = first.map((x) => x.id).filter(stays)
  second.forEach((x, i) => {
    if (ids.includes(x.id) || !stays(x.id)) return
    const before = second.slice(0, i).reverse().find((y) => ids.includes(y.id))
    ids.splice(before ? ids.indexOf(before.id) + 1 : 0, 0, x.id)
  })
  return ids.map(both)
}

/** Lists of words of which each is there or not. */
const words = <T extends string>(base: T[], mine: T[], theirs: T[]): T[] => [
  ...theirs.filter((x) => mine.includes(x) || !base.includes(x)),
  ...mine.filter((x) => !theirs.includes(x) && !base.includes(x)),
]

/** Counted on both sides since the last time. */
const sum = (base = 0, mine = 0, theirs = 0) => Math.max(0, theirs + mine - base)

const NONE: DayLog = { starts: 0, done: 0, minutes: 0, things: [] }
function days(base: State['days'], mine: State['days'], theirs: State['days']): State['days'] {
  if (same(mine, base)) return theirs
  if (same(theirs, base)) return mine
  const all = [...new Set([...Object.keys(theirs), ...Object.keys(mine)])].sort()
  return Object.fromEntries(
    all.flatMap((day): [string, DayLog][] => {
      const [b, m, t] = [base[day], mine[day], theirs[day]]
      if (!m || !t) return b ? [] : [[day, (m ?? t)!]]
      if (same(m, b)) return [[day, t]]
      if (same(t, b)) return [[day, m]]
      const was = b ?? NONE
      const added = [...m.things]
      for (const x of was.things) if (added.includes(x)) added.splice(added.indexOf(x), 1)
      return [[day, { starts: sum(was.starts, m.starts, t.starts), done: sum(was.done, m.done, t.done), minutes: sum(was.minutes, m.minutes, t.minutes), things: [...t.things, ...added].slice(0, 30) }]]
    }),
  )
}

const later = (a: string, b: string) => (a > b ? a : b)

/** `base` is null when they have never met: then everything of both stays, and the settings are those of the account. */
export function merge(base: Shared | null, mine: Shared, theirs: Shared): Shared {
  if (same(mine, theirs)) return theirs
  const b = base
  const pick = <K extends keyof Shared>(k: K): Shared[K] => (b ? newer(b[k], mine[k], theirs[k]) : theirs[k])
  const sameDay = mine.boned.day === theirs.boned.day
  // The same task gave its bone on both, because neither knew of the other: that is one bone.
  const twice = sameDay ? mine.boned.ids.filter((id) => theirs.boned.ids.includes(id) && !(b?.boned.day === mine.boned.day && b.boned.ids.includes(id))).length : 0
  const energy = b ? pick('energy') : (mine.energy?.day ?? '') > (theirs.energy?.day ?? '') ? mine.energy : theirs.energy
  // Whom the yes was for belongs to the yes.
  const wish = b ? (mine.ai === b.ai && mine.aiBy === b.aiBy ? theirs : mine) : theirs.ai === 'new' ? mine : theirs
  return {
    met: b ? pick('met') : mine.met || theirs.met,
    seen: later(mine.seen, theirs.seen),
    energy,
    tasks: things(b?.tasks ?? [], mine.tasks, theirs.tasks),
    bones: Math.max(0, sum(b?.bones, mine.bones, theirs.bones) - twice),
    boned: sameDay ? { day: mine.boned.day, ids: [...new Set([...theirs.boned.ids, ...mine.boned.ids])] } : mine.boned.day > theirs.boned.day ? mine.boned : theirs.boned,
    thoughts: things(b?.thoughts ?? [], mine.thoughts, theirs.thoughts),
    habits: things(b?.habits ?? [], mine.habits, theirs.habits),
    days: days(b?.days ?? {}, mine.days, theirs.days),
    helped: Object.fromEntries(
      [...new Set([...Object.keys(theirs.helped), ...Object.keys(mine.helped)])].flatMap((k) => {
        const w = k as keyof State['helped']
        const n = sum(b?.helped[w], mine.helped[w], theirs.helped[w])
        return n ? [[w, n]] : []
      }),
    ),
    sizes: things(b?.sizes ?? [], mine.sizes, theirs.sizes),
    wears: b ? pick('wears') : (theirs.wears ?? mine.wears),
    sounds: pick('sounds'),
    ai: wish.ai,
    aiBy: wish.aiBy,
    aiTried: b ? pick('aiTried') : mine.aiTried || theirs.aiTried,
    tips: words(b?.tips ?? [], mine.tips, theirs.tips),
    hints: pick('hints'),
    moves: pick('moves'),
    large: pick('large'),
    sky: pick('sky'),
    winter: pick('winter'),
    asks: pick('asks'),
    round: pick('round'),
    away: words(b?.away ?? [], mine.away, theirs.away),
  }
}

/** Back in the app: what belongs to this device stays, and nobody is greeted after days away who was here yesterday, on another device. */
export function join(here: State, day: Shared, theirs: Shared, today: string): State {
  const gone = here.start !== null && !day.tasks.some((x) => x.id === here.start!.task)
  return {
    ...here,
    ...day,
    start: gone ? null : here.start,
    timer: gone && here.timer?.kind === 'start' ? null : here.timer,
    back: here.back && daysBetween(theirs.seen, today) >= 3,
  }
}
