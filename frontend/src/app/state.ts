import { isDay, plusDays } from './time.ts'
import { WHY_IDS, type Why } from './stuck.ts'
import type { Seat } from './together.ts'
import { TOOL_IDS, type ToolId } from './tools.ts'

export type Level = 'low' | 'okay' | 'high'

export const SKIES = ['outside', 'day', 'evening', 'night'] as const
export type Sky = (typeof SKIES)[number]
/** Quick choices for one round of focus, in minutes. Somebody can also have a number of their own, from the shortest to the longest. */
export const ROUNDS = [15, 25, 50]
export const SHORTEST = 1
export const LONGEST = 180
export const isRound = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= SHORTEST && n <= LONGEST

export type Task = {
  id: string
  title: string
  /** a small line under the title: "Biology, chapter 4" */
  note: string
  /** tiny steps, the first takes under two minutes */
  steps: string[]
  /** which step comes next */
  at: number
  /** the day it was ticked off */
  done: string | null
  /** the day it is for, if the person wants to say so */
  by: string | null
  /** sleeps until this day */
  rests: string | null
  /** a moment to tie it to: "After dinner" */
  moment: string | null
  /** the person said the words in it mean something ordinary */
  fine: boolean
  /** how big it looks to the person right now, in books (`BOOKS`). Every start asks again. */
  looks: number | null
  /** "Where were you?": their own line from when they stopped */
  spot: string
}

/** The highest pile. */
export const BOOKS = 10
/** How big something looked before the first step, and once it was begun. */
export type Size = { id: string; task: string; title: string; day: string; looked: number; now: number }

export type Habit = { id: string; name: string; done: string | null; times: number; fine: boolean }
export type Thought = { id: string; text: string }

export type TimerKind = 'start' | 'focus' | 'break' | 'buddy'
/** Only one timer runs at a time. It keeps the moment it ends, so a refresh changes nothing. */
export type Timer = {
  kind: TimerKind
  minutes: number
  endsAt: number | null
  /** milliseconds left while paused */
  left: number | null
}

/** "Just 2 minutes" in progress. `looked`: how big it looked just before. `size`: what was written down about that. */
export type Start = { task: string; step: string; day: string; over: boolean; bone: boolean; why: Why | null; looked: number | null; size: string | null }

export type DayLog = { starts: number; done: number; minutes: number; things: string[] }

export type State = {
  met: boolean
  /** last day the app was open */
  seen: string
  /** back after three days or more, and not greeted yet */
  back: boolean
  energy: { day: string; level: Level } | null
  tasks: Task[]
  bones: number
  /** tasks that already gave their bone today */
  boned: { day: string; ids: string[] }
  thoughts: Thought[]
  habits: Habit[]
  note: string
  timer: Timer | null
  start: Start | null
  seat: Seat | null
  days: Record<string, DayLog>
  helped: Partial<Record<Why, number>>
  /** the newest first */
  sizes: Size[]
  wears: string | null
  sounds: boolean
  /** help from an AI: not asked yet, allowed, or turned down */
  ai: 'new' | 'on' | 'off'
  /** whom the yes was for */
  aiBy: 'groq' | 'claude' | null
  /** it was on once. From then on no note offers it any more. */
  aiTried: boolean
  /** hints already shown */
  tips: string[]
  /** Biscuit explains things along the way */
  hints: boolean
  /** he walks and wags, and petals fly. The device can ask for less too. */
  moves: boolean
  large: boolean
  /** the light in his world: like outside, or always the same */
  sky: Sky
  /** snow, a tree with gifts and warm things for him. null: nobody chose, so it is as for everybody (`isWinter`) */
  winter: boolean | null
  /** ask about the energy each day */
  asks: boolean
  /** how many minutes one round of focus has */
  round: number
  /** a note from the browser when a clock runs out */
  tells: boolean
  /** tools that were put away. What is in them stays. */
  away: ToolId[]
  /** only in the demo: how far its clock is ahead */
  ahead: number
}

let made = 0
export const newId = () => `${Date.now().toString(36)}${(made++).toString(36)}${Math.random().toString(36).slice(2, 6)}`

export const task = (title: string, more: Partial<Task> = {}): Task => ({
  id: newId(),
  title,
  note: '',
  steps: [],
  at: 0,
  done: null,
  by: null,
  rests: null,
  moment: null,
  fine: false,
  looks: null,
  spot: '',
  ...more,
})
export const habit = (name: string, more: Partial<Habit> = {}): Habit => ({ id: newId(), name, done: null, times: 0, fine: false, ...more })

/** What everybody sees who has not chosen: the green meadow. `true` is the snow for all of them. */
export const WINTER = false
export const isWinter = (s: Pick<State, 'winter'>) => s.winter ?? WINTER

