import { dayOf, daysBetween } from './time.ts'
import { suggest } from './steps.ts'
import { BOOKS, LONGEST, SHORTEST, LIMITS, habit, newId, task, type DayLog, type Habit, type Level, type Start, type State, type Task, type Thought, type Timer, type TimerKind } from './state.ts'
import type { Why } from './stuck.ts'
import type { Seat } from './together.ts'
import type { ToolId } from './tools.ts'

/** Every rule of the app, as plain functions from one state to the next. No screen, no storage. */

const ROOM: Record<Level, number> = { low: 3, okay: 5, high: 8 }
const AWAY = 3
export const KENNEL = 12
const MIN = 60_000

/* ---------- days ---------- */

/** Opening the app. A new day clears nothing except what belongs to one day only. */
export function arrive(s: State, t: number): State {
  const today = dayOf(t)
  if (s.seen === today) return s
  const away = daysBetween(s.seen, today)
  return {
    ...s,
    seen: today,
    back: s.back || (s.met && away >= AWAY && has(s, 'welcome')),
    start: null,
    timer: s.timer?.kind === 'start' ? null : s.timer,
  }
}

export const energyToday = (s: State, t: number): Level | null => (s.energy?.day === dayOf(t) ? s.energy.level : null)

export const chooseEnergy = (s: State, t: number, level: Level): State => ({ ...s, energy: { day: dayOf(t), level }, back: false })

/** Without the question every day is an okay one, today too. */
export const askEnergy = (s: State, on: boolean): State => ({ ...s, asks: on, energy: on ? s.energy : null })

/* ---------- the toolbox ---------- */

export const has = (s: State, id: ToolId) => !s.away.includes(id)

/** A tool leaves the app with everything in it, and nothing in it is lost. Only a clock that nobody could see any more stops. */
export function putAway(s: State, id: ToolId): State {
  if (!has(s, id)) return s
  const kind = s.timer?.kind
  const runs = (id === 'focus' && (kind === 'focus' || kind === 'break')) || (id === 'buddy' && kind === 'buddy')
  return { ...(runs ? clearTimer(s) : s), away: [...s.away, id], back: id === 'welcome' ? false : s.back }
}

export const takeOut = (s: State, id: ToolId): State => (has(s, id) ? s : { ...s, away: s.away.filter((x) => x !== id) })

/* ---------- today ---------- */

export const isDone = (x: Task, today: string) => x.done === today
const awake = (x: Task, today: string) => (x.done === null || x.done === today) && (x.rests === null || x.rests <= today)

/** A task that is for today or the next two days comes first. A day that has passed says nothing. */
const soon = (x: Task, today: string) => {
  if (!x.by) return false
  const n = daysBetween(today, x.by)
  return n >= 0 && n <= 2
}

export function todayList(s: State, t: number): { list: Task[]; resting: Task[] } {
  const today = dayOf(t)
  const room = ROOM[energyToday(s, t) ?? 'okay']
  const up = s.tasks.filter((x) => awake(x, today))
  const order = [...up.filter((x) => soon(x, today)), ...up.filter((x) => !soon(x, today))]
  const list = order.slice(0, room)
  const resting = [...order.slice(room), ...s.tasks.filter((x) => x.done === null && x.rests !== null && x.rests > today)]
  return { list, resting }
}

export const findTask = (s: State, id: string | undefined | null) => s.tasks.find((x) => x.id === id) ?? null
export const firstOpen = (s: State, t: number) => todayList(s, t).list.find((x) => !isDone(x, dayOf(t))) ?? null

/** The place Biscuit kept, for whoever comes back after some days: the first open task that has one. */
export const firstKept = (s: State, t: number) => todayList(s, t).list.find((x) => x.spot && !isDone(x, dayOf(t))) ?? s.tasks.find((x) => x.spot && x.done === null) ?? null

/** The step to show: the one saved, or one that fits the words. */
export const stepOf = (x: Task) => x.steps[x.at] ?? suggest(x.title)[0]

/* ---------- tasks ---------- */

