import { useLayoutEffect, useSyncExternalStore } from 'react'
import type { Mood, Pose } from './Biscuit.tsx'
import type { SceneId } from './scenes.ts'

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
}

const PLAIN: Omit<Look, 'scene'> = { mood: 'happy', pose: 'sit', bone: false, friend: null, says: null, away: false }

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
  const { mood, pose, bone, friend, says, away } = { ...PLAIN, ...how }
  useLayoutEffect(() => setLook({ scene, mood, pose, bone, friend, says, away }), [scene, mood, pose, bone, friend, says, away])
}

/* ---------- things he does once ---------- */

export type Act = 'arrive' | 'hop' | 'fetch' | 'bark' | 'pet'
type Actor = (act: Act) => Promise<void>
let actor: Actor | null = null
export const castAs = (f: Actor | null) => {
  actor = f
}
export const biscuit = (act: Act): Promise<void> => actor?.(act) ?? Promise.resolve()

/** Whether he is on the picture already. Then he does not need to arrive again. */
let here = false
export const isHere = () => here
export const nowHere = () => {
  here = true
}
