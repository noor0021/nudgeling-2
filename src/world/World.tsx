import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { get, useApp } from '../app/store.ts'
import { clamp, EASE, still, wait } from '../ui/motion.ts'
import { bark, pling } from '../ui/sounds.ts'
import { beforeLeaving } from '../ui/route.ts'
import { Biscuit, type Mood, type Pose } from './Biscuit.tsx'
import { Props } from './Props.tsx'
import { SCENES, type Scene } from './scenes.ts'
import { biscuit, castAs, getLook, nowHere, useLook, type Act } from './stage.ts'
import { boop } from './boop.ts'
import { lit, useLight } from './light.ts'

/** Wide screens, and phones held sideways: content on the left, the picture fills the window. */
export const WIDE = '(min-width: 900px), (min-width: 560px) and (max-height: 500px)'
const wide = matchMedia(WIDE)

/** The hill of the design. It starts at the left edge, at height 0, and is 390 wide. */
const HILL = 'M0 0C90-52 170-32 240-8C310 16 350-12 390-34V70H0Z'
/** Rolling land for wide windows, highest where Biscuit stands. */
const FAR = 'M0 24C150-30 320-44 520-6C700 28 820 40 980 4C1130-30 1290-52 1430-30C1510-18 1560-4 1600 8V120H0Z'
const NEAR = 'M0 10C210 46 420 40 640 6C830-24 1010-34 1200-14C1370 4 1490 26 1600 14V120H0Z'

type Spot = { x: number; y: number }
type Plan = { scale: number; sun: (Spot & { on: boolean }) | null; far: number; near: number; anchor: Spot; dog: Spot | null; friend: Spot | null; size: number; wide: boolean }

const DRAWN = 160

function measure(): Plan {
  const look = getLook()
  const scene: Scene = SCENES[look.scene]
  const friend = look.friend !== null
  const page = document.documentElement
  const W = page.clientWidth
  const H = window.innerHeight
  const hasDog = scene.dog
  if (wide.matches && look.scene !== 'door') {
    const column = document.querySelector('.screen:not(.ghost)')?.getBoundingClientRect()
    const left = column ? column.right : W * 0.5
    const free = W - left
    const scale = clamp(0.8, Math.min(free / 330, H / 372), 2.7)
    const ground = H * scene.wide.ground
    const x = left + free * scene.wide.at
    const dog = hasDog ?? { x: 0, y: -60, k: 0.7 }
    // The things around him keep their distance from him, so the drawing is moved as one.
    const own = scene.props?.length ? dog.x : 0
    const k = scene.wide.k * scale
    const spread = k / dog.k
    const anchor = { x: x - (scene.props?.length ? 0 : own), y: ground - dog.y * spread }
    return {
      wide: true,
      scale: spread,
      // Clear of the navigation, whatever the height of the window.
      sun: { x: W * scene.wide.sun[0], y: Math.max(H * (scene.wide.sun[1] + 0.06), H > 500 ? 192 : 130), on: true },
      far: ground - 74 * scale,
      near: ground - 22 * scale,
      anchor,
      dog: { x: anchor.x + (friend ? -66 * spread : own * spread), y: ground },
      friend: friend ? { x: anchor.x + 66 * spread, y: ground } : null,
      size: DRAWN * k * (friend ? 0.86 : 1),
    }
  }
  const scroll = window.scrollY
  const slot = document.querySelector('.screen:not(.ghost) [data-stage]')?.getBoundingClientRect()
  const box = slot ?? new DOMRect(0, H - 200, W, 120)
  const land = document.querySelector('.screen:not(.ghost) [data-land]')?.getBoundingClientRect()
  const column = Math.min(W, 520)
  const sides = (scene.most ?? 1.4) * (W < 600 ? Math.min(1.1, W / 390) : W / 390)
  // More space than in the design makes the picture grow. With less, he only shrinks once his ears would touch what is above.
  const tall = Math.min(scene.room, hasDog ? 12 - hasDog.y + 126 * hasDog.k : scene.room)
  const fits = box.height >= scene.room ? box.height / scene.room : Math.min(1, box.height / tall)
  const scale = clamp(0.5, fits, Math.min(sides, (scene.big ?? 1.87) / (hasDog?.k ?? 1)))
  const base = box.bottom + scroll
  const landBase = land ? land.bottom + scroll : base
  const anchor = { x: box.left + box.width / 2, y: base }
  // On the first page the sun stays above the name, however short the window is.
  const [, top = 0, low = top] = scene.sun ?? []
  const high = look.scene === 'door' ? Math.min(top, H * 0.085) : H <= 750 ? low : top
  const k = hasDog ? hasDog.k * scale : 0
  const side = (column / 390) * (Math.abs(hasDog?.x ?? 0) > 100 ? 1 : scale)
  const feet = hasDog ? base + hasDog.y * scale : base
  return {
    wide: false,
    scale,
    sun: wide.matches ? { x: W * scene.wide.sun[0], y: H * scene.wide.sun[1], on: true } : scene.sun ? { x: W - scene.sun[0] - (W - column) / 2 + Math.max(0, 390 - W) * 0.8, y: high, on: true } : null,
    far: landBase + scene.hills[0] * (land ? 1 : scale),
    near: scene.hills[1] === null ? Math.max(page.scrollHeight, H) + 60 : landBase + scene.hills[1] * scale,
    anchor,
    dog: hasDog ? { x: anchor.x + (friend ? -66 * scale : hasDog.x * side), y: feet } : null,
    friend: friend && hasDog ? { x: anchor.x + 66 * scale, y: feet } : null,
    size: DRAWN * k * (friend ? 0.86 : 1),
  }
}