type Draft = { title: string; note?: string; steps?: string[]; by?: string | null; fine?: boolean }

const tidySteps = (steps: string[] | undefined) => (steps ?? []).map((x) => x.trim().slice(0, LIMITS.step)).filter(Boolean).slice(0, LIMITS.steps)

export function addTasks(s: State, drafts: Draft[], front = true): { state: State; ids: string[] } {
  const made = drafts
    .filter((d) => d.title.trim())
    .map((d) => {
      const title = d.title.trim().slice(0, LIMITS.title)
      const steps = tidySteps(d.steps)
      return task(title, { note: (d.note ?? '').trim().slice(0, LIMITS.note), steps: steps.length ? steps : suggest(title), by: d.by ?? null, fine: d.fine === true })
    })
  return { state: { ...s, tasks: front ? [...made, ...s.tasks] : [...s.tasks, ...made] }, ids: made.map((x) => x.id) }
}

const change = (s: State, id: string, edit: (x: Task) => Task): State => ({ ...s, tasks: s.tasks.map((x) => (x.id === id ? edit(x) : x)) })

export function editTask(s: State, id: string, d: Draft): State {
  return change(s, id, (x) => {
    const title = d.title.trim().slice(0, LIMITS.title) || x.title
    const given = tidySteps(d.steps)
    // Steps that Biscuit suggested for the old words are suggested again for the new ones.
    const untouched = given.length === 0 || (title !== x.title && given.join('|') === suggest(x.title).join('|'))
    const steps = untouched ? suggest(title) : given
    return { ...x, title, note: (d.note ?? x.note).trim().slice(0, LIMITS.note), steps, at: Math.min(x.at, steps.length - 1), by: d.by === undefined ? x.by : d.by, fine: d.fine ?? x.fine }
  })
}

/** Takes a task away and returns the way to put back only that. */
export function removeTask(s: State, id: string): { state: State; undo: (s: State) => State } {
  const i = s.tasks.findIndex((x) => x.id === id)
  const gone = s.tasks[i]
  const start = s.start?.task === id ? s.start : null
  const state = { ...s, tasks: s.tasks.filter((x) => x.id !== id), start: start ? null : s.start, timer: start && s.timer?.kind === 'start' ? null : s.timer }
  return { state, undo: (now) => (!gone || findTask(now, id) ? now : { ...now, tasks: [...now.tasks.slice(0, i), gone, ...now.tasks.slice(i)] }) }
}

export function tick(s: State, t: number, id: string): State {
  const today = dayOf(t)
  const x = findTask(s, id)
  if (!x || isDone(x, today)) return s
  const next = change(s, id, (y) => ({ ...y, done: today }))
  return log(s.start?.task === id ? endStart(next) : next, t, (d) => ({ ...d, done: d.done + 1, things: d.things.includes(x.title) ? d.things : [...d.things, x.title] }))
}

export function untick(s: State, t: number, id: string): State {
  const x = findTask(s, id)
  if (!x || !isDone(x, dayOf(t))) return s
  const boned = s.boned.day === dayOf(t) && s.boned.ids.includes(id)
  return log(change(s, id, (y) => ({ ...y, done: null })), t, (d) => ({ ...d, done: Math.max(0, d.done - 1), things: boned ? d.things : d.things.filter((w) => w !== x.title) }))
}

export const restUntil = (s: State, id: string, day: string | null): State => change(s, id, (x) => ({ ...x, rests: day }))
export const tieTo = (s: State, id: string, moment: string | null): State => change(s, id, (x) => ({ ...x, moment }))
export const setSteps = (s: State, id: string, steps: string[]): State => change(s, id, (x) => ({ ...x, steps: tidySteps(steps), at: 0 }))

/** Brings a resting task into today, at the top. */
export function wake(s: State, id: string): State {
  const x = findTask(s, id)
  return x ? { ...s, tasks: [{ ...x, rests: null }, ...s.tasks.filter((y) => y.id !== id)] } : s
}

/* ---------- just two minutes ---------- */

