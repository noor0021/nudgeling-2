import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { isWinter } from '../app/state.ts'
import { get, pretend, set, useApp } from '../app/store.ts'
import { CHAPTERS, madeUp, stopsFor, type Stop } from '../app/stops.ts'
import { isYoung } from '../app/account.ts'
import { dayOf, now } from '../app/time.ts'
import { Button } from '../ui/kit.tsx'
import { Bubble, talkTime } from '../ui/Bubble.tsx'
import { clamp, onePicture, still, wait } from '../ui/motion.ts'
import { go, turn } from '../ui/route.ts'
import { MOMENT } from '../ui/tap.ts'
import { getView, setView, type View } from '../ui/tour.ts'
import type { Spot } from '../world/gait.ts'
import { biscuit, setGuide, setTelling, useMouth, useWide, wide, type Mouth } from '../world/stage.ts'
import { cold, lit, useLight } from '../world/light.ts'
import { Edge } from '../world/Edge.tsx'
import { Hill } from './Hill.tsx'

/**
 * Biscuit shows the main things. He leads through the real app, with a day that is made up, points at
 * one after the other with his paw, taps it, and says what it is good for (app/stops.ts). Nothing
 * of it is kept. On phones he sits on a hill of his own at the lower edge; on wide windows it is he
 * himself, in the picture.
 */
