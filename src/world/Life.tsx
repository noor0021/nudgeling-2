import { memo, useEffect, useRef, type CSSProperties } from 'react'
import { clamp, useStill, wait } from '../ui/motion.ts'

/*
 * What lives by itself: wind in the grass, petals, fireflies, and a butterfly that Biscuit cannot
 * stop looking at. All of it is behind the words, moves only by transform and opacity, and stays
 * still (or away) when somebody asked for less motion.
 */

type Spot = { x: number; y: number }

/** How high a hill is at a place, read from its own path. Only the part before V is the crest. */
export function crest(path: string, x: number) {
  const n = path.split('V')[0].match(/-?\d+/g)!.map(Number)
  for (let i = 0; i + 7 < n.length; i += 6) {
    const [ax, ay, bx, by, cx, cy, dx, dy] = n.slice(i, i + 8)
    if (x > dx) continue
    const at = (t: number, a: number, b: number, c: number, d: number) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d
    let low = 0
    let high = 1
    for (let k = 0; k < 20; k++) {
      const t = (low + high) / 2
      if (at(t, ax, bx, cx, dx) < x) low = t
      else high = t
    }
    return at(low, ay, by, cy, dy)
  }
  return n[n.length - 1]
}

type Kind = 'grass' | 'daisy' | 'tulip' | 'bell'
/** where it grows (0 to 1 from the left), what, its size, and how far below the crest it stands */
export type Plant = [x: number, kind: Kind, size: number, down: number]

const FEW: Record<'far' | 'near', Plant[]> = {
  far: [[0.05, 'grass', 0.9, 0], [0.12, 'daisy', 0.72, 17], [0.31, 'grass', 0.75, 0], [0.47, 'tulip', 0.7, 22], [0.62, 'grass', 0.85, 0], [0.655, 'grass', 0.6, 0], [0.83, 'daisy', 0.66, 15], [0.94, 'grass', 0.95, 0]],
  near: [[0.035, 'tulip', 0.95, 15], [0.09, 'grass', 1.1, 0], [0.24, 'grass', 0.8, 0], [0.275, 'daisy', 0.9, 13], [0.58, 'grass', 1, 0], [0.72, 'bell', 0.95, 12], [0.765, 'grass', 0.75, 0], [0.9, 'daisy', 1, 19], [0.965, 'grass', 1.1, 0]],
}
const MANY: Record<'far' | 'near', Plant[]> = {
  far: [[0.02, 'grass', 1.4, 0], [0.07, 'daisy', 1.1, 26], [0.13, 'grass', 1.1, 0], [0.215, 'grass', 1.4, 0], [0.235, 'grass', 0.9, 0], [0.32, 'tulip', 1.1, 30], [0.41, 'grass', 1.3, 0], [0.49, 'daisy', 1.05, 24], [0.55, 'grass', 1, 0], [0.66, 'bell', 1.1, 28], [0.715, 'grass', 1.4, 0], [0.735, 'grass', 1, 0], [0.84, 'daisy', 1.1, 22], [0.9, 'grass', 1.3, 0], [0.965, 'tulip', 1.1, 26]],
  near: [[0.03, 'grass', 1.8, 0], [0.055, 'daisy', 1.6, 34], [0.15, 'grass', 1.4, 0], [0.25, 'tulip', 1.6, 40], [0.34, 'grass', 1.8, 0], [0.365, 'grass', 1.2, 0], [0.46, 'daisy', 1.5, 52], [0.54, 'grass', 1.5, 0], [0.6, 'bell', 1.6, 30], [0.72, 'grass', 1.7, 0], [0.79, 'daisy', 1.7, 60], [0.845, 'grass', 1.3, 0], [0.865, 'grass', 1.8, 0], [0.92, 'tulip', 1.7, 36], [0.98, 'daisy', 1.4, 28]],
}

