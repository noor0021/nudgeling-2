import { useLayoutEffect, useSyncExternalStore } from 'react'
import type { Mood, Pose } from './Biscuit.tsx'
import type { SceneId } from './scenes.ts'

/** Wide screens, and phones held sideways: content on the left, the picture fills the window. */
export const wide = matchMedia('(min-width: 900px), (min-width: 560px) and (max-height: 500px)')
export const useWide = () => useSyncExternalStore((f) => (wide.addEventListener('change', f), () => wide.removeEventListener('change', f)), () => wide.matches)

/**
 * What the screens tell the picture behind them. A screen says which scene it is and how Biscuit
 * feels; the picture works out how to get there from where it was.
 */
export type Look = {
  scene: SceneId
  mood: Mood
  /** how he sits when he has arrived */
  pose: Pose
  bone: boolean
  /** a second puppy, when someone starts together with a friend */
  friend: { wears: string | null } | null
  /** a short word over his head */
  says: string | null
  /** not here yet: on the first screen he still has to come running */
  away: boolean
  /** the pile of the introduction: next to him, or flying apart */
  pile: 'stands' | 'bursts' | null
}

const PLAIN: Omit<Look, 'scene'> = { mood: 'happy', pose: 'sit', bone: false, friend: null, says: null, away: false, pile: null }

let look: Look = { scene: 'door', ...PLAIN }
const listeners = new Set<() => void>()

export const getLook = () => look
function setLook(change: Partial<Look>) {
  const next = { ...look, ...change }
  if ((Object.keys(next) as (keyof Look)[]).every((k) => next[k] === look[k])) return
  look = next
  for (const f of listeners) f()
}

export const useLook = () =>
  useSyncExternalStore(
    (f) => {
      listeners.add(f)
      return () => listeners.delete(f)
    },
    () => look,
  )

/** For a screen: its scene, and how Biscuit is while it is open. */
export function useWorld(scene: SceneId, how: Partial<Omit<Look, 'scene'>> = {}) {
  const { mood, pose, bone, friend, says, away, pile } = { ...PLAIN, ...how }
  useLayoutEffect(() => setLook({ scene, mood, pose, bone, friend, says, away, pile }), [scene, mood, pose, bone, friend, says, away, pile])
}

/* ---------- things he does once ---------- */

export type Act = 'arrive' | 'hop' | 'fetch' | 'bark' | 'pet' | 'tell' | 'nudge' | 'nights'
type Actor = (act: Act, ms: number) => Promise<void>
let actor: Actor | null = null
export const castAs = (f: Actor | null) => {
  actor = f
}
/** `ms` is how long he talks. `nudge` is done when his head meets the pile, `nights` when it is morning again. */
export const biscuit = (act: Act, ms = 0): Promise<void> => actor?.(act, ms) ?? Promise.resolve()

/** Whether he is on the picture already. Then he does not need to arrive again. */
let here = false
export const isHere = () => here
export const nowHere = () => {
  here = true
}

/* ---------- what he says ---------- */

export type Side = 'left' | 'right' | 'above' | 'below'
/**
 * Where his mouth is once he sits, how large he is, and on which side of him a bubble has room.
 * Counted on the page, or in the window (`fixed`) where the picture stands still.
 * `from` is where the words of the page end, on wide windows. `to` is where something stands in the way.
 */
export type Mouth = { x: number; y: number; k: number; side: Side; fixed: boolean; from: number; to: number }

let mouth: Mouth | null = null
let telling = false
const hearing = new Set<() => void>()
const listen = (f: () => void) => {
  hearing.add(f)
  return () => void hearing.delete(f)
}

export function setMouth(m: Mouth | null) {
  if (m && mouth && m.side === mouth.side && m.fixed === mouth.fixed && Math.abs(m.x - mouth.x) + Math.abs(m.y - mouth.y) + Math.abs(m.from - mouth.from) + Math.abs(m.to - mouth.to) + 100 * Math.abs(m.k - mouth.k) < 0.5) return
  mouth = m
  for (const f of hearing) f()
}
export const useMouth = () => useSyncExternalStore(listen, () => mouth)

/* ---------- the books somebody piles up themselves ---------- */

/**
 * Where they stand: the middle of the lowest one, how large they are drawn, and how high the free space over
 * it is. `from` is where Biscuit ends. Between him and the pile there is room for a few words, `over` its foot.
 * Counted like `Mouth`.
 */
export type Stand = { x: number; y: number; k: number; high: number; from: number; over: number; fixed: boolean; /** how long the way there takes */ ms: number }
let stand: Stand | null = null
export function setStand(s: Stand | null) {
  if (s && stand && s.fixed === stand.fixed && Math.abs(s.x - stand.x) + Math.abs(s.y - stand.y) + Math.abs(s.from - stand.from) + Math.abs(s.over - stand.over) + Math.abs(s.high - stand.high) + 100 * Math.abs(s.k - stand.k) < 0.5) return
  if (s === stand) return
  stand = s
  for (const f of hearing) f()
}
export const useStand = () => useSyncExternalStore(listen, () => stand)

/** While he explains something, he may step aside for his bubble. */
export function setTelling(on: boolean) {
  if (telling === on) return
  telling = on
  for (const f of hearing) f()
}
export const isTelling = () => telling
export const useTelling = () => useSyncExternalStore(listen, isTelling)

/* ---------- when he shows somebody around ---------- */

/** How he is while he explains something, and where he looks. On phones another one of him does it, in front of the page. */
export type Guide = { mood: Mood; bone: boolean; gaze: { lx: number; ly: number } | null }
let guide: Guide | null = null
export function setGuide(next: Guide | null) {
  guide = next
  for (const f of hearing) f()
}
export const useGuide = () => useSyncExternalStore(listen, () => guide)