export function Tour() {
  const [{ stops, day, met }] = useState(() => {
    const own = get()
    return { stops: stopsFor({ sky: own.sky, met: own.met, ai: !isYoung() }), day: madeUp(own, dayOf(now())), met: own.met }
  })
  const [n, setN] = useState(0)
  /** On his way, then there, and then he has said it. */
  const [part, setPart] = useState<'going' | 'here' | 'told'>('going')
  const [glow, setGlow] = useState<Glow>({ a: null, b: null, on: 'none' })
  const [gaze, setGaze] = useState<Gaze | null>(null)
  const isWide = useWide()
  const light = useLight()
  const winter = useApp(isWinter)
  const root = useRef<HTMLDivElement>(null)
  const paw = useRef<HTMLDivElement>(null)
  /** Where he talks: on phones the one on the hill, and else the one in the picture. */
  const [small, setSmall] = useState<Mouth | null>(null)
  const his = useMouth()
  const mouth = useRef<Mouth | null>(null)
  mouth.current = isWide ? his : small

  const run = useRef(0)
  const at = useRef(0)
  const told = useRef(false)
  const tapped = useRef(-MOMENT)
  const where = useRef<Spot | null>(null)
  /** what is lit */
  const shows = useRef<Box[]>([])
  const seen = useRef(0)
  const stop = stops[n]

  /* ---------- light and paw ---------- */

  const shine = (holes: Box[], dim: boolean) => {
    shows.current = holes
    setGlow((g) => (g.on === 'a' ? { ...g, b: { holes, dim }, on: 'b' } : { ...g, a: { holes, dim }, on: 'a' }))
  }

  /** His paw goes there, in a soft curve. Done when it has arrived. `pull`: this long, because something comes with it. */
  const reach = (to: Spot | null, pull?: number) => {
    const x = paw.current
    const y = x?.firstElementChild as HTMLElement | null
    if (!x || !y) return Promise.resolve()
    const from = where.current
    where.current = to
    x.toggleAttribute('data-off', !to)
    if (!to) return Promise.resolve()
    const m = mouth.current
    if (m) setGaze(towards({ x: m.x, y: m.y - 16 * m.k }, to))
    const put = (s: Spot, ms: number) => {
      x.style.transitionDuration = y.style.transitionDuration = `${ms}ms`
      x.style.transform = `translate3d(${s.x}px, 0, 0)`
      y.style.transform = `translate3d(0, ${s.y}px, 0)`
    }
    if (still()) return put(to, 0), Promise.resolve()
    if (!from) {
      // It comes from where he sits.
      put({ x: Math.min(innerWidth - 40, to.x + 150), y: innerHeight + 30 }, 0)
      void x.offsetWidth
    }
    const way = from ? Math.hypot(to.x - from.x, to.y - from.y) : 0
    const ms = pull ?? (!from ? 640 : way < 40 ? way * 5 : clamp(260, way * 1.15, 560))
    put(to, ms)
    // The last bit of the way is so slow that it can go on from there.
    return wait(ms * 0.8)
  }

  /** It taps, and what is under it gives way as if it was a finger. */
  const press = (q: string | undefined) => {
    if (still()) return
    const it = paw.current?.querySelector('.t-tip')
    it?.animate([{ transform: 'none' }, { transform: 'translate(3px, 5px)', offset: 0.22 }, { transform: 'translate(-9px, -13px) scale(.93)', offset: 0.55 }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.4, 0, .3, 1)' })
    paw.current?.querySelector('.t-ripple')?.animate([{ opacity: 0.95, transform: 'translate(-9px, -13px) scale(.2)' }, { opacity: 0, transform: 'translate(-9px, -13px) scale(1.5)' }], { duration: 560, delay: 200, easing: 'cubic-bezier(.2, .6, .3, 1)' })
    const el = q ? find(q)[0]?.closest('button, a') : null
    if (el) el.animate([{ scale: 1 }, { scale: 0.965, offset: 0.45 }, { scale: 1 }], { duration: 300, delay: 170, easing: 'ease-out' }).id = 'pressed'
  }

  /** The part of the window in which something can be seen well: above him, and below the top of the settings. */
  const room = (): Box => {
    const el = root.current!
    const top = parseFloat(getComputedStyle(el).paddingTop) + 14
    const bar = getView()?.side ? document.querySelector('.side-top') : null
    const words = wide.matches ? null : el.querySelector<HTMLElement>('.tip')
    const card = el.querySelector('.t-bar')!.getBoundingClientRect()
    const m = mouth.current
    const low = wide.matches ? card.top - 12 : Math.min(words?.offsetTop ?? 1e4, m ? m.y - 48 * m.k : 1e4) - 14
    return { left: 8, right: el.clientWidth - 8, top: Math.max(top, bar ? bar.getBoundingClientRect().height + rest(bar).top + 10 : 0), bottom: low, round: 0 }
  }

  /** How far the page has to come so that what he shows can be seen, and where all of it is then. `q`: what his paw goes to, if it is only a part of that. */
  const aim = (s: Stop, q: string | undefined) => {
    const target = place(s.at)
    if (!target) return null
    const free = room()
    const bar = root.current!.querySelector('.t-bar')!.getBoundingClientRect()
    // On wide windows his buttons are beside the page. Only where they reach over it, it has to come higher.
    const around = (b: Box): Box => (wide.matches && b.right < bar.left ? { ...free, bottom: innerHeight - 24 } : free)
    const scroller = getView()?.side ? document.querySelector('.side-list')! : document.scrollingElement!
    const other = s.also ? place(s.also) : null
    // On wide windows the pile stands in the picture, and that does not scroll with the page.
    const stays = find(s.at)[0].closest('[data-fixed]') !== null
    const all = other ? (stays ? other : withOther(target, other, around(target))) : target
    const by = stays && !other ? 0 : need(scroller, all, around(all))
    const goes = stays ? 0 : by
    const box = cut(move(target, -goes), around(target))
    return { by, scroller, boxes: other ? [box, cut(move(other, -by), around(other))] : [box], tip: tipOn(q, box, goes) }
  }

  /** Something is on the screen now. He goes there with his paw, and the page comes along. */
  const come = async (s: Stop, on: () => boolean, quick: boolean) => {
    const to = aim(s, s.taps?.[0]?.on ?? s.paw)
    if (!to) {
      setGlow((g) => ({ ...g, on: s.all ? 'none' : 'dark' }))
      void reach(null)
      setGaze(null)
      await wait(quick || still() ? 0 : 200)
      return
    }
    const far = Math.abs(to.by) > 1
    if (far) setGlow((g) => ({ ...g, on: g.on === 'none' ? 'none' : 'dark' }))
    const rolled = far ? roll(to.scroller, to.by, quick || still() ? 0 : 440, on) : null
    const arrived = reach(to.tip)
    if (!quick && !still()) await wait(far ? 260 : 70)
    if (!on()) return
    shine(to.boxes, !s.all)
    return Promise.all([rolled, arrived])
  }

  /** He pulls something, and it comes with him. The words above it may need a line more or less now: then all that is below them moves, and light, paw and page go along. */
  const pull = async (s: Stop, q: string, on: () => boolean) => {
    const goes = place(q)
    if (goes) void reach(tipOn(undefined, goes, 0), PULL)
    // Only after that the picture knows its new places.
    for (let i = 0; i < 3; i++) await frame()
    const to = on() && aim(s, q)
    if (!to) return
    const tip = where.current
    if (!tip || Math.hypot(to.tip.x - tip.x, to.tip.y - tip.y) > 1) void reach(to.tip, PULL)
    if (Math.abs(to.by) > 1) void roll(to.scroller, to.by, still() ? 0 : PULL, on)
    if (Math.abs(to.by) > 1 || !to.boxes.every((b, i) => same(b, shows.current[i]))) shine(to.boxes, !s.all)
  }

  /* ---------- from one stop to the next ---------- */

  const show = async (to: number, how: 'first' | 'next' | 'back' | 'jump' | 'hurry' | 'again') => {
    const mine = ++run.current
    const on = () => mine === run.current
    const s = stops[to]
    const was = stops[at.current]
    const calm = still()
    const quick = how === 'hurry' || how === 'again'
    at.current = to
    seen.current = Math.max(seen.current, s.chapter)
    told.current = false
    setPart('going')
    if (how === 'first') await frame()
    // His last words go first, and whatever his paw did there is undone.
    if (how !== 'first' && how !== 'again') pretend(day)
    // Was it another world? Then this one is back before anything moves.
    await onePicture()
    if (!calm && !quick && how !== 'first') await wait(110)
    if (!on()) return

    if (s.via && how === 'next' && !calm) {
      // On phones the navigation comes up only for this tap. The settings would lie over it.
      const tabs = s.via.startsWith('.nav')
      if (tabs) {
        setView({ ...getView()!, side: false, tabs: true })
        await frame()
      }
      const way = place(s.via)
      if (way && on()) {
        setGlow((g) => ({ ...g, on: s.all || g.on === 'none' ? 'none' : 'dark' }))
        const scroller = document.scrollingElement!
        const by = tabs ? 0 : need(scroller, way, room())
        if (Math.abs(by) > 1) void roll(scroller, by, 440, on)
        await reach(tipOn(undefined, move(way, -by), 0))
        if (!on()) return
        press(s.via)
        await wait(290)
      }
      if (!on()) return
    }

    const view = viewOf(s, day.tasks[0].id)
    const before = getView()
    const changes = !isThere(view, before)
    // The settings lie over the page. It stays where it is.
    if (view.on !== before?.on || view.arg !== before.arg) turn(how === 'back' || (how === 'jump' && to < stops.indexOf(was)) ? -1 : 1)
    flushSync(() => {
      setN(to)
      setPart('here')
      if (changes) setView(view)
    })
    await frame()
    if (!on()) return
    if (how === 'first') {
      await document.fonts?.ready
      if (!calm) await wait(420)
      if (!on()) return
    }
    const there = come(s, on, quick)
    // A new page has to arrive first, and he has to sit down before he can talk.
    if (!calm && !quick) await wait(how === 'first' ? 260 : !wide.matches && s.chapter !== was.chapter ? 760 : changes ? 330 : 190)
    if (!on()) return
    const talks = biscuit('tell', talkTime(s.says))
    if (!quick) await talks
    if (!on()) return
    told.current = true
    setPart('told')
    await there
    if (!on()) return
    const taps = s.taps ?? []
    if (!taps.length && how !== 'again') return press(undefined)
    for (const [i, tap] of taps.entries()) {
      if (i) {
        await wait(calm ? 1500 : 1150)
        const next = tap.on && place(tap.on)
        if (on() && next) await reach(tipOn(undefined, next, 0))
        if (!on()) return
      }
      press(tap.on ?? s.paw ?? s.at)
      if (!calm) await wait(230)
      if (!on()) return
      // Drawn at once: his paw has to know where the thing it holds is going.
      flushSync(() => pretend(tap.then(day, now())))
      if (tap.pulls && tap.on) await pull(s, tap.on, on)
      if (!on()) return
    }
  }

  const leaving = useRef(false)
  const leave = async () => {
    if (leaving.current) return
    leaving.current = true
    run.current++
    setPart('going')
    setGlow((g) => ({ ...g, on: 'none' }))
    void reach(null)
    root.current?.setAttribute('data-leaves', '')
    if (!still()) await wait(190)
    pretend(null)
    // What he has explained needs no hint any more.
    const tips = CHAPTERS.flatMap((c, i) => (c.tip && i <= seen.current ? [c.tip] : []))
    set((s) => ({ ...s, tips: [...new Set([...s.tips, ...tips])] }))
    // `go` first: it takes a last picture of the page as it is.
    go(met ? 'today' : 'hello', met ? null : 'yours', { replace: true, way: 1 })
    setView(null)
  }

  /** Not twice for a double tap. While he is still on his way, a tap only takes him there at once. */
  const step = (by: 1 | -1) => {
    if (leaving.current || performance.now() - tapped.current < MOMENT) return
    tapped.current = performance.now()
    if (by === 1 && !told.current) return void show(at.current, 'hurry')
    const to = at.current + by
    if (to >= stops.length) return void leave()
    if (to >= 0) void show(to, by === 1 ? 'next' : 'back')
  }
  const jump = (chapter: number) => {
    if (leaving.current || performance.now() - tapped.current < MOMENT) return
    tapped.current = performance.now()
    void show(stops.findIndex((s) => s.chapter === chapter), 'jump')
  }

  // Before the first picture: the made-up day, and its first screen.
  useLayoutEffect(() => {
    pretend(day)
    setView(viewOf(stops[0], day.tasks[0].id))
    return () => {
      run.current++
      pretend(null)
      setView(null)
      setGuide(null)
    }
  }, [])
  useEffect(() => {
    void show(0, 'first')
    root.current?.focus({ preventScroll: true })
    // The window has another size now, or the letters: everything finds its place again.
    let t = 0
    const again = () => {
      clearTimeout(t)
      t = window.setTimeout(() => !leaving.current && void show(at.current, 'again'), 120)
    }
    addEventListener('resize', again)
    return () => {
      clearTimeout(t)
      removeEventListener('resize', again)
    }
  }, [])
  // On wide windows he is the one in the picture, and stays beside his bubble all the while.
  useLayoutEffect(() => {
    if (!isWide) return
    setTelling(true)
    return () => setTelling(false)
  }, [isWide])
  useEffect(() => setGuide({ mood: stop.mood ?? 'happy', bone: stop.bone === true, gaze }), [stop, gaze])

  // It lies over the page, so nothing behind it scrolls, and the keys belong to it.
  const keys = useRef(step)
  keys.current = step
  useEffect(() => {
    const el = root.current!
    const hold = (e: Event) => e.preventDefault()
    el.addEventListener('wheel', hold, { passive: false })
    const key = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') keys.current(1)
      else if (e.key === 'ArrowLeft') keys.current(-1)
      else if (e.key === 'Escape') void leave()
      else if (e.key === 'Enter' || e.key === ' ') {
        // On one of his buttons it is that button.
        if ((e.target as Element).closest('button')) return
        keys.current(1)
      } else if (!['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'].includes(e.key)) return
      e.preventDefault()
    }
    addEventListener('keydown', key)
    return () => {
      el.removeEventListener('wheel', hold)
      removeEventListener('keydown', key)
    }
  }, [])

  const last = n === stops.length - 1
  const inChapter = stops.filter((s) => s.chapter === stop.chapter)
  const side = getView()?.side === true
  // The strip behind the clock of a phone. On wide windows only one side of the picture is dark, so there it stays as it is.
  const dim = !isWide && ((glow.on === 'a' ? glow.a : glow.on === 'b' ? glow.b : null)?.dim ?? glow.on === 'dark')
  const sky = side && !isWide ? 'var(--side-top)' : 'var(--around)'
  return (
    <div
      ref={root}
      className="tour"
      role="dialog"
      aria-modal="true"
      aria-label="Biscuit shows you around"
      tabIndex={-1}
      data-part={part}
      data-wide={isWide || undefined}
      onClick={(e) => !(e.target as Element).closest('button') && step(1)}
    >
      {isWide && his && <Fade before={his.x - 54 * his.k} />}
      <Layer light={glow.a} on={glow.on === 'a'} fades={isWide} />
      <Layer light={glow.b} on={glow.on === 'b'} fades={isWide} />
      <Layer light={DARK} on={glow.on === 'dark'} fades={isWide} />
      <div ref={paw} className="t-paw" data-off="" aria-hidden="true">
        <div>
          <Paw />
        </div>
      </div>
      {!isWide && <Hill chapter={stop.chapter} mood={stop.mood ?? 'happy'} bone={stop.bone === true} says={part === 'told' ? stop.says : null} gaze={gaze} onMouth={setSmall} />}
      <Bubble key={n} mouth={isWide ? undefined : small} open={part === 'told'}>
        {stop.says}
      </Bubble>
      <div className="t-bar">
        <ol className="t-chapters">
          {CHAPTERS.map((c, i) => (
            <li key={c.name}>
              <button type="button" aria-current={i === stop.chapter ? 'step' : undefined} onClick={() => jump(i)}>
                <i aria-hidden="true">
                  <b style={{ transform: `scaleX(${i < stop.chapter ? 1 : i > stop.chapter ? 0 : (inChapter.indexOf(stop) + 1) / inChapter.length})` }} />
                </i>
                {c.name}
              </button>
            </li>
          ))}
        </ol>
        <div className="t-go">
          <button type="button" className="head-action" data-off={last || undefined} onClick={() => void leave()}>
            Skip
          </button>
          <Button look="paper" className="btn-small" data-off={n === 0 || undefined} onClick={() => step(-1)}>
            Back
          </Button>
          <Button className="btn-small" aria-label={last ? undefined : `Next, ${n + 1} of ${stops.length}`} onClick={() => step(1)}>
            {!last ? 'Next' : met ? 'Thank you' : 'My turn'}
          </Button>
        </div>
      </div>
      <p className="sr" role="status">
        {part === 'told' ? stop.says : ''}
      </p>
      <Edge at="top" colour={dim ? `color-mix(in srgb, var(--shade) var(--much), ${sky})` : sky} again={`${light}${winter}`} />
      <Edge at="bottom" colour={isWide ? 'var(--below)' : lit(light, 'near', winter ? cold('near', '#c9dfc8') : '#c9dfc8', winter)} again={`${light}${winter}`} />
    </div>
  )
}