/** Grass and flowers on a hill. A gust comes from the left and reaches one after the other. */
export const Plants = memo(function Plants({ on, path, wide }: { on: 'far' | 'near'; path: string; wide: boolean }) {
  return (wide ? MANY : FEW)[on].map((p) => <Grown key={p[0]} plant={p} top={crest(path, p[0] * (wide ? 1600 : 390)) * (wide ? 1.8 : 1) + p[3]} wind={wide ? 2.6 : 1.4} />)
})

/** Large ones at the lower edge of a wide window, closer to us than Biscuit is. */
export const Fore = memo(function Fore() {
  return (
    <div className="w-fore" aria-hidden="true">
      {CLOSE.map((p) => (
        <Grown key={p[0]} plant={p} top={p[3]} wind={2.6} />
      ))}
    </div>
  )
})
const CLOSE: Plant[] = [[0.012, 'grass', 5.2, 4], [0.034, 'daisy', 3.5, 8], [0.056, 'grass', 3.4, 6], [0.885, 'grass', 3.6, 6], [0.912, 'tulip', 3.7, 6], [0.945, 'grass', 5.4, 4], [0.972, 'daisy', 4.1, 4], [0.995, 'grass', 4.4, 8]]

/** `wind`: how many seconds a gust needs from one side to the other. */
export const Grown = ({ plant: [x, kind, size], top, wind }: { plant: Plant; top: number; wind: number }) => (
  <span className="w-plant" style={{ left: `${x * 100}%`, top, scale: String(size), '--late': `${(x * wind - 7).toFixed(2)}s` } as CSSProperties}>
    <svg viewBox="-13 -28 26 28" width="26" height="28">
      {DRAWN[kind]}
    </svg>
  </span>
)

const Petals = ({ of }: { of: string }) => [0, 72, 144, 216, 288].map((a) => <circle key={a} className={of} cy="-4.2" r="3.1" transform={`rotate(${a})`} />)
const DRAWN: Record<Kind, React.ReactNode> = {
  grass: <path className="w-blades" d="M-2.6 1C-3.4-8-7-13-12-15.500C-6.5-15-.8-10 .4 1ZM-1 1C-1.8-9-.9-15 1.2-21C2.9-14 2.9-7 2.2 1ZM.9 1C1.7-6 5-10.5 11-12C6.5-9 4.3-5 3.8 1Z" />,
  daisy: (
    <>
      <path className="w-stem" d="M0 1C-.8-6 .4-11 0-17" />
      <g transform="translate(0 -18)">
        <Petals of="w-white" />
        <circle className="w-yolk" r="2.5" />
      </g>
    </>
  ),
  tulip: (
    <>
      <path className="w-stem" d="M0 1C.8-6-.4-9 0-14M0 0C-1.5-5-4-7-6.5-8" />
      <path className="w-pink" d="M-5.2-23.500C-5.8-16-3.5-13 0-13C3.5-13 5.8-16 5.2-23.500L2.6-20.500L0-24.500L-2.6-20.500Z" />
    </>
  ),
  bell: (
    <>
      <path className="w-stem" d="M0 1C-.8-6 .4-11 0-17" />
      <g transform="translate(0 -18)">
        <Petals of="w-lilac" />
        <circle className="w-yolk" r="2.3" />
      </g>
    </>
  ),
}