const runningTimer = (kind: TimerKind, minutes: number, t: number): Timer => ({ kind, minutes, endsAt: t + minutes * MIN, left: null })

export const hasBone = (s: State, t: number, id: string) => s.boned.day === dayOf(t) && s.boned.ids.includes(id)

/** Starting gives the bone, at once. One bone for each task and day. */
export function begin(s: State, t: number, id: string, step: string, why: Why | null = null): State {
  const x = findTask(s, id)
  if (!x) return s
  const today = dayOf(t)
  const first = !hasBone(s, t, id)
  const start: Start = { task: id, step, day: today, over: false, bone: first, why, looked: x.looks, size: null }
  const next: State = {
    ...change(s, id, (y) => ({ ...y, looks: null })),
    met: true,
    start,
    timer: runningTimer('start', 2, t),
    seat: null,
    bones: s.bones + (first ? 1 : 0),
    boned: { day: today, ids: first ? [...(s.boned.day === today ? s.boned.ids : []), id] : s.boned.ids },
    helped: why ? { ...s.helped, [why]: (s.helped[why] ?? 0) + 1 } : s.helped,
  }
  return log(next, t, (d) => ({ ...d, starts: d.starts + 1, things: d.things.includes(x.title) ? d.things : [...d.things, x.title] }))
}

/** The two minutes are over, or the step was quicker than that. */
export const stepDone = (s: State): State =>
  s.start ? { ...s, start: { ...s.start, over: true }, timer: s.timer?.kind === 'start' ? null : s.timer } : s

/** A smaller step, or one that fits a feeling, comes before the task's own step. It never takes its place. */
const wasExtra = (st: Start, x: Task) => st.step !== stepOf(x)

/** What comes after these two minutes, or null after the last step. */
export function nextStep(s: State): string | null {
  const x = findTask(s, s.start?.task)
  if (!x || !s.start) return null
  return wasExtra(s.start, x) ? stepOf(x) : (x.steps[x.at + 1] ?? null)
}

/** On to the next tiny step, for another two minutes. */
export function keepGoing(s: State, t: number): State {
  if (!s.start) return s
  const x = findTask(s, s.start.task)
  if (!x) return endStart(s)
  const at = wasExtra(s.start, x) ? x.at : Math.min(x.at + 1, Math.max(0, x.steps.length - 1))
  const moved = change(s, x.id, (y) => ({ ...y, at }))
  return { ...moved, start: { ...s.start, step: x.steps[at] ?? stepOf(x), over: false, bone: false, why: null }, timer: runningTimer('start', 2, t) }
}

/** Stopping is fine. The next time begins with the next step. */
export function stopHere(s: State): State {
  const st = s.start
  if (!st) return s
  const x = findTask(s, st.task)
  const moved = x && st.over && !wasExtra(st, x) && x.at < x.steps.length - 1 ? change(s, x.id, (y) => ({ ...y, at: y.at + 1 })) : s
  return endStart(moved)
}

const endStart = (s: State): State => ({ ...s, start: null, timer: s.timer?.kind === 'start' ? null : s.timer })

/** "Where were you?" One line for the next time. An empty one takes it away. */
export const keepPlace = (s: State, id: string, words: string): State => change(s, id, (x) => ({ ...x, spot: words.replace(/\s+/g, ' ').trim().slice(0, LIMITS.spot) }))

/* ---------- how big it looks ---------- */

/** From so many books on something looks big. */
const BIG = 5
const pile = (n: number) => Math.min(BOOKS, Math.max(1, Math.round(n)))

/** How big it looks before the start, in books. */
export const looksLike = (s: State, id: string, n: number): State => change(s, id, (x) => ({ ...x, looks: pile(n) }))

/** The bigger it looks, the smaller the first step: so many sizes below the task's own. */
export const smallerBy = (looks: number | null) => (looks === null || looks < BIG ? 0 : Math.ceil((looks - BIG + 1) / 2))