/* ---------- where things are ---------- */

const viewOf = (s: Stop, first: string): View => ({ on: s.on, arg: s.on === 'start' ? first : null, side: s.side === true, tabs: false })
const isThere = (a: View, b: View | null) => b !== null && a.on === b.on && a.arg === b.arg && a.side === b.side && a.tabs === b.tabs
const frame = () => new Promise<void>((done) => requestAnimationFrame(() => done()))

type Box = { left: number; top: number; right: number; bottom: number; round: number }
const move = (b: Box, by: number): Box => ({ ...b, top: b.top + by, bottom: b.bottom + by })
const cut = (b: Box, to: Box): Box => ({ ...b, top: Math.max(b.top, to.top), bottom: Math.min(b.bottom, to.bottom) })
const same = (a: Box, b: Box | undefined) => b !== undefined && Math.max(Math.abs(a.left - b.left), Math.abs(a.right - b.right), Math.abs(a.top - b.top), Math.abs(a.bottom - b.bottom)) <= 1
/** how much larger than the thing itself its light is */
const AIR = 7
/** How long he pulls. The books take as long to come with him (styles/tour.css). */
const PULL = 460

const find = (q: string) => [...document.querySelectorAll<HTMLElement>(`.app ${q}`)].filter((el) => el.getClientRects().length > 0)