/** Petals on the wind by day, and fireflies from the evening on. */
export const Drift = memo(function Drift() {
  if (useStill()) return null
  return (
    <>
      <div className="w-drift" aria-hidden="true">
        {PETALS.map(([y, time, late, fall], i) => (
          <i key={i} style={{ top: `${y}%`, '--time': `${time}s`, '--late': `${late}s`, '--fall': `${fall}px` } as CSSProperties} />
        ))}
      </div>
      <div className="w-glows" aria-hidden="true">
        {GLOWS.map(([x, y, a, b], i) => (
          <i key={i} style={{ left: `${x}%`, bottom: `${y}%`, '--a': `${a}s`, '--b': `${b}s` } as CSSProperties} />
        ))}
      </div>
    </>
  )
})
const PETALS: [y: number, time: number, late: number, fall: number][] = [[16, 19, -2, 210], [34, 24, -15, 150], [52, 17, -9, 120], [8, 27, -21, 320], [44, 22, -5, 170], [26, 30, -12, 260]]
const GLOWS: [x: number, y: number, a: number, b: number][] = [[12, 21, 7, 5.3], [27, 30, 9, 6.1], [44, 17, 8, 5.7], [61, 33, 10, 6.7], [73, 20, 7.6, 5.1], [88, 29, 9.4, 6.3], [36, 38, 11, 7.1], [94, 14, 8.4, 5.9], [54, 11, 9.8, 6.5]]

/* ---------- the butterfly ---------- */

/** The room it has to fly in, and his nose. */
export type Air = { wide: boolean; k: number; left: number; right: number; top: number; low: number; nose: Spot | null }

type Fly = {
  /** where it can fly right now */
  air: () => Air | null
  /** he sits, and nobody wants anything from him */
  rest: boolean
  /** he follows it with his eyes. Null: he looks ahead again. */
  watch: (at: Spot | null) => void
  /** it sits on his nose, or just left */
  onNose: (on: boolean) => void
}

/** A soft curve through the points, with the share of the way for each, so that it flies at an even speed. */
function curve(points: Spot[]) {
  const all: (Spot & { way: number })[] = []
  let way = 0
  const mid = (a: number, b: number, c: number, d: number, t: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)
  for (let i = 0; i < points.length - 1; i++) {
    const b = points[i]
    const c = points[i + 1]
    const a = points[i - 1] ?? b
    const d = points[i + 2] ?? c
    for (let s = i ? 1 : 0; s <= 12; s++) {
      const p = { x: mid(a.x, b.x, c.x, d.x, s / 12), y: mid(a.y, b.y, c.y, d.y, s / 12) }
      const last = all.at(-1)
      if (last) way += Math.hypot(p.x - last.x, p.y - last.y)
      all.push({ ...p, way })
    }
  }
  return { way, frames: all.map((p) => ({ transform: `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`, offset: way ? p.way / way : undefined })) }
}

const between = (a: number, b: number) => a + Math.random() * (b - a)