export const fresh = (today: string): State => ({
  met: false,
  seen: today,
  back: false,
  energy: null,
  tasks: [],
  bones: 0,
  boned: { day: today, ids: [] },
  thoughts: [],
  habits: [],
  note: '',
  timer: null,
  start: null,
  seat: null,
  days: {},
  helped: {},
  sizes: [],
  wears: null,
  sounds: true,
  ai: 'new',
  aiBy: null,
  aiTried: false,
  tips: [],
  hints: true,
  moves: true,
  large: false,
  sky: 'outside',
  winter: null,
  asks: true,
  round: 25,
  tells: false,
  away: [],
  ahead: 0,
})

/** The day shown in the design: for judges, videos and tests. Never mixed with real use. */
export function sample(today: string): State {
  const log = (starts: number, done: number, minutes: number, things: string[]): DayLog => ({ starts, done, minutes, things })
  const size = (ago: number, title: string, looked: number, now: number, of = ''): Size => ({ id: `s${ago}${title}`.slice(0, 40), task: of, title, day: plusDays(today, -ago), looked, now })
  const read = task('Read 2 pages', { note: 'Biology, chapter 4', steps: ['Open your book to chapter 4', 'Read just the first paragraph', 'Read to the end of page one', 'Say one thing you remember'] })
  return {
    ...fresh(today),
    met: true,
    bones: 7,
    tips: ['today', 'tools', 'bones', 'safe'],
    tasks: [
      read,
      task('Reply to one message', { note: 'About 2 minutes', steps: ['Open the chat you keep avoiding', 'Type “Hey, sorry, just saw this”', 'Add one plain sentence', 'Send it'] }),
      task('Fill your water bottle', { note: 'A small win counts', steps: ['Pick up the bottle', 'Walk to the tap'] }),
      task('Start the history essay', { note: 'Just the title', steps: ['Open a blank page and type the title', 'Write the worst first sentence you can', 'List three things you already know'] }),
      task('Wash one load of clothes', { steps: ['Put one armful in the machine', 'Press start'] }),
      task('Email about the lab report', { steps: ['Open a new email and type the address', 'Write one sentence that asks'] }),
      task('Tidy the desk', { steps: ['Throw away one thing', 'Stack the loose paper'] }),
    ],
    thoughts: [
      { id: 't1', text: 'Buy a notebook' },
      { id: 't2', text: 'Call Dad' },
    ],
    habits: [habit('Drink water', { done: today, times: 9 }), habit('Stretch', { times: 4 }), habit('Take meds', { times: 11 }), habit('Sleep by 1 am', { times: 3 })],
    days: {
      [plusDays(today, -1)]: log(2, 1, 6, ['Read 2 pages', 'Text Grandma']),
      [plusDays(today, -2)]: log(3, 2, 31, ['Maths problem 3', 'Shower', 'Read 2 pages']),
      [plusDays(today, -4)]: log(2, 1, 4, ['Unpack one bag', 'Reply to Sam']),
    },
    helped: { big: 2, scared: 1 },
    sizes: [size(1, 'Read 2 pages', 8, 3, read.id), size(2, 'Maths problem 3', 9, 4), size(2, 'Shower', 6, 2), size(4, 'Reply to Sam', 7, 2)],
  }
}

/* ---------- reading what was saved: every field is checked, nothing is trusted ---------- */

type Raw = Record<string, unknown>
const isObject = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v)
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '')
const count = (v: unknown, max = 1e6) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0)
const day = (v: unknown) => (isDay(v) ? v : null)
const oneOf = <T extends string>(v: unknown, all: readonly T[]): T | null => (all.includes(v as T) ? (v as T) : null)
const list = <T>(v: unknown, max: number, read: (r: Raw) => T | null): T[] =>
  Array.isArray(v) ? v.slice(0, max).flatMap((r) => (isObject(r) ? (read(r) ?? []) : [])) : []
const texts = (v: unknown, max: number, length: number) =>
  Array.isArray(v) ? v.map((t) => text(t, length).trim()).filter(Boolean).slice(0, max) : []

/** A pile has one book at least, and never more than `BOOKS`. */
const books = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= BOOKS ? v : null)

export const LIMITS = { title: 80, note: 80, step: 90, steps: 8, thought: 200, habit: 40, spot: 80, sizes: 60, safe: 20_000 }

