import { memo, type CSSProperties } from 'react'
import { useStill } from '../ui/motion.ts'

/*
 * The winter world, for whoever switches it on: falling snow, a tree with gifts, and at night a few
 * quiet sparks for the new year. Like all of the picture it is behind the words, and moves only by
 * transform and opacity.
 */

/* ---------- snow ---------- */

/** Always the same scatter, so that nothing jumps when the picture is drawn again. */
const luck = (i: number, n: number) => {
  const x = Math.sin(i * 127.1 + n * 311.7) * 43758.5453
  return x - Math.floor(x)
}

const FLAKE = 'M0-9V9M-7.8-4.5L7.8 4.5M7.8-4.5L-7.8 4.5M-2.6-7.6L0-5L2.6-7.6M-2.6 7.6L0 5L2.6 7.6M5.3-6L4.3-2.5L7.9-1.5M-5.3 6L-4.3 2.5L-7.9 1.5M-7.9-1.5L-4.3-2.5L-5.3-6M7.9 1.5L4.3 2.5L5.3 6'

/** The drawing of one flake, 20 wide. */
export const Flake = () => (
  <svg viewBox="-10 -10 20 20" aria-hidden="true">
    <path d={FLAKE} />
  </svg>
)

/**
 * Snow falls behind him, and a little of it in front of him: that makes the picture deep. The first
 * ones are for every window, the rest only for wide ones (world.css).
 */
export const Snow = memo(function Snow({ front = false }: { front?: boolean }) {
  const still = useStill()
  return (
    <div className={`w-snow ${front ? 'w-snow-front' : ''}`} data-rest={still || undefined} aria-hidden="true">
      {Array.from({ length: front ? 12 : 64 }, (_, i) => {
        const near = front ? 0.6 + luck(i, 1) * 0.4 : luck(i, 1) ** 1.7
        const time = front ? 9 - near * 2 : 19 - near * 8.5
        // Every flake has a strip of its own, so they never bunch up.
        const strip = (i * 0.618034) % 1
        const style = {
          left: `${(strip * 100).toFixed(1)}%`,
          '--y': `${(luck(i, 5) * 100).toFixed(0)}%`,
          '--size': `${(front ? 8 + near * 6 : 2.6 + near * 5.2).toFixed(1)}px`,
          '--time': `${time.toFixed(1)}s`,
          '--late': `${(-luck(i, 2) * time).toFixed(1)}s`,
          '--sway': `${(8 + luck(i, 3) * 22).toFixed(0)}px`,
          '--pace': `${(2.4 + luck(i, 4) * 2.6).toFixed(1)}s`,
          '--blow': `${(20 + luck(i, 6) * 50).toFixed(0)}px`,
        } as CSSProperties
        return (
          <i key={i} style={style} data-left={strip < 0.4 || undefined}>
            {front && <Flake />}
          </i>
        )
      })}
    </div>
  )
})

/* ---------- the tree ---------- */

/** How high it is drawn, from the snow to the tip of its star. */
export const TREE = 156

type Dot = [x: number, y: number, colour: string]
/** Three strings of lights, so that they can take turns. */
const LIGHTS: Dot[][] = [
  [[-31, -31, 'gold'], [2, -40, 'ice'], [31, -30, 'rose'], [-23, -64, 'rose'], [11, -63, 'gold'], [-3, -92, 'rose'], [6, -113, 'gold']],
  [[-10, -25, 'rose'], [22, -40, 'gold'], [-19, -46, 'ice'], [-6, -73, 'gold'], [24, -66, 'ice'], [13, -95, 'ice']],
  [[12, -26, 'ice'], [-41, -21, 'ice'], [42, -21, 'gold'], [4, -57, 'rose'], [-12, -82, 'ice'], [9, -80, 'rose'], [-7, -106, 'gold']],
]
const BALLS: Dot[] = [[-21, -29, 'red'], [20, -27, 'lilac'], [-3, -52, 'gold'], [17, -76, 'red'], [-13, -59, 'lilac'], [2, -101, 'red']]