/** It comes by every now and then. If he sits still, it lands on his nose. */
export function Butterfly({ air, rest, watch, onNose }: Fly) {
  const el = useRef<HTMLDivElement>(null)
  const quiet = useStill()
  const now = useRef({ rest, air, watch, onNose })
  now.current = { rest, air, watch, onNose }

  useEffect(() => {
    const fly = el.current
    if (!fly || quiet) return
    let alive = true
    let trip: Animation | null = null
    let visits = 0

    /** The page has changed since it set off: where grass was, there may be words now. */
    const moved = (a: Air) => {
      const b = now.current.air()
      return !b || b.wide !== a.wide || Math.abs(b.left - a.left) > 4 || Math.abs(b.top - a.top) > 4 || Math.abs(b.low - a.low) > 4
    }
    /** Flies through the points. False if something scared it on the way, or if the page has changed. */
    const go = async (a: Air, points: Spot[], speed: number, easing: string) => {
      const { way, frames } = curve(points)
      const to = points[points.length - 1]
      fly.style.transform = `translate3d(${to.x}px, ${to.y}px, 0)`
      fly.style.setProperty('--tilt', `${to.x > points[0].x ? 20 : -20}deg`)
      const mine = fly.animate(frames, { duration: Math.max(500, way / speed), easing })
      trip = mine
      const eyes = window.setInterval(() => {
        const at = here()
        if (!moved(a)) return now.current.watch(at)
        fly.style.transform = `translate3d(${at.x}px, ${at.y}px, 0)`
        mine.cancel()
      }, 140)
      const done = await mine.finished.then(() => true, () => false)
      clearInterval(eyes)
      return done && alive
    }
    const here = (): Spot => {
      const m = new DOMMatrixReadOnly(getComputedStyle(fly).transform)
      return { x: m.e, y: m.f }
    }
    const some = (a: Air): Spot => ({ x: between(a.left + 30, a.right - 30), y: between(a.top, a.low) })

    const visit = async () => {
      const a = now.current.air()
      if (!a || document.hidden) return
      const fromLeft = Math.random() < 0.5
      const speed = a.wide ? 0.2 : 0.115
      const out = (left: boolean): Spot => ({ x: left ? -50 : a.right + 50, y: between(a.top, a.low) })
      const lands = a.nose !== null && (visits++ === 0 || Math.random() < 0.6)
      fly.style.setProperty('--fly', `${clamp(17, 23 * a.k, 44)}px`)
      fly.dataset.on = ''
      if (lands && a.nose) {
        const above = { x: a.nose.x + (fromLeft ? -34 : 34) * a.k, y: Math.max(a.top, a.nose.y - 40 * a.k) }
        if (await go(a, [out(a.wide ? false : fromLeft), some(a), above], speed, 'linear')) {
          const n = now.current.air()?.nose
          // He may have moved on, or somebody pets him. Then it only passes by.
          if (n && now.current.rest && Math.hypot(n.x - a.nose.x, n.y - a.nose.y) < 2) {
            if (await go(a, [here(), { x: n.x + (fromLeft ? 8 : -8) * a.k, y: Math.max(Math.min(a.top, n.y), n.y - 17 * a.k) }, n], speed * 0.5, 'cubic-bezier(.4, .3, .4, 1)')) {
              now.current.watch(null)
              if (now.current.rest) {
                fly.dataset.sits = ''
                now.current.onNose(true)
                const until = performance.now() + between(2600, 4200)
                // As soon as he does anything else, it is off.
                while (alive && now.current.rest && performance.now() < until) await wait(50)
                now.current.onNose(false)
                delete fly.dataset.sits
              }
            }
          }
        }
      } else await go(a, [out(fromLeft), some(a), some(a)], speed, 'linear')
      if (!alive) return
      const b = now.current.air()
      const at = here()
      // Over words it is simply gone. From the grass, the sky and his nose it flies off.
      if (b && at.x > b.left - 60 && at.y > Math.min(b.top, b.nose?.y ?? b.top) - 4) await go(b, [at, { x: at.x + (fromLeft ? 30 : -30) * b.k, y: Math.max(Math.min(b.top, at.y), at.y - 46 * b.k) }, some(b), out(a.wide ? false : !fromLeft)], speed * 1.15, 'cubic-bezier(.4, .2, .7, .8)')
      now.current.watch(null)
      delete fly.dataset.on
    }

    void (async () => {
      await wait(3200)
      while (alive) {
        await visit()
        await wait(between(6000, 15000))
      }
    })()
    return () => {
      alive = false
      trip?.cancel()
      delete fly.dataset.on
      delete fly.dataset.sits
    }
  }, [quiet])

  return (
    <div ref={el} className="w-fly" aria-hidden="true">
      <div className="w-flit">
        <Wing />
        <Wing right />
        <i />
      </div>
    </div>
  )
}

const Wing = ({ right }: { right?: boolean }) => (
  <svg className={right ? 'w-wing w-wing-right' : 'w-wing'} viewBox="-13 -12 13 24">
    <path className="w-upper" d="M0-1.500C-2-8-7-12-10.5-11C-13.5-10-13 -3.5-9.5-.8C-6.5 1-2.5 1 0-1.500Z" />
    <path className="w-lower" d="M0-.5C-3 .3-8 1-9.3 4C-10.5 7.5-7.5 11-4.5 9.800C-1.8 8.5-.5 4 0-.5Z" />
    <circle className="w-spot" cx="-8.6" cy="-6.6" r="1.7" />
  </svg>
)