/** Where something is drawn at this very moment, even halfway through a move. */
function whereNow(el: HTMLElement): { x: number; y: number; k: number } {
  const m = new DOMMatrixReadOnly(getComputedStyle(el).transform)
  return { x: m.e, y: m.f, k: m.a || 1 }
}

type Gait = { pose: Pose; right: boolean } | null

export function World() {
  const look = useLook()
  const scene = SCENES[look.scene]
  const wears = useApp((s) => s.wears)
  const light = useLight()
  const root = useRef<HTMLDivElement>(null)
  const sun = useRef<HTMLDivElement>(null)
  const far = useRef<HTMLDivElement>(null)
  const near = useRef<HTMLDivElement>(null)
  const cast = useRef<HTMLDivElement>(null)
  const dog = useRef<HTMLDivElement>(null)
  const pal = useRef<HTMLDivElement>(null)
  const hop = useRef<HTMLDivElement>(null)
  const air = useRef<HTMLDivElement>(null)

  const [isWide, setWide] = useState(wide.matches)
  const [gait, setGait] = useState<Gait>(null)
  const [barking, setBarking] = useState(false)
  const [word, setWord] = useState<string | null>(null)
  const [extra, setExtra] = useState<{ mood?: Mood; bone?: boolean; took?: boolean }>({})
  const [hearts, setHearts] = useState<number[]>([])

  const plan = useRef<Plan | null>(null)
  const born = useRef(performance.now())
  const scrolled = useRef(0)
  const journey = useRef(0)
  /** counts his walks. Only the newest one may end with him sitting down. */
  const walks = useRef(0)
  const onHisWay = useRef(false)
  const sitDown = () => {
    onHisWay.current = false
    setGait(null)
  }

  /** Moves everything to where it belongs. `ms` 0: at once, as when the window is dragged. */
  const settle = (ms: number, walk: boolean) => {
    const p = measure()
    const first = performance.now() - born.current < 80
    const quiet = still() || first || ms === 0
    const shift = scrolled.current
    scrolled.current = 0
    plan.current = p

    const glide = (el: HTMLElement | null, to: Spot, time: number, easing: string) => {
      if (!el) return null
      const from = whereNow(el)
      const goal = `translate3d(${to.x}px, ${to.y}px, 0)`
      el.getAnimations().forEach((a) => a.id === 'glide' && a.cancel())
      el.style.transform = goal
      if (quiet) return null
      const y = from.y - shift
      if (Math.abs(from.x - to.x) + Math.abs(y - to.y) < 0.5 && from.k === 1) return null
      const a = el.animate([{ transform: `translate3d(${from.x}px, ${y}px, 0) scale(${from.k})` }, { transform: goal }], { duration: time, easing })
      a.id = 'glide'
      return a
    }

    glide(far.current, { x: 0, y: p.far }, ms, EASE.travel)
    glide(near.current, { x: 0, y: p.near }, ms * 1.12, EASE.travel)
    const s = sun.current
    if (s) {
      const now = whereNow(s)
      glide(s, p.sun ?? { x: now.x, y: now.y - shift }, ms * 1.25, EASE.travel)
      s.style.opacity = p.sun ? '1' : '0'
    }
    if (cast.current) {
      cast.current.style.transform = `translate3d(${p.anchor.x}px, ${p.anchor.y}px, 0)`
      cast.current.style.setProperty('--s', String(p.scale))
    }

    for (const [el, to] of [
      [dog.current, p.dog],
      [pal.current, p.friend],
    ] as const) {
      if (!el) continue
      const shown = to !== null && !(getLook().away && el === dog.current)
      const wasGone = el.classList.contains('away')
      el.style.opacity = shown ? '1' : '0'
      el.classList.toggle('away', !shown)
      if (!to) continue
      if (shown && el === dog.current) nowHere()
      const before = Number(el.style.getPropertyValue('--size').replace('px', '')) || p.size
      const from = whereNow(el)
      const goal = `translate3d(${to.x}px, ${to.y}px, 0)`
      const y = from.y - shift
      const far = Math.hypot(to.x - from.x, to.y - y)
      el.getAnimations().forEach((a) => a.id === 'glide' && a.cancel())
      el.style.setProperty('--size', `${p.size}px`)
      el.style.transform = goal
      if (quiet || wasGone) {
        if (el === dog.current) sitDown()
        if (still() && walk && !first) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180 })
        continue
      }
      // The room may still change while he is walking. Then he walks on, to the new place.
      const isDog = el === dog.current
      const trot = isDog && far > 26 && (walk || onHisWay.current)
      const time = trot ? clamp(430, far * 1.55, 900) : Math.min(ms, 420)
      const a = el.animate([{ transform: `translate3d(${from.x}px, ${y}px, 0) scale(${(from.k * before) / p.size})` }, { transform: goal }], { duration: time, easing: trot ? 'cubic-bezier(.4, .1, .4, 1)' : EASE.out })
      a.id = 'glide'
      if (trot) {
        const mine = ++walks.current
        onHisWay.current = true
        setGait({ pose: far > 420 ? 'run' : 'walk', right: to.x > from.x })
        a.finished.then(() => mine === walks.current && sitDown()).catch(() => {})
      } else if (isDog && onHisWay.current) sitDown()
    }
  }

  useEffect(() => beforeLeaving(() => (scrolled.current = window.scrollY)), [])

  useLayoutEffect(() => {
    journey.current++
    setExtra({})
    setWord(null)
    settle(700, true)
  }, [look.scene, look.friend !== null, isWide])

  // The free space changes when a task is added or the window is dragged.
  useEffect(() => {
    let dragged = 0
    const resized = () => {
      dragged = performance.now()
      setWide(wide.matches)
      settle(0, false)
    }
    addEventListener('resize', resized)
    const watcher = new ResizeObserver(() => {
      if (performance.now() - dragged < 250 || !plan.current) return
      const p = measure()
      const old = plan.current
      const moved = Math.abs(p.far - old.far) + Math.abs(p.anchor.y - old.anchor.y) + Math.abs(p.size - old.size) + Math.abs(p.anchor.x - old.anchor.x)
      if (moved > 1) settle(380, false)
    })
    const main = document.querySelector('.app')
    if (main) watcher.observe(main)
    const stages = new MutationObserver(() => {
      watcher.disconnect()
      if (main) watcher.observe(main)
      document.querySelectorAll('.screen:not(.ghost) [data-stage], .screen:not(.ghost)').forEach((el) => watcher.observe(el))
    })
    if (main) stages.observe(main, { childList: true, subtree: true })
    document.querySelectorAll('[data-stage], .screen').forEach((el) => watcher.observe(el))
    document.fonts?.ready.then(() => settle(0, false))
    return () => {
      removeEventListener('resize', resized)
      watcher.disconnect()
      stages.disconnect()
    }
  }, [])

  useGaze(root, dog)

  /* ---------- things he does once ---------- */
  useEffect(() => {
    const jump = async () => {
      const el = hop.current
      if (!el || still()) return
      el.querySelector('.b-all')?.classList.remove('b-hop')
      void el.offsetWidth
      el.querySelector('.b-all')?.classList.add('b-hop')
      await wait(620)
      el.querySelector('.b-all')?.classList.remove('b-hop')
    }
    const walkTo = async (x: number, ms: number) => {
      const el = dog.current
      const p = plan.current
      if (!el || !p?.dog) return
      const from = whereNow(el)
      const to = `translate3d(${x}px, ${p.dog.y}px, 0)`
      walks.current++
      onHisWay.current = false
      setGait({ pose: 'walk', right: x > from.x })
      const a = el.animate([{ transform: `translate3d(${from.x}px, ${from.y}px, 0)` }, { transform: to }], { duration: ms, easing: 'cubic-bezier(.45, .05, .5, 1)', fill: 'forwards' })
      a.id = 'glide'
      await a.finished.catch(() => {})
      if (el.style.transform !== to) el.style.transform = to
      a.cancel()
    }
    castAs(async (act: Act) => {
      const mine = ++journey.current
      const gone = () => mine !== journey.current
      const woof = async () => {
        setWord('Woof!')
        for (let i = 0; i < 2 && !gone(); i++) {
          setBarking(true)
          if (get().sounds) void bark(i)
          await wait(230)
          setBarking(false)
          await wait(130)
        }
        await wait(620)
        if (!gone()) setWord(null)
      }
      if (act === 'bark') return woof()
      if (act === 'arrive') {
        // He runs in from the right, jumps up, bumps the name with his head, and says hello.
        const el = dog.current
        const p = plan.current ?? measure()
        const home = { x: innerWidth / 2, y: innerHeight * 0.7, ...p.dog }
        if (!el || still()) {
          if (el) el.style.opacity = '1'
          return
        }
        const goal = `translate3d(${home.x}px, ${home.y}px, 0)`
        const from = innerWidth + p.size * 0.7
        el.classList.remove('away')
        el.style.opacity = '1'
        nowHere()
        setGait({ pose: 'run', right: false })
        const run = el.animate([{ transform: `translate3d(${from}px, ${home.y}px, 0)` }, { transform: goal }], { duration: clamp(620, (from - home.x) * 1.35, 1150), easing: 'cubic-bezier(.3, .35, .5, 1)' })
        run.id = 'glide'
        await run.finished.catch(() => {})
        if (gone()) return
        const name = document.querySelector<HTMLElement>('.name')
        const top = home.y - scrollY - p.size * 0.93
        const jump = clamp(24, top - (name?.getBoundingClientRect().bottom ?? top - 60) + p.size * 0.03, innerHeight * 0.4)
        setGait(null)
        setExtra({ mood: 'joy' })
        const up = 170 + jump * 0.75
        air.current?.animate(
          [
            { transform: 'scale(1.07, .88)', easing: 'cubic-bezier(.2, .6, .35, 1)' },
            { transform: `translateY(${-jump}px) scale(.96, 1.05)`, offset: 0.52, easing: 'cubic-bezier(.6, 0, .85, .5)' },
            { transform: 'none', offset: 0.9, easing: 'ease-out' },
            { transform: 'scale(1.06, .92)', offset: 0.95 },
            { transform: 'none' },
          ],
          { duration: up * 2, delay: 40, fill: 'backwards' },
        )
        el.querySelector('.w-shade')?.animate([{ opacity: 1 }, { opacity: 0.35, scale: '.7 1', offset: 0.52 }, { opacity: 1 }], { duration: up * 2, delay: 40 })
        await wait(40 + up * 1.04)
        if (gone()) return
        boop(name)
        await wait(up * 0.96 + 60)
        if (gone()) return
        setExtra({})
        await woof()
        return
      }
      if (act === 'pet') {
        setExtra((e) => ({ ...e, mood: 'joy' }))
        const id = performance.now()
        setHearts((h) => [...h.slice(-4), id])
        void jump()
        await wait(1300)
        setHearts((h) => h.filter((x) => x !== id))
        setExtra((e) => ({ ...e, mood: undefined }))
        return
      }
      if (act === 'hop') {
        setExtra((e) => ({ ...e, mood: 'joy' }))
        await jump()
        await wait(500)
        if (!gone()) setExtra((e) => ({ ...e, mood: undefined }))
        return
      }
      // fetch: off to the bone, nose down, and proudly back
      const p = plan.current
      const treat = () => {
        setExtra({ bone: true, took: true, mood: 'joy' })
        if (get().sounds) void pling()
      }
      if (!p?.dog || still()) return treat()
      const home = p.dog.x
      const there = p.anchor.x + 67 * p.scale - 37 * (p.size / DRAWN)
      setExtra({ mood: 'joy', bone: false })
      await wait(120)
      if (gone()) return
      await walkTo(there, 480)
      if (gone()) return
      setGait({ pose: 'sniff', right: true })
      await wait(300)
      if (gone()) return
      treat()
      await wait(130)
      if (gone()) return
      await walkTo(home, 560)
      if (gone()) return
      setGait(null)
      void jump()
    })
    return () => castAs(null)
  }, [])

  // The bar of the browser takes the colour of the sky.
  const sky = lit(light, 'sky', scene.sky)
  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', sky)
    document.documentElement.style.background = sky
  }, [sky])

  const mood = extra.mood ?? look.mood
  const says = word ?? look.says
  return (
    <div ref={root} className="world" data-light={light} data-wide={isWide || undefined} data-scene={look.scene} style={{ '--sky': sky, '--far': lit(light, 'far', scene.land[0]), '--near': lit(light, 'near', isWide && scene.hills[1] === null ? '#c9dfc8' : scene.land[1]) } as React.CSSProperties}>
      <div className="w-sky" />
      <div className="w-night" aria-hidden="true">
        {STARS.map(([x, y, r], i) => (
          <i key={i} style={{ left: `${x}%`, top: `${y}%`, width: r, height: r, animationDelay: `${(i * 0.7) % 4}s` }} />
        ))}
      </div>
      <div ref={sun} className="w-sun" aria-hidden="true">
        <i />
      </div>
      <div className="w-clouds" aria-hidden="true">
        <Cloud />
        <Cloud />
        <Cloud />
      </div>
      <Hill at={far} className="w-far" path={isWide ? FAR : HILL} width={isWide ? 1600 : 390} />
      <Hill at={near} className="w-near" path={isWide ? NEAR : HILL} width={isWide ? 1600 : 390} />
      <div ref={cast} className="w-cast" aria-hidden="true">
        <Props of={scene.props ?? []} took={extra.took === true} friend={look.friend !== null} layer="back" />
      </div>
      <div ref={pal} className="w-actor" aria-hidden="true">
        {look.friend && (
          <>
            <Shade pose={look.pose} />
            <Biscuit pose={look.pose} mood={look.mood} wears={look.friend.wears} />
          </>
        )}
      </div>
      <div ref={dog} className="w-actor">
        <Shade pose={gait?.pose ?? look.pose} right={gait?.right} />
        <div ref={air} className="w-air">
          <div ref={hop} className="w-turn" data-right={gait?.right || undefined}>
            <Biscuit pose={gait?.pose ?? look.pose} mood={mood} bone={extra.bone ?? look.bone} wears={wears} barking={barking} />
          </div>
        </div>
        {says && (
          <p key={says} className="w-says" aria-hidden="true">
            {says}
          </p>
        )}
        {hearts.map((id) => (
          <svg key={id} className="w-heart" viewBox="-12 -11 24 22" aria-hidden="true">
            <path d="M0 9C-16-2-9-12 0-5C9-12 16-2 0 9Z" />
          </svg>
        ))}
        <button className="w-pet" aria-label="Pet Biscuit" onClick={() => void biscuit(getLook().scene === 'door' ? 'bark' : 'pet')} />
      </div>
      <div className="w-cast w-front" aria-hidden="true" ref={useFollow(cast)}>
        <Props of={scene.props ?? []} took={extra.took === true} friend={look.friend !== null} layer="front" />
      </div>
    </div>
  )
}