const STAR = 'M0-7.6L2.3-2.7L7.4-2.2L3.6 1.3L4.7 6.4L0 3.8L-4.7 6.4L-3.6 1.3L-7.4-2.2L-2.3-2.7Z'

/** Light that gets weaker towards its edge. */
const Glow = ({ of }: { of: string }) => (
  <radialGradient id={`w-glow-${of}`}>
    <stop offset=".15" stopColor={SHINE[of]} stopOpacity=".95" />
    <stop offset=".5" stopColor={SHINE[of]} stopOpacity=".34" />
    <stop offset="1" stopColor={SHINE[of]} stopOpacity="0" />
  </radialGradient>
)
const SHINE: Record<string, string> = { gold: '#ffe08a', rose: '#ff9f98', ice: '#a9dcff', star: '#ffe28a' }

const Gift = ({ x, y, w, h, kind }: { x: number; y: number; w: number; h: number; kind: string }) => (
  <g className={`w-gift w-gift-${kind}`} transform={`translate(${x} ${y})`}>
    <rect className="w-box" x={-w / 2} y={-h} width={w} height={h} rx="2.5" />
    <rect className="w-lid" x={-w / 2 - 2} y={-h - 5} width={w + 4} height="8" rx="2.5" />
    <rect className="w-ribbon" x="-2.5" y={-h - 5} width="5" height={h + 5} />
    <path className="w-loops" transform={`translate(0 ${-h - 5})`} d="M0 0C-2.5-7-11-9.5-12-5C-12.7-1.5-6 .5 0 0C2.5-7 11-9.5 12-5C12.7-1.5 6 .5 0 0Z" />
  </g>
)

/** A fir with three layers of branches, snow on each of them, and gifts at its foot. It is drawn around its foot. */
export const Tree = memo(function Tree() {
  return (
    <div className="w-fir-in">
      <svg className="w-fir" viewBox="-65 -168 130 184">
        <defs>
          {Object.keys(SHINE).map((k) => (
            <Glow key={k} of={k} />
          ))}
        </defs>
        <ellipse className="w-fir-shade" cy="6" rx="56" ry="7" />
        <rect className="w-trunk" x="-6" y="-18" width="12" height="22" rx="2" />
        <path className="w-tier w-tier-3" d="M0-72C7-58 26-34 50-21C54-18 52-13 47-13C40-13 36-16 32-17C28-11 20-9 14-14C10-8-10-8-14-14C-20-9-28-11-32-17C-36-16-40-13-47-13C-52-13-54-18-50-21C-26-34-7-58 0-72Z" />
        <path className="w-frost" d="M49-17C43-14 37-17 32-19.5C27-13 20-12 14-16.5C10-11-10-11-14-16.5C-20-12-27-13-32-19.5C-37-17-43-14-49-17" />
        <path className="w-tier w-tier-2" d="M0-104C6-92 20-71 38-58C42-55 40-50.5 36-50.5C31-50.5 28-52.5 25-53.5C21-48 15-46.5 10-51C7-46-7-46-10-51C-15-46.5-21-48-25-53.5C-28-52.5-31-50.5-36-50.5C-40-50.5-42-55-38-58C-20-71-6-92 0-104Z" />
        <path className="w-frost" d="M37-54C33-52 29-54 25-56C21-50 15-49 10-53.5C7-48.5-7-48.5-10-53.5C-15-49-21-50-25-56C-29-54-33-52-37-54" />
        <path className="w-tier w-tier-1" d="M0-136C5-125 13-106 26-93C29-90 27.5-86.5 24-86.5C20.5-86.5 18.5-88 16-88.5C13-84.5 9-83.5 6-86.5C4-83-4-83-6-86.5C-9-83.5-13-84.5-16-88.5C-18.5-88-20.5-86.5-24-86.5C-27.5-86.5-29-90-26-93C-13-106-5-125 0-136Z" />
        <path className="w-frost w-frost-1" d="M25-89.5C22-88 19-90 16-91C13-86.5 9-86 6-89C4-85.5-4-85.5-6-89C-9-86-13-86.5-16-91C-19-90-22-88-25-89.5" />
        <path className="w-beads" d="M-34-36C-16-24 14-26 29-42M-25-69C-10-60 10-62 19-75M-14-100C-5-95 6-97 11-106" />
        {BALLS.map(([x, y, colour]) => (
          <g key={x} transform={`translate(${x} ${y})`}>
            <circle className={`w-ball w-ball-${colour}`} r="4.3" />
            <circle className="w-gleam" cx="-1.4" cy="-1.5" r="1.2" />
          </g>
        ))}
        <circle className="w-star-glow" fill="url(#w-glow-star)" cy="-141" r="26" />
        <path className="w-star" d={STAR} transform="translate(0 -141) scale(1.5)" />
        <Gift x={-30} y={7} w={27} h={21} kind="red" />
        <Gift x={29} y={6} w={22} h={29} kind="lilac" />
        <Gift x={2} y={11} w={21} h={14} kind="blue" />
      </svg>
      {LIGHTS.map((dots, i) => (
        <svg key={i} className="w-fir w-lights" viewBox="-65 -168 130 184" style={{ '--i': i } as CSSProperties}>
          {dots.map(([x, y, colour]) => (
            <g key={`${x} ${y}`} className={`w-bulb-${colour}`} transform={`translate(${x} ${y})`}>
              <circle className="w-halo" fill={`url(#w-glow-${colour})`} r="10.5" />
              <circle r="2.9" />
            </g>
          ))}
        </svg>
      ))}
    </div>
  )
})

