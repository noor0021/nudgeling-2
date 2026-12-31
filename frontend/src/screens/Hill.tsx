import { memo, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { flushSync } from 'react-dom'
import { isWinter } from '../app/state.ts'
import { useApp } from '../app/store.ts'
import { talkTime } from '../ui/Bubble.tsx'
import { clamp, onPage, still, wait } from '../ui/motion.ts'
import { Biscuit, type Mood } from '../world/Biscuit.tsx'
import { SPEED, stepFor, trot, whereNow, type Gait } from '../world/gait.ts'
import { Grown, crest, frozen, type Plant } from '../world/Life.tsx'
import { cold, lit, useLight } from '../world/light.ts'
import type { Mouth } from '../world/stage.ts'
import { Shade } from '../world/World.tsx'

/** After this many pixels the hill looks the same again, so it can go on forever. */
const PERIOD = 420
/** How far it passes by from one chapter to the next. */
const PASS = 156
/** Wide enough for a tablet, and for the part that is still to come. */
const LONG = PERIOD * 5

const ridge = (high: number, late: number) => {
  let d = `M${-late} 0`
  for (let x = -late; x < LONG; x += PERIOD) d += `C${x + 70} ${-high} ${x + 140} ${-high} ${x + 210} 0C${x + 280} ${high} ${x + 350} ${high} ${x + 420} 0`
  return `${d}V400H${-late}Z`
}
const NEAR = ridge(13, 60)
const FAR = ridge(15, 250)
/** in pixels from the left */
const GROWS: Plant[] = [[18, 'grass', 1, 0], [64, 'daisy', 0.86, 15], [112, 'grass', 0.8, 0], [126, 'grass', 0.6, 0], [170, 'tulip', 0.86, 19], [214, 'grass', 1.05, 0], [268, 'bell', 0.84, 13], [306, 'grass', 0.8, 0], [352, 'daisy', 0.8, 20], [396, 'grass', 0.95, 0]]
const Plants = memo(({ winter }: { winter: boolean }) =>
  [0, 1, 2, 3, 4].flatMap((round) =>
    GROWS.map(([px, kind, size, down]) => {
      const x = px + round * PERIOD
      return <Grown key={x} plant={[x / LONG, winter ? frozen(kind) : kind, size, 0]} top={crest(NEAR, x) + down} wind={3} />
    }),
  ),
)

/**
 * The guide on a phone. He sits on a hill of his own in front of the page, and when he goes on to the
 * next chapter he walks, and the hill passes by under him.
 */
export function Hill({ chapter, mood, bone, says, gaze, onMouth }: { chapter: number; mood: Mood; bone: boolean; says: string | null; gaze: { lx: number; ly: number } | null; onMouth: (m: Mouth) => void }) {
  const wears = useApp((s) => s.wears)
  const winter = useApp(isWinter)
  const light = useLight()
  const near = useRef<HTMLDivElement>(null)
  const far = useRef<HTMLDivElement>(null)
  const dog = useRef<HTMLDivElement>(null)
  const [gait, setGait] = useState<Gait>(null)
  const [side, setSide] = useState<{ right: boolean; tuck?: boolean; now?: boolean }>({ right: false })
  const walk = useRef(0)
  const facing = useRef(false)

  // Where his mouth is, for the bubble.
  useLayoutEffect(() => {
    const look = () => {
      const el = dog.current
      if (!el) return
      const { x, y } = onPage(el)
      const k = parseFloat(getComputedStyle(el).getPropertyValue('--size')) / 160
      onMouth({ x, y: y - 79 * k, k, side: 'left', fixed: true, from: Math.max(14, innerWidth / 2 - 262), to: innerWidth })
    }
    look()
    addEventListener('resize', look)
    return () => removeEventListener('resize', look)
  }, [onMouth])

  const was = useRef(chapter)
  useLayoutEffect(() => {
    if (was.current === chapter) return
    const right = chapter > was.current
    was.current = chapter
    const mine = ++walk.current
    const on = () => mine === walk.current
    const pass = (el: HTMLElement, by: number, ms: number, late: number) => {
      let from = whereNow(el).x
      const to = from + (right ? -by : by)
      // It looks the same a whole period further on. So it never runs out.
      const jump = to < -PERIOD * 1.5 ? PERIOD : to > 0 ? -PERIOD : 0
      from += jump
      el.getAnimations().forEach((a) => a.id === 'glide' && a.cancel())
      el.style.transform = `translate3d(${to + jump}px, 0, 0)`
      if (ms) trot(el, { x: from, y: 0, k: 1 }, { x: to + jump, y: 0 }, ms, late)
    }
    if (still()) return void [near, far].forEach((el) => pass(el.current!, PASS, 0, 0))

    const k = parseFloat(getComputedStyle(dog.current!).getPropertyValue('--size')) / 160
    const ms = clamp(620, PASS / k / SPEED.walk, 1200)
    /** He looks at us for a moment and pulls in his tail. That is when he can be mirrored without anybody seeing it. */
    const face = async (to: boolean) => {
      if (facing.current === to) return
      setSide({ right: !to, tuck: true })
      await wait(110)
      if (!on()) return
      facing.current = to
      flushSync(() => setSide({ right: to, tuck: true, now: true }))
      void dog.current?.offsetWidth
      setSide({ right: to })
    }
    const late = facing.current === right ? 0 : 110
    pass(near.current!, PASS, ms, late)
    pass(far.current!, PASS * 0.55, ms, late)
    void (async () => {
      setGait(null)
      await face(right)
      if (!on()) return
      setGait({ pose: 'walk', step: stepFor('walk', PASS / k, ms) })
      await wait(ms - 110)
      if (!on()) return
      setGait(null)
      await wait(300)
      if (on()) await face(false)
    })()
  }, [chapter])

  // He talks as long as somebody needs to read it.
  const [talking, setTalking] = useState(false)
  useEffect(() => {
    if (!says || still()) return
    setTalking(true)
    const t = setTimeout(() => setTalking(false), talkTime(says))
    return () => {
      clearTimeout(t)
      setTalking(false)
    }
  }, [says])

  const colour = (what: 'far' | 'near', c: string) => lit(light, what, winter ? cold(what, c) : c, winter)
  const colours = { '--near': colour('near', '#c9dfc8'), '--far': colour('far', '#dcebd9'), '--grass': lit(light, 'near', winter ? '#a3bfc4' : '#a9c9ad', winter) } as CSSProperties
  return (
    <div className="t-hill" style={colours} aria-hidden="true">
      <div ref={far} className="t-land t-far">
        <svg width={LONG} height="400">
          <path d={FAR} />
        </svg>
      </div>
      <div ref={near} className="t-land t-near" style={{ width: LONG }}>
        <svg width={LONG} height="400">
          <path d={NEAR} />
        </svg>
        <Plants winter={winter} />
      </div>
      <div ref={dog} className="w-actor t-dog" style={{ '--lx': gait ? undefined : gaze?.lx, '--ly': gait ? undefined : gaze?.ly } as CSSProperties}>
        <Shade pose={gait?.pose ?? 'sit'} right={side.right} />
        <div className="w-turn" data-right={side.right || undefined} data-tuck={side.tuck || undefined} data-now={side.now || undefined} style={gait?.step ? ({ '--pace': `${Math.round(gait.step)}ms` } as CSSProperties) : undefined}>
          <Biscuit pose={gait?.pose ?? 'sit'} mood={mood} bone={bone} wears={wears} winter={winter} talking={talking} />
        </div>
      </div>
    </div>
  )
}