/** The same question after the first step. The answer can change, but one start is written down once. */
export function looksNow(s: State, n: number): State {
  const st = s.start
  const x = findTask(s, st?.task)
  if (!st?.looked || !x) return s
  const now = pile(n)
  if (st.size && s.sizes.some((y) => y.id === st.size)) return { ...s, sizes: s.sizes.map((y) => (y.id === st.size ? { ...y, now } : y)) }
  const id = newId()
  return { ...s, start: { ...st, size: id }, sizes: [{ id, task: x.id, title: x.title, day: st.day, looked: st.looked, now }, ...s.sizes].slice(0, LIMITS.sizes) }
}

/** What was answered after the first step of this start, if it was. */
export const sizeNow = (s: State) => s.sizes.find((x) => x.id === s.start?.size)?.now ?? null

/**
 * What became of things that looked this big, once they were begun. Only what this person said
 * themselves, the last five of them, and all of those: if starting did not make them clearly
 * smaller, Biscuit promises nothing.
 */
export function shrank(s: State, id: string, looks: number | null): { times: number; from: number; to: number; about: boolean; own: boolean } | null {
  if (looks === null || looks < BIG) return null
  const like = s.sizes.filter((x) => x.looked >= looks - 2).slice(0, 5)
  const own = like.find((x) => x.task === id)
  if (own && own.now <= looks - 2) return { times: 1, from: own.looked, to: own.now, about: false, own: true }
  if (!like.length) return null
  const mean = like.reduce((n, x) => n + x.now, 0) / like.length
  return mean <= looks - 2 ? { times: like.length, from: looks, to: pile(mean), about: like.some((x) => x.now !== pile(mean)), own: false } : null
}

/** How Biscuit says it: their numbers, and nothing else. */
export const remembers = ({ times, from, to, about, own }: NonNullable<ReturnType<typeof shrank>>) =>
  own ? `This one shrank from ${from} to ${to} last time.` : `The last ${times === 1 ? 'one' : times} like this shrank to ${about ? 'about ' : ''}${to}.`

/* ---------- timers ---------- */

export const leftOf = (x: Timer | null, t: number) => (!x ? 0 : x.endsAt === null ? (x.left ?? 0) : Math.max(0, x.endsAt - t))
export const isRunning = (x: Timer | null) => x !== null && x.endsAt !== null

export const startTimer = (s: State, t: number, kind: TimerKind, minutes: number): State => ({ ...(s.start ? endStart(s) : s), seat: null, timer: runningTimer(kind, minutes, t) })

export const pauseTimer = (s: State, t: number): State => (s.timer?.endsAt ? { ...s, timer: { ...s.timer, left: leftOf(s.timer, t), endsAt: null } } : s)

export const resumeTimer = (s: State, t: number): State => (s.timer && s.timer.left !== null ? { ...s, timer: { ...s.timer, endsAt: t + s.timer.left, left: null } } : s)

export const clearTimer = (s: State): State => ({ ...s, timer: null, seat: null })

/** Five minutes of rest, ten after a long round, and fifteen after a very long one. */
export const restAfter = (minutes: number) => (minutes > 75 ? 15 : minutes > 30 ? 10 : 5)

/** One tap less or more: up to five in single minutes, after that in fives. */
export const lessTime = (n: number) => Math.max(SHORTEST, n <= 5 ? n - 1 : Math.ceil(n / 5) * 5 - 5)
export const moreTime = (n: number) => Math.min(LONGEST, n < 5 ? n + 1 : Math.floor(n / 5) * 5 + 5)

/** Called often: when a timer has run out, it is written down once and handed back. */
export function timeUp(s: State, t: number): { state: State; ended: Timer | null } {
  const x = s.timer
  if (!x?.endsAt || x.endsAt > t) return { state: s, ended: null }
  // Minutes belong to the day they ended on. Someone who closed the app long ago gets them too.
  const at = x.endsAt
  const minutes = s.seat ? Math.min(x.minutes, s.seat.minutes) : x.minutes
  const logged = x.kind === 'break' ? s : log(s, at, (d) => ({ ...d, minutes: d.minutes + minutes }))
  const done = x.kind === 'start' && logged.start ? { ...logged, start: { ...logged.start, over: true } } : logged
  return { state: { ...done, timer: null, seat: null }, ended: x }
}