/* ---------- sparks for the new year ---------- */

type Burst = { at: [x: number, y: number]; wide: [x: number, y: number]; size: number; late: number; colours: [outside: string, inside: string] }
/** where they open, in parts of the free sky of a phone and of a wide window, how large, and when */
const BURSTS: Burst[] = [
  { at: [55, 36], wide: [56, 13], size: 1, late: 0, colours: ['#f8e3a1', '#fffdf8'] },
  { at: [86, 70], wide: [8, 58], size: 0.7, late: 3.1, colours: ['#f3b3ae', '#f8e3a1'] },
  { at: [38, 62], wide: [69, 40], size: 0.62, late: 5.7, colours: ['#cfc5ea', '#d5efff'] },
]
const RAYS = 14
const ring = (from: number, to: number, turn: number) =>
  Array.from({ length: RAYS }, (_, i) => {
    const a = ((i + turn) / RAYS) * 2 * Math.PI
    const at = (r: number) => `${(Math.sin(a) * r).toFixed(1)} ${(-Math.cos(a) * r).toFixed(1)}`
    return `M${at(from)}L${at(to)}`
  }).join('')
const OUTSIDE = ring(58, 82, 0) + ring(95, 95.1, 0)
const INSIDE = ring(28, 44, 0.5) + ring(56, 56.1, 0.5)

/** Small fireworks far away, without a sound. Only at night, and never where somebody wants to concentrate. */
export const Fireworks = memo(function Fireworks() {
  return BURSTS.map(({ at, wide, size, late, colours }) => (
    <div key={late} className="w-burst" style={{ '--x': `${at[0]}%`, '--y': `${at[1]}%`, '--wx': `${wide[0]}%`, '--wy': `${wide[1]}%`, '--big': size, '--late': `${late}s` } as CSSProperties}>
      <i style={{ background: colours[0] }} />
      {[OUTSIDE, INSIDE].map((d, i) => (
        <svg key={d} viewBox="-100 -100 200 200" className={i ? 'w-inside' : 'w-outside'} style={{ stroke: colours[i] }}>
          <path d={d} />
        </svg>
      ))}
    </div>
  ))
})