/** Where something will be once everything has come to rest: without the moves it is still in the middle of. */
function rest(el: Element): Box {
  let box = el.getBoundingClientRect()
  if (el.matches('h1')) {
    const words = document.createRange()
    words.selectNodeContents(el)
    box = words.getBoundingClientRect()
  }
  let { left, top } = box
  for (let e: Element | null = el; e; e = e.parentElement) {
    const moves = e.getAnimations().filter((a) => (a.effect as KeyframeEffect).getKeyframes().some((k) => 'transform' in k))
    if (!moves.length) continue
    const m = new DOMMatrixReadOnly(getComputedStyle(e).transform)
    // It may be on its way to another place of its own, like the grip on the pile.
    const last = moves.find((a) => a instanceof CSSTransition)?.effect as KeyframeEffect | undefined
    const end = new DOMMatrixReadOnly(String(last?.getKeyframes().at(-1)?.transform ?? 'none'))
    left += end.e - m.e
    top += end.f - m.f
  }
  const round = parseFloat(getComputedStyle(el).borderTopLeftRadius) || (el instanceof SVGElement ? 99 : 0)
  return { left, top, right: left + box.width, bottom: top + box.height, round }
}

function place(q: string): Box | null {
  const all = find(q)
  if (!all.length) return null
  document.getAnimations().forEach((a) => a.id === 'pressed' && a.cancel())
  const boxes = all.map(rest)
  return {
    left: Math.min(...boxes.map((b) => b.left)),
    top: Math.min(...boxes.map((b) => b.top)),
    right: Math.max(...boxes.map((b) => b.right)),
    bottom: Math.max(...boxes.map((b) => b.bottom)),
    round: boxes.length === 1 ? boxes[0].round : 16,
  }
}

