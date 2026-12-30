import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react'
import type { Sky } from '../app/state.ts'
import { DEMO, useApp } from '../app/store.ts'
import { now } from '../app/time.ts'

export type Light = 'day' | 'evening' | 'night'

/** The sky somebody chose, or else the one outside. The sample day is daytime, unless the address asks for another. */
function lightNow(sky: Sky): Light {
  if (sky !== 'outside') return sky
  const asked = new URLSearchParams(location.search).get('light')
  if (asked === 'night' || asked === 'evening' || asked === 'day') return asked
  if (DEMO) return 'day'
  const d = new Date(now())
  const h = d.getHours() + d.getMinutes() / 60
  return h < 5.5 || h >= 20.5 ? 'night' : h >= 17.25 || h < 6.5 ? 'evening' : 'day'
}

const parts = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))
export const mix = (a: string, b: string, much: number) => {
  const to = parts(b)
  return `#${parts(a).map((v, i) => Math.round(v + (to[i] - v) * much).toString(16).padStart(2, '0')).join('')}`
}

/** What the hour makes of the colours of a scene. Biscuit himself is always in a good light. */
const HOUR = {
  evening: { sky: ['#f9c4ae', 0.5], far: ['#b9b09f', 0.46], near: ['#8f9d88', 0.44] },
  night: { sky: ['#262a5a', 0.86], far: ['#2a4a66', 0.8], near: ['#213e57', 0.82] },
} as const
export const lit = (light: Light, what: 'sky' | 'far' | 'near', colour: string) => (light === 'day' ? colour : mix(colour, ...(HOUR[light][what] as readonly [string, number])))
/** The first and the last line of the sky. In the evening and at night a second colour runs over it (world.css). */
export const skyEnds = (light: Light, sky: string) =>
  light === 'day' ? [sky, sky] : light === 'evening' ? [mix(sky, '#a492d6', 0.5), mix(sky, '#ffdeb4', 0.55)] : [mix(sky, '#1e214e', 0.5), mix(sky, '#8680be', 0.34)]

/** Days that go by in seconds, in the introduction: the light of the moment, and who is up in the sky. */
type Passing = { light: Light; moon: boolean } | null
let passing: Passing = null
const watching = new Set<() => void>()
export function passTo(next: Passing) {
  if (passing === next) return
  passing = next
  for (const f of watching) f()
}
export const usePassing = () => useSyncExternalStore((f) => (watching.add(f), () => void watching.delete(f)), () => passing)

export function useLight(): Light {
  const sky = useApp((s) => s.sky)
  // The hour moves on by itself.
  const [, look] = useState(0)
  useEffect(() => {
    const again = () => look((n) => n + 1)
    const t = setInterval(again, 30_000)
    // Somebody who comes back to an open tab in the evening finds the evening at once.
    document.addEventListener('visibilitychange', again)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', again)
    }
  }, [])
  const light = usePassing()?.light ?? lightNow(sky)
  // The words on the sky have to know it too: they are light at night.
  useLayoutEffect(() => {
    document.documentElement.dataset.light = light
  }, [light])
  return light
}