/** His shadow stays on the grass, also when he does not. */
const Shade = ({ pose, right }: { pose: Pose; right?: boolean }) => <i className="w-shade" data-pose={pose} data-right={right || undefined} />

/** The things in front of him move together with the ones behind. */
function useFollow(lead: RefObject<HTMLDivElement | null>) {
  const el = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const from = lead.current
    if (!from || !el.current) return
    const copy = () => el.current && (el.current.style.cssText = from.style.cssText)
    copy()
    const w = new MutationObserver(copy)
    w.observe(from, { attributes: true, attributeFilter: ['style'] })
    return () => w.disconnect()
  }, [lead])
  return el
}

const Hill = ({ at, className, path, width }: { at: RefObject<HTMLDivElement | null>; className: string; path: string; width: number }) => (
  <div ref={at} className={`w-hill ${className}`} aria-hidden="true">
    <svg viewBox={`0 -60 ${width} 130`} preserveAspectRatio="none">
      <path d={path} />
    </svg>
    <i />
  </div>
)

const Cloud = () => (
  <svg viewBox="0 0 200 70">
    <path d="M28 62C6 62 2 36 24 33C24 12 56 6 66 22C78-2 124-2 130 24C152 14 172 30 164 44C190 42 192 62 172 62Z" />
  </svg>
)

