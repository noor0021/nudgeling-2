import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react'
import { DEMO } from '../app/store.ts'
import { now } from '../app/time.ts'

export type Light = 'day' | 'evening' | 'night'

/** The sky outside. The sample day is always daytime, unless the address asks for another. */
function lightNow(): Light {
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
  const [real, set] = useState(lightNow)
  const light = usePassing()?.light ?? real
  useEffect(() => {
    const t = setInterval(() => set(lightNow()), 30_000)
    return () => clearInterval(t)
  }, [])
  // The words on the sky have to know it too: they are light at night.
  useLayoutEffect(() => {
    document.documentElement.dataset.light = light
  }, [light])
  return light
}
