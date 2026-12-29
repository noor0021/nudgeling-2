import { clamp } from '../ui/motion.ts'
import type { Pose } from './Biscuit.tsx'

/* How Biscuit gets from one place to another: in the picture, and on the hill of the tour. */

export type Spot = { x: number; y: number }
export type Place = Spot & { k: number }

/** Where something is drawn at this very moment, even halfway through a move. */
export function whereNow(el: HTMLElement): Place {
  const now = getComputedStyle(el)
  const m = new DOMMatrixReadOnly(now.transform)
  const [x = 0, y = 0] = now.translate === 'none' ? [] : now.translate.split(' ').map(parseFloat)
  return { x: m.e + x, y: m.f + y, k: m.a || 1 }
}

/** `step` is how long one round of steps takes, in ms. */
export type Gait = { pose: Pose; step?: number } | null

/** How far one round of steps carries him, on his own drawing. That way a paw on the grass stays where it is. */
const STRIDE = { walk: 62, run: 98 }
/** How far he comes in a millisecond, on his own drawing. */
export const SPEED = { walk: 0.21, run: 0.38 }
/** In the middle of the way he is this much faster than on average. */
const PEAK = 1.21
export const stepFor = (pose: 'walk' | 'run', way: number, ms: number) => clamp(230, (STRIDE[pose] * ms) / (way * PEAK), 520)

/** He starts gently, goes at one even speed, and slows down at the end. */
export function trot(el: HTMLElement, from: Place, to: Spot, ms: number, delay: number) {
  const at = (p: number) => `translate3d(${from.x + (to.x - from.x) * p}px, ${from.y + (to.y - from.y) * p}px, 0) scale(${from.k + (1 - from.k) * p})`
  const a = el.animate(
    [
      { transform: at(0), easing: 'cubic-bezier(.33, 0, .67, .33)' },
      { transform: at(0.0605), offset: 0.1, easing: 'linear' },
      { transform: at(0.849), offset: 0.75, easing: 'cubic-bezier(.33, .67, .67, 1)' },
      { transform: at(1) },
    ],
    { duration: ms, delay, fill: 'backwards' },
  )
  a.id = 'glide'
  return a
}