/** This, and as much as there is room for of what changes with it, above it. */
const withOther = (b: Box, other: Box, free: Box): Box => ({ ...b, top: Math.min(b.top, Math.max(other.top, b.bottom - (free.bottom - free.top - 2 * AIR))) })

/** How far the page has to scroll so that all of this is in the free part, or its beginning if it is too large for that. */
function need(scroller: Element, b: Box, free: Box) {
  const top = free.top + AIR
  const bottom = free.bottom - AIR
  const by = b.bottom - b.top > bottom - top ? b.top - top : b.top >= top && b.bottom <= bottom ? 0 : (b.top + b.bottom - top - bottom) / 2
  return clamp(0, scroller.scrollTop + by, Math.max(0, scroller.scrollHeight - scroller.clientHeight)) - scroller.scrollTop
}

/** Where his paw waits: at the lower corner on his side, so that the words stay readable. To tap, it goes further in. */
function tipOn(q: string | undefined, box: Box, by: number): Spot {
  const exact = q ? place(q) : null
  const b = exact ? move(exact, -by) : box
  const w = b.right - b.left
  const h = b.bottom - b.top
  return { x: Math.min(b.right - clamp(0, (w - 30) * 0.3, 30), innerWidth - 26), y: b.bottom - clamp(0, (h - 30) * 0.3, 14) }
}