export function clean(raw: unknown, today: string): State {
  const s = fresh(today)
  if (!isObject(raw)) return s
  const level = isObject(raw.energy) ? oneOf(raw.energy.level, ['low', 'okay', 'high'] as const) : null
  const energyDay = isObject(raw.energy) ? day(raw.energy.day) : null
  const boned = isObject(raw.boned) ? raw.boned : {}
  const tasks = list(raw.tasks, 500, (t): Task | null => {
    const title = text(t.title, LIMITS.title).trim()
    if (!title || typeof t.id !== 'string') return null
    const steps = texts(t.steps, LIMITS.steps, LIMITS.step)
    return {
      id: t.id.slice(0, 40),
      title,
      note: text(t.note, LIMITS.note),
      steps,
      at: Math.min(count(t.at), Math.max(0, steps.length - 1)),
      done: day(t.done),
      by: day(t.by),
      rests: day(t.rests),
      moment: text(t.moment, 40) || null,
      fine: t.fine === true,
      looks: books(t.looks),
      spot: text(t.spot, LIMITS.spot).trim(),
    }
  })
  return {
    met: raw.met === true,
    seen: day(raw.seen) ?? today,
    back: raw.back === true,
    energy: level && energyDay ? { level, day: energyDay } : null,
    tasks,
    bones: count(raw.bones),
    boned: { day: day(boned.day) ?? today, ids: texts(boned.ids, 500, 40) },
    thoughts: list(raw.thoughts, 500, (t) => {
      const words = text(t.text, LIMITS.thought).trim()
      return words && typeof t.id === 'string' ? { id: t.id.slice(0, 40), text: words } : null
    }),
    habits: list(raw.habits, 60, (h) => {
      const name = text(h.name, LIMITS.habit).trim()
      return name && typeof h.id === 'string' ? { id: h.id.slice(0, 40), name, done: day(h.done), times: count(h.times), fine: h.fine === true } : null
    }),
    note: text(raw.note, LIMITS.safe),
    timer: readTimer(raw.timer),
    start: readStart(raw.start, tasks),
    seat: readSeat(raw.seat),
    days: isObject(raw.days)
      ? Object.fromEntries(
          Object.entries(raw.days)
            .filter(([k, v]) => isDay(k) && isObject(v))
            .slice(-400)
            .map(([k, v]) => {
              const d = v as Raw
              return [k, { starts: count(d.starts, 999), done: count(d.done, 999), minutes: count(d.minutes, 1440), things: texts(d.things, 30, LIMITS.title) }]
            }),
        )
      : {},
    helped: isObject(raw.helped) ? Object.fromEntries(WHY_IDS.flatMap((w) => (count((raw.helped as Raw)[w]) ? [[w, count((raw.helped as Raw)[w])]] : []))) : {},
    sizes: list(raw.sizes, LIMITS.sizes, (x) => {
      const [title, d, looked, now] = [text(x.title, LIMITS.title).trim(), day(x.day), books(x.looked), books(x.now)]
      return typeof x.id === 'string' && title && d && looked && now ? { id: x.id.slice(0, 40), task: text(x.task, 40), title, day: d, looked, now } : null
    }),
    wears: text(raw.wears, 20) || null,
    sounds: raw.sounds !== false,
    ai: oneOf(raw.ai, ['new', 'on', 'off'] as const) ?? 'new',
    aiBy: oneOf(raw.aiBy, ['groq', 'claude'] as const) ?? null,
    aiTried: raw.aiTried === true || raw.ai === 'on',
    tips: texts(raw.tips, 40, 20),
    hints: raw.hints !== false,
    moves: raw.moves !== false,
    large: raw.large === true,
    sky: oneOf(raw.sky, SKIES) ?? 'outside',
    // A day saved before there was `aiTried` has a value here even if nobody chose, so it does not count.
    winter: typeof raw.winter === 'boolean' && 'aiTried' in raw ? raw.winter : null,
    asks: raw.asks !== false,
    round: isRound(raw.round) ? raw.round : 25,
    tells: raw.tells === true,
    away: TOOL_IDS.filter((t) => Array.isArray(raw.away) && raw.away.includes(t)),
    ahead: count(raw.ahead, 1e13),
  }
}

function readTimer(v: unknown): Timer | null {
  if (!isObject(v)) return null
  const kind = oneOf(v.kind, ['start', 'focus', 'break', 'buddy'] as const)
  const minutes = count(v.minutes, LONGEST)
  const endsAt = typeof v.endsAt === 'number' && Number.isFinite(v.endsAt) ? v.endsAt : null
  const left = typeof v.left === 'number' && Number.isFinite(v.left) ? Math.min(minutes * 60_000, Math.max(0, v.left)) : null
  if (!kind || !minutes || (endsAt === null) === (left === null)) return null
  return { kind, minutes, endsAt, left }
}

function readStart(v: unknown, tasks: Task[]): Start | null {
  if (!isObject(v) || !tasks.some((t) => t.id === v.task)) return null
  const step = text(v.step, LIMITS.step)
  const d = day(v.day)
  return step && d ? { task: v.task as string, step, day: d, over: v.over === true, bone: v.bone === true, why: oneOf(v.why, WHY_IDS), looked: books(v.looked), size: text(v.size, 40) || null } : null
}

function readSeat(v: unknown): Seat | null {
  if (!isObject(v) || typeof v.endsAt !== 'number' || !Number.isFinite(v.endsAt)) return null
  const minutes = count(v.minutes, LONGEST)
  return minutes ? { endsAt: v.endsAt, minutes, hat: text(v.hat, 20) || null } : null
}
