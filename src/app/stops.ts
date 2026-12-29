import type { Mood } from '../world/Biscuit.tsx'
import type { Route } from '../ui/route.ts'
import { SKIES, sample, type Sky, type State } from './state.ts'
import { stepOf } from './rules.ts'
import { smaller } from './steps.ts'

/**
 * Where Biscuit stops when he shows somebody around: only the main things, so that it is over in a
 * minute. The rest is said by a hint when it is needed (ui/Bubble.tsx), or by the screen itself. He
 * points at the real app with his paw and says one short thing. It has to be true: whoever changes
 * a screen looks here too. The day in it is made up, and nothing of it is kept.
 */
export type Stop = {
  chapter: number
  /** the screen. `side`: the settings lie over it. */
  on: Route
  side?: true
  /** what he shows. Several things are lit as one. */
  at: string
  /** the exact place for his paw, if it is only a part of that */
  paw?: string
  /** something else that is lit, because it changes with it */
  also?: string
  /** what his paw taps on the screen before, to get here */
  via?: string
  says: string
  /** the rest of the screen stays bright */
  all?: true
  taps?: Tap[]
  mood?: Mood
  bone?: true
}

/** One tap of his paw, and what comes of it. `on`: what he taps, if it is not what he points at. Every tap finds the day untouched. */
type Tap = { on?: string; then: (s: State, t: number) => State }

/** `tip`: the hint on this screen, which nobody needs any more after this. */
export const CHAPTERS = [
  { name: 'Today', tip: 'today' },
  { name: 'Settings', tip: null },
  { name: 'Tools', tip: 'tools' },
  { name: 'Bones', tip: 'bones' },
  { name: 'Safe', tip: null },
] as const

type Part = Omit<Stop, 'chapter'>
const tile = (id: string) => `.tile[href="#/${id}"]`
const tab = (id: string) => `.nav a[href="#/${id}"]`
const chip = (n: number) => `.stage .chips > :nth-child(${n})`
const as = (s: State): State => s
/** The first step of the first task, `n` sizes smaller. */
const less = (n: number) => (s: State): State => ({
  ...s,
  tasks: s.tasks.map((x, i) => (i ? x : { ...x, steps: x.steps.map((step, k) => (k === x.at ? smaller(stepOf(x), n) : step)) })),
})
const wearing = (id: string): Tap => ({ then: (s) => ({ ...s, wears: id }) })

const TODAY: Part[] = [
  { on: 'energy', at: '.levels', paw: '.level:first-child', all: true, mood: 'joy', says: 'Come along! I made up a day. It begins with your energy: low shows 3 tasks, high 8.' },
  { on: 'today', via: '.level:first-child', at: '.task:first-child', paw: '.task:first-child .task-bone', says: 'Tap a task, and we start with just two minutes. Tap its circle when it’s done.' },
  { on: 'start', via: '.task:first-child .task-main', at: '.stage .chips > *', paw: chip(1), also: '.step', taps: [{ then: less(0) }, { then: less(1) }], says: 'Still too big? I make it smaller. And if you’re stuck, we find a way in together.' },
  { on: 'today', via: '.back', at: chip(2), mood: 'listen', says: 'Is it all too much? Empty your head here, and I make a short list of it.' },
]

/** Every sky once, and at the end the one this person has. */
const skies = (own: Sky): Tap[] =>
  [1, 2, 3, 4].map((n) => {
    const at = (SKIES.indexOf(own) + n) % 4
    return { on: `.sky:nth-child(${at + 1})`, then: (s) => ({ ...s, sky: SKIES[at] }) }
  })
const settings = (own: Sky): Part[] => [
  { on: 'today', side: true, via: '.menu', at: '.skies', taps: skies(own), says: 'In the settings you choose the sky, my sounds, and whether an AI may help me.' },
]

const TOOLS: Part[] = [
  { on: 'tools', via: tab('tools'), at: '.tile:nth-child(-n + 4)', mood: 'joy', taps: ['music', 'focus', 'buddy'].map((id) => ({ on: tile(id), then: as })), says: 'The Toolbox: music, a focus timer, a desk to study with a friend. Take what helps.' },
]

const BONES: Part[] = [
  { on: 'bones', via: tab('bones'), at: chip(1), all: true, mood: 'joy', bone: true, taps: ['shades', 'scarf', 'frog', 'pack', 'cape'].map(wearing), says: 'Starting earns bones, and bones bring me clothes. How do I look?' },
]

const safe = (met: boolean): Part[] => [
  { on: 'safe', via: tab('safe'), at: '.diary', all: true, mood: 'calm', says: `The Safe Corner is for heavy moments: write, or breathe with me. ${met ? 'I’m always here.' : 'Now it’s your turn!'}` },
]

/** `met`: somebody who knows him already. */
export const stopsFor = (how: { sky: Sky; met: boolean }): Stop[] =>
  [TODAY, settings(how.sky), TOOLS, BONES, safe(how.met)].flatMap((list, chapter) => list.map((x) => ({ ...x, chapter })))

/** The day he shows: the one of the design, with the sky, the sounds and the letters this person chose. */
export const madeUp = ({ sounds, moves, hints, large, sky, wears, ai, aiBy, tells, ahead }: State, today: string): State => ({
  ...sample(today),
  energy: { day: today, level: 'low' },
  ...{ sounds, moves, hints, large, sky, wears, ai, aiBy, tells, ahead },
})
