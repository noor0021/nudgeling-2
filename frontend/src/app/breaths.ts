/**
 * Four ways to breathe, each for another moment. In every one of them the breath out is at least as
 * long as the breath in, nothing is held for long, and anybody can stop at any time.
 */
type Beat = {
  word: string
  /** seconds */
  s: number
  /** how large the circle is at the end of it */
  size: number
}
export const SMALL = 0.62

export const BREATHS = [
  {
    id: 'long',
    name: 'Long breath out',
    when: 'When it’s all too much',
    tile: 'lavender',
    note: 'Slower out than in. There is no wrong way.',
    beats: [{ word: 'Breathe in', s: 4, size: 1 }, { word: 'And let it out', s: 6, size: SMALL }],
  },
  {
    id: 'corners',
    name: 'Four corners',
    when: 'Before you start something',
    tile: 'yellow',
    note: 'Four times four, like walking around a square.',
    beats: [{ word: 'Breathe in', s: 4, size: 1 }, { word: 'Hold it softly', s: 4, size: 1 }, { word: 'And let it out', s: 4, size: SMALL }, { word: 'Rest', s: 4, size: SMALL }],
  },
  {
    id: 'sips',
    name: 'Two sips of air',
    when: 'When your heart is racing',
    tile: 'pink',
    note: 'Two small sips through your nose, then a long sigh.',
    beats: [{ word: 'Breathe in', s: 2, size: 0.86 }, { word: 'One more sip', s: 1, size: 1 }, { word: 'And let it out', s: 6, size: SMALL }],
  },
  {
    id: 'hand',
    name: 'Along your hand',
    when: 'When your hands are restless',
    tile: 'mint',
    note: 'Trace your fingers with the other hand, one by one.',
    beats: [{ word: 'Up a finger, breathe in', s: 4, size: 1 }, { word: 'Down again, breathe out', s: 4, size: SMALL }],
    /** a hand is done after five */
    of: 5,
  },
] as const satisfies { id: string; name: string; when: string; tile: string; note: string; beats: Beat[]; of?: number }[]

export type Breath = (typeof BREATHS)[number]
export type BreathId = Breath['id']

/** Where somebody is `t` seconds after the start: which beat, how many seconds of it are left, and which breath it is. */
export function beatAt(b: Breath, t: number): { beat: Beat; left: number; round: number } {
  const beats: readonly Beat[] = b.beats
  const all = beats.reduce((n, x) => n + x.s, 0)
  let rest = t % all
  for (const beat of beats) {
    if (rest < beat.s) return { beat, left: beat.s - rest, round: Math.floor(t / all) + 1 }
    rest -= beat.s
  }
  return { beat: beats[0], left: beats[0].s, round: 1 }
}
