import type { Mood } from '../world/Biscuit.tsx'
import type { Route } from '../ui/route.ts'
import { SKIES, sample, type Sky, type State } from './state.ts'
import { stepOf, tick } from './rules.ts'
import { smaller } from './steps.ts'

/**
 * Where Biscuit stops when he shows everything, in the order in which somebody meets it. He points
 * at the real app with his paw and says one short thing. It has to be true: whoever changes a
 * screen looks here too. The day in it is made up, and nothing of it is kept.
 */
export type Stop = {
  chapter: number
  /** the screen. `side`: the settings lie over it. `tabs`: the navigation comes up, also on phones. */
  on: Route
  side?: true
  tabs?: true
  /** what he shows. Several things are lit as one. Without it he only talks. */
  at?: string
  /** the exact place for his paw, if it is only a part of that */
  paw?: string
  /** something else that is lit, because it changes with it */
  also?: string
  /** what his paw taps on the screen before, to get here */
  via?: string
  says: string
  /** the first look at a place: all of it stays bright */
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
  { on: 'energy', at: 'h1', all: true, mood: 'joy', says: 'Come along! I made up a day to show you everything. It begins with this question.' },
  { on: 'energy', at: '.levels', paw: '.level:first-child', says: 'Low shows you 3 tasks, okay 5, high 8. You can change it as often as you like.' },
  { on: 'today', via: '.level:first-child', at: '.task:first-child', paw: '.task:first-child .task-bone', says: 'Tap a task, and we start with just two minutes. Starting earns its bone.' },
  { on: 'today', at: '.task:first-child .tick svg', mood: 'joy', taps: [{ then: (s, t) => tick(s, t, s.tasks[0].id) }, { then: as }], says: 'Is it done? Then tap its circle. Tap again if that was a mistake.' },
  { on: 'today', at: '.resting', says: 'What doesn’t fit into today rests here. Nothing is ever overdue.' },
  { on: 'today', at: chip(1), says: 'Something new? Its name is enough. I’ll find the first tiny step.' },
  { on: 'today', at: chip(2), mood: 'listen', says: 'Is it all too much? Empty your head here, and I make a short list of it.' },
  { on: 'today', at: '.today-go', says: 'No idea how to begin? This button makes the first task tiny.' },
  { on: 'start', via: '.today-go', at: '.step', says: 'One tiny step, and nothing else to look at. Two minutes are enough.' },
  { on: 'start', at: chip(1), also: '.step', taps: [{ then: less(0) }, { then: less(1) }], says: 'Still too big? I can make it smaller, again and again.' },
  { on: 'start', at: chip(2), mood: 'listen', says: 'Something in the way? Tell me what it is, and we find a way in.' },
  { on: 'start', at: '.head-action', says: 'Here you can change its words, give it a day, or delete it.' },
  { on: 'start', at: '.btn-big', mood: 'joy', bone: true, says: 'Press start, and I fetch you a bone. For starting, not for finishing!' },
]

const row = (group: number, from: number, to = from) => `.side-group:nth-child(${group}) .settings > :nth-child(n + ${from}):nth-child(-n + ${to})`
/** Every sky once, and at the end the one this person has. */
const skies = (own: Sky): Tap[] =>
  [1, 2, 3, 4].map((n) => {
    const at = (SKIES.indexOf(own) + n) % 4
    return { on: `.sky:nth-child(${at + 1})`, then: (s) => ({ ...s, sky: SKIES[at] }) }
  })
const settings = (own: Sky, notes: boolean): Part[] => [
  { on: 'today', via: '.back', at: '.menu svg', says: 'Behind this little bone are the settings. Let’s look inside.' },
  { on: 'today', side: true, via: '.menu', at: '.skies', taps: skies(own), says: 'Which sky do you like best? “Outside” goes with the hour.' },
  { on: 'today', side: true, at: row(1, 2, 5), paw: '.side-group:first-child li:nth-child(2) .switch', says: 'Switch my sounds, my movement or my hints off, or make all letters larger.' },
  { on: 'today', side: true, at: '.shelf', paw: '.slot:nth-child(4) svg', taps: [{ then: (s) => ({ ...s, away: ['pick'] }) }, { then: as }], says: 'Tap away the tools you don’t use. What’s in them stays safe.' },
  { on: 'today', side: true, at: row(3, 1, 2), paw: `${row(3, 1)} .switch`, says: 'Should I ask about your energy? And how long is one round of focus?' },
  ...(notes ? [{ on: 'today', side: true, at: row(3, 3), says: 'If you like, your browser tells you when a clock runs out.' } as const] : []),
  { on: 'today', side: true, at: '.side-group:nth-child(3) .settings > :last-child', says: 'An AI can help me sort and shrink things, but only if you say yes.' },
  { on: 'today', side: true, at: row(4, 1), says: 'Did you forget something? Here I show you all of this again.' },
  { on: 'today', side: true, at: '.side-group:nth-child(4) .settings > :nth-child(n + 2)', says: 'Everything you write lives in here. Save a copy, bring it back, or start over.' },
]