/** Sitting down with a friend: the clock ends when theirs does, however late we are. The desk comes back for it, if it was put away. */
export function sitDown(s: State, t: number, seat: Seat): State {
  const left = seat.endsAt - t
  if (left <= 0) return s
  return { ...takeOut(s.start ? endStart(s) : s, 'buddy'), seat, timer: { kind: 'buddy', minutes: Math.max(1, Math.min(seat.minutes, Math.round(left / MIN))), endsAt: seat.endsAt, left: null } }
}

/* ---------- thoughts, habits, notes ---------- */

/** New thoughts need a place where they can be seen, so the brain dump comes back for them. */
export function park(s: State, words: string[]): State {
  const made: Thought[] = words.map((w) => w.trim().slice(0, LIMITS.thought)).filter(Boolean).map((text) => ({ id: newId(), text }))
  return made.length ? { ...takeOut(s, 'dump'), thoughts: [...made, ...s.thoughts] } : s
}

export function dropThought(s: State, id: string): { state: State; undo: (s: State) => State } {
  const i = s.thoughts.findIndex((x) => x.id === id)
  const gone = s.thoughts[i]
  return {
    state: { ...s, thoughts: s.thoughts.filter((x) => x.id !== id) },
    undo: (now) => (!gone || now.thoughts.some((x) => x.id === id) ? now : { ...now, thoughts: [...now.thoughts.slice(0, i), gone, ...now.thoughts.slice(i)] }),
  }
}

export function addHabit(s: State, name: string, fine = false): State {
  const clean = name.trim().slice(0, LIMITS.habit)
  return clean ? { ...s, habits: [...s.habits, habit(clean, { fine })] } : s
}

export function tapHabit(s: State, t: number, id: string): State {
  const today = dayOf(t)
  return { ...s, habits: s.habits.map((h): Habit => (h.id !== id ? h : h.done === today ? { ...h, done: null, times: Math.max(0, h.times - 1) } : { ...h, done: today, times: h.times + 1 })) }
}

export function removeHabit(s: State, id: string): { state: State; undo: (s: State) => State } {
  const i = s.habits.findIndex((x) => x.id === id)
  const gone = s.habits[i]
  return {
    state: { ...s, habits: s.habits.filter((x) => x.id !== id) },
    undo: (now) => (!gone || now.habits.some((x) => x.id === id) ? now : { ...now, habits: [...now.habits.slice(0, i), gone, ...now.habits.slice(i)] }),
  }
}

/* ---------- looking back ---------- */

const EMPTY: DayLog = { starts: 0, done: 0, minutes: 0, things: [] }

export function log(s: State, t: number, edit: (d: DayLog) => DayLog): State {
  const today = dayOf(t)
  const day = edit(s.days[today] ?? EMPTY)
  return { ...s, days: { ...s.days, [today]: { ...day, things: day.things.slice(0, 30) } } }
}

/** The last seven days, only what happened. Empty days are not in it. */
export function week(s: State, t: number): { starts: number; done: number; minutes: number; days: { day: string; log: DayLog }[] } {
  const today = dayOf(t)
  const days = Object.entries(s.days)
    .filter(([d, l]) => daysBetween(d, today) >= 0 && daysBetween(d, today) < 7 && (l.starts > 0 || l.done > 0 || l.minutes > 0))
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .map(([day, l]) => ({ day, log: l }))
  const sum = (k: 'starts' | 'done' | 'minutes') => days.reduce((n, d) => n + d.log[k], 0)
  return { starts: sum('starts'), done: sum('done'), minutes: sum('minutes'), days }
}

/** The last piles of these seven days, the newest first. */
export const lately = (s: State, t: number) => s.sizes.filter((x) => daysBetween(x.day, dayOf(t)) >= 0 && daysBetween(x.day, dayOf(t)) < 7).slice(0, 5)

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve']
export const inWords = (n: number) => WORDS[n] ?? String(n)
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