const STARS: [number, number, number][] = [
  [8, 9, 3], [17, 21, 2], [26, 6, 2], [34, 15, 3], [45, 9, 2], [52, 23, 2], [61, 7, 3], [69, 17, 2], [77, 28, 3], [84, 8, 2], [92, 22, 3], [12, 33, 2], [40, 31, 2], [57, 36, 3], [95, 38, 2],
]

/** He looks at the mouse, and at whatever was touched last. */
function useGaze(root: RefObject<HTMLDivElement | null>, dog: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    if (still()) return
    let frame = 0
    let rest = 0
    let x = 0
    let y = 0
    const aim = () => {
      frame = 0
      const el = dog.current
      if (!el || !root.current) return
      const box = el.getBoundingClientRect()
      const size = Number(el.style.getPropertyValue('--size').replace('px', '')) || DRAWN
      const dx = x - box.left
      const dy = y - (box.top - size * 0.62)
      const far = Math.hypot(dx, dy) || 1
      const pull = Math.min(1, far / 160)
      el.style.setProperty('--lx', ((dx / far) * pull).toFixed(2))
      el.style.setProperty('--ly', ((dy / far) * pull).toFixed(2))
      root.current.style.setProperty('--px', ((x / innerWidth) * 2 - 1).toFixed(3))
    }
    const at = (e: PointerEvent) => {
      x = e.clientX
      y = e.clientY
      frame ||= requestAnimationFrame(aim)
      clearTimeout(rest)
      if (e.pointerType !== 'mouse')
        rest = window.setTimeout(() => {
          dog.current?.style.setProperty('--lx', '0')
          dog.current?.style.setProperty('--ly', '0')
        }, 1400)
    }
    addEventListener('pointermove', at, { passive: true })
    addEventListener('pointerdown', at, { passive: true })
    return () => {
      removeEventListener('pointermove', at)
      removeEventListener('pointerdown', at)
      cancelAnimationFrame(frame)
      clearTimeout(rest)
    }
  }, [root, dog])
}