type Gaze = { lx: number; ly: number }
function towards(eyes: Spot, to: Spot): Gaze {
  const x = to.x - eyes.x
  const y = to.y - eyes.y
  const far = Math.hypot(x, y) || 1
  const pull = Math.min(1, far / 160)
  return { lx: (x / far) * pull, ly: (y / far) * pull }
}

/** Scrolls by itself, softly at both ends. Somebody else goes on: then it stops where it is. */
const roll = (el: Element, by: number, ms: number, on: () => boolean) =>
  new Promise<void>((done) => {
    const from = el.scrollTop
    if (!ms) return void ((el.scrollTop = from + by), done())
    let start = 0
    const step = (t: number) => {
      if (!on()) return done()
      start ||= t
      const u = Math.min(1, (t - start) / ms)
      el.scrollTop = from + by * (u < 0.5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2)
      if (u < 1) requestAnimationFrame(step)
      else done()
    }
    requestAnimationFrame(step)
  })

/* ---------- the light ---------- */

type Light = { holes: Box[]; dim: boolean }
/** Two lights take turns, so that one can go while the next one comes. In between it is only dark, or nothing at all. */
type Glow = { a: Light | null; b: Light | null; on: 'a' | 'b' | 'dark' | 'none' }
const DARK: Light = { holes: [], dim: true }

