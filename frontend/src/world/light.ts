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

type What = 'sky' | 'far' | 'near'
type Mix = readonly [colour: string, much: number]
/** What the hour makes of the colours of a scene. Biscuit himself is always in a good light. */
const HOUR: Record<'evening' | 'night', Record<What, Mix>> = {
  evening: { sky: ['#f9c4ae', 0.5], far: ['#b9b09f', 0.46], near: ['#8f9d88', 0.44] },
  night: { sky: ['#262a5a', 0.86], far: ['#2a4a66', 0.8], near: ['#213e57', 0.82] },
}
/** Snow takes on much more of the light around it than grass does. */
const SNOWY: typeof HOUR = {
  evening: { sky: ['#f4b7b4', 0.55], far: ['#b592c4', 0.38], near: ['#eebfc6', 0.5] },
  night: { sky: ['#20265a', 0.88], far: ['#374a86', 0.84], near: ['#465d97', 0.84] },
}
export const lit = (light: Light, what: What, colour: string, winter = false) => (light === 'day' ? colour : mix(colour, ...(winter ? SNOWY : HOUR)[light][what]))

/** Every screen keeps a touch of its own colour under the snow. */
const COLD: Record<What, Mix> = { sky: ['#c2d7ec', 0.84], far: ['#cedcec', 0.9], near: ['#e6eef8', 0.92] }
export const cold = (what: What, colour: string) => mix(colour, ...COLD[what])

/** The first and the last line of the sky. In the evening, at night and in winter a second colour runs over it (world.css, winter.css). */
export const skyEnds = (light: Light, sky: string, winter = false) =>
  light === 'evening'
    ? [mix(sky, '#a492d6', 0.5), mix(sky, '#ffdeb4', 0.55)]
    : light === 'night'
      ? [mix(sky, '#1e214e', 0.5), mix(sky, '#8680be', 0.34)]
      : winter
        ? [mix(sky, '#a6c4e4', 0.45), mix(sky, '#ffffff', 0.5)]
        : [sky, sky]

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