const TOOLS: Part[] = [
  { on: 'tools', tabs: true, via: tab('tools'), at: tab('tools'), all: true, mood: 'joy', says: 'Next, the Toolbox! Nothing in here is homework. Take what helps.' },
  { on: 'tools', at: tile('music'), mood: 'jam', says: 'For grey days: soft music, your Spotify, or somebody to talk to.' },
  { on: 'tools', at: tile('focus'), mood: 'sleepy', says: '25 quiet minutes, then a little break. I take a nap meanwhile.' },
  { on: 'tools', at: tile('buddy'), says: 'Side by side it’s easier. I study with you, and a friend can join by link.' },
  { on: 'tools', at: tile('pick'), mood: 'think', says: 'You can’t decide what comes first? Let chance choose.' },
  { on: 'tools', at: tile('dump'), mood: 'listen', says: 'A thought won’t leave you alone? Park it here, and look at it later.' },
  { on: 'tools', at: tile('habits'), says: 'Tiny things for every day, like a glass of water. Missed days reset nothing.' },
  { on: 'tools', at: tile('welcome'), mood: 'joy', says: 'Were you away for a while? No pile is waiting. We just begin again.' },
  { on: 'tools', at: '.tile[href*="~tiny"]', says: 'And this is the two-minute start once more, for whenever you can’t begin.' },
  { on: 'tools', at: tile('safe'), mood: 'calm', says: 'The last one is for heavy thoughts. I’ll show you in a moment.' },
]

const BONES: Part[] = [
  { on: 'bones', tabs: true, via: tab('bones'), at: tab('bones'), all: true, mood: 'joy', bone: true, says: 'My favourite place! Every bone here is a time you started.' },
  { on: 'bones', at: '.box', says: 'Twelve bones fill a kennel, and then a new one begins. They never go away.' },
  { on: 'bones', at: chip(1), mood: 'joy', taps: ['bandana', 'glasses', 'flower', 'beanie', 'cap'].map(wearing), says: 'With the bones come things for me to wear. How do I look?' },
  { on: 'bones', at: chip(2), says: 'Here you see what you did in the last days. Never what you missed.' },
]

const safe = (met: boolean): Part[] => [
  { on: 'safe', tabs: true, via: tab('safe'), at: tab('safe'), all: true, mood: 'calm', says: 'And this is the Safe Corner. It’s always here when something feels heavy.' },
  { on: 'safe', at: '.diary', mood: 'listen', says: 'Write as little as you like. I just listen, and it stays on this device.' },
  { on: 'safe', at: chip(1), mood: 'calm', says: 'Or breathe with me. If it gets very heavy, I show you people who can help.' },
  { on: 'safe', all: true, mood: 'joy', says: met ? 'That was everything! I’m here whenever you need me.' : 'That was everything! Now it’s your turn, with one small thing.' },
]

/** `notes`: this browser can say when the time is up. `met`: somebody who knows him already. */
export const stopsFor = (how: { sky: Sky; notes: boolean; met: boolean }): Stop[] =>
  [TODAY, settings(how.sky, how.notes), TOOLS, BONES, safe(how.met)].flatMap((list, chapter) => list.map((x) => ({ ...x, chapter })))

/** The day he shows: the one of the design, with the sky, the sounds and the letters this person chose. */
export const madeUp = ({ sounds, moves, hints, large, sky, wears, ai, aiBy, tells, ahead }: State, today: string): State => ({
  ...sample(today),
  energy: { day: today, level: 'low' },
  ...{ sounds, moves, hints, large, sky, wears, ai, aiBy, tells, ahead },
})