function outline({ left, top, right, bottom, round }: Box) {
  const w = right - left + 2 * AIR
  const h = bottom - top + 2 * AIR
  const r = Math.min(Math.max(round, 11) + AIR, w / 2, h / 2)
  return `M${left - AIR + r} ${top - AIR}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - h}a${r} ${r} 0 0 1 ${r} ${-r}Z`
}

const Layer = ({ light, on, fades }: { light: Light | null; on: boolean; fades: boolean }) => (
  <svg className="t-light" data-on={on || undefined} aria-hidden="true">
    {light?.dim && <path className="t-dark" fill={fades ? 'url(#t-fade)' : undefined} fillRule="evenodd" d={`M-9-9H5999V5999H-9Z${light.holes.map(outline).join('')}`} />}
    {light?.holes.map((box, i) => (
      <g key={i} className={i ? 't-also' : undefined}>
        <path className="t-halo" d={outline(box)} />
        <path className="t-ring" d={outline(box)} />
      </g>
    ))}
  </svg>
)

/** On wide windows the dark ends where the picture begins, and always `before` him, so that he stays in a good light. */
function Fade({ before }: { before: number }) {
  const page = document.querySelector('.screen:not(.ghost)')
  const edge = Math.max(page ? page.getBoundingClientRect().right : innerWidth / 2, document.querySelector('.side') ? 404 : 0)
  const long = Math.min(170, innerWidth * 0.14)
  const end = Math.min(edge + long, Math.max(edge, before))
  return (
    <svg className="t-light" aria-hidden="true">
      <linearGradient id="t-fade" gradientUnits="userSpaceOnUse" x1={end - long} x2={end}>
        <stop className="t-stop" />
        <stop className="t-stop" offset="1" stopOpacity="0" />
      </linearGradient>
    </svg>
  )
}

/* ---------- his paw. Its tip is at 0, 0 ---------- */

const PAW = 'M0 0C10.500 0 18 6.500 18.500 16.500C19 25 15.500 29.500 12.800 34C11.800 56 14 78 16 104H-16C-14 78-11.800 56-12.800 34C-15.500 29.500-19 25-18.500 16.500C-18 6.500-10.500 0 0 0Z'

const Paw = () => (
  <>
    <i className="t-ripple" />
    <svg className="t-tip" viewBox="-40 -12 80 124" width="80" height="124">
      <defs>
        <linearGradient id="t-leg" x2="0" y1=".34" y2="1">
          <stop stopColor="#e6bc8e" />
          <stop offset=".45" stopColor="#e6bc8e" />
          <stop offset="1" stopColor="#e6bc8e" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="t-edge" x2="0" y2="1">
          <stop offset=".55" stopColor="#fffdf8" />
          <stop offset=".98" stopColor="#fffdf8" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="t-under" x2="0" y2="1">
          <stop offset=".4" stopColor="#3d405b" stopOpacity=".2" />
          <stop offset=".95" stopColor="#3d405b" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g className="t-turn">
        <path d={PAW} fill="url(#t-under)" stroke="url(#t-under)" strokeWidth="7" transform="translate(4 5)" />
        <path d={PAW} fill="none" stroke="url(#t-edge)" strokeWidth="7" strokeLinejoin="round" />
        <path d={PAW} fill="url(#t-leg)" />
        <path className="b-paw" d="M0 0C10.500 0 18 6.500 18.500 16.500C19 27 11 33.500 0 33.500C-11 33.500-19 27-18.500 16.500C-18 6.500-10.500 0 0 0Z" />
        <path className="t-toes" d="M-6.500 3.500V12M6.500 3.500V12" />
      </g>
    </svg>
  </>
)
