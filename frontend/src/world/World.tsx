import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import { isWinter } from '../app/state.ts'
import { get, useApp } from '../app/store.ts'
import { clamp, EASE, onPage, still, useStill, wait } from '../ui/motion.ts'
import { bark, pling } from '../ui/sounds.ts'
import { beforeLeaving } from '../ui/route.ts'
import { Biscuit, type Mood, type Pose } from './Biscuit.tsx'
import { SPEED, stepFor, trot, whereNow, type Gait, type Spot } from './gait.ts'
import { Props } from './Props.tsx'
import { Pile } from './Pile.tsx'
import { PAIR, SCENES, type Scene } from './scenes.ts'
import { biscuit, castAs, getLook, isTelling, nowHere, setMouth, setStand, useGuide, useLook, useTelling, wide, type Act, type Mouth, type Side, type Stand } from './stage.ts'
import { boop } from './boop.ts'
import { Butterfly, Drift, Fore, Plants, crest, type Air } from './Life.tsx'
import { Fireworks, Snow, TREE, Tree } from './Winter.tsx'
import { Edges } from './Edge.tsx'
import { cold, lit, mix, passTo, skyEnds, useLight, usePassing, type Light } from './light.ts'

/** The hill of the design. It starts at the left edge, at height 0, and is 390 wide. */
const HILL = 'M0 0C90-52 170-32 240-8C310 16 350-12 390-34V3200H0Z'
/** Rolling land for wide windows, highest where Biscuit stands. */
const FAR = 'M0 24C150-30 320-44 520-6C700 28 820 40 980 4C1130-30 1290-52 1430-30C1510-18 1560-4 1600 8V3200H0Z'
const NEAR = 'M0 10C210 46 420 40 640 6C830-24 1010-34 1200-14C1370 4 1490 26 1600 14V3200H0Z'

type Plan = { scale: number; sun: (Spot & { on: boolean }) | null; far: number; near: number; anchor: Spot; dog: Spot | null; friend: Spot | null; size: number; wide: boolean; mouth: Mouth | null; /** the foot of the pile, and how high it may be */ pile: (Spot & { high: number }) | null; /** where somebody piles up books */ books: Stand | null; /** the foot of the tree in winter, and its size */ tree: (Spot & { k: number }) | null; /** which way of standing here this is */ way: string; /** from here down the sky is free of words */ sky: number }

const DRAWN = 160

/** His mouth is 79 above his feet on his drawing. */
const mouthOf = (dog: Spot, size: number, side: Side, fixed: boolean, from: number, to: number): Mouth => ({ x: dog.x, y: dog.y - (79 * size) / DRAWN, k: size / DRAWN, side, fixed, from, to })

/** Ten books are 220 high and 124 wide, and the grip sits on top of them. They stay below the last words (`roof`) and inside the window (`edge`). */
function standing(foot: Spot, scale: number, roof: number, edge: number, from: number, fixed: boolean): Stand {
  const high = foot.y - roof
  const k = clamp(0.22, Math.min(0.86 * scale, (high - 26) / 220), 2.3)
  // The bone lies between him and them. The words are above it.
  return { x: Math.min(foot.x, edge - 66 * k), y: foot.y, k, high, from, over: 68 * scale, fixed, ms: 0 }
}

/** A part of the screen that is open now. The one that is leaving is only a picture. */
const part = (q: string) => {
  const el = document.querySelector<HTMLElement>(`.screen:not(.ghost)${q}`)
  return el && onPage(el)
}

function measure(): Plan {
  const look = getLook()
  const scene: Scene = SCENES[look.scene]
  const friend = look.friend !== null
  const page = document.documentElement
  const W = page.clientWidth
  const H = window.innerHeight
  if (wide.matches && look.scene !== 'door') {
    const hasDog = scene.roomy?.dog ?? scene.dog
    const left = part('')?.right ?? W * 0.5
    const free = W - left
    const scale = clamp(0.8, Math.min(free / 330, H / 372), 2.7)
    // The buttons of the tour (Tour.tsx) are a card at the lower edge. His feet stay above it.
    const card = document.querySelector<HTMLElement>('.tour .t-bar')
    const ground = Math.min(H * scene.wide.ground, card ? card.offsetTop - 6 : H)
    const dog = hasDog ?? { x: 0, y: -60, k: 0.7 }
    // The things around him keep their distance from him, so the drawing is moved as one.
    const asOne = Boolean(scene.props?.length || scene.pile)
    const k = scene.wide.k * scale
    const spread = k / dog.k
    const size = DRAWN * k * (friend ? PAIR : 1)
    const own = (friend ? -66 : asOne ? dog.x : 0) * spread
    // Where it gets narrow, all of it moves over, so that he never stands behind the words.
    const anchor = { x: Math.max(left + free * scene.wide.at, left + 14 + (50 * size) / DRAWN - own), y: ground - dog.y * spread }
    const at = { x: anchor.x + own, y: ground }
    const beside = at.x - (46 * size) / DRAWN - 10 - (left + 20) >= 236
    const pile = scene.pile && { x: anchor.x + scene.pile.x * spread, y: anchor.y + scene.pile.y * spread }
    const near = ground - 22 * scale
    // In the tour he talks above it, so there the books stay below his words.
    const roof = card ? ground - (126 * size) / DRAWN + 10 : H > 500 ? Math.max(76, H * 0.12) : 40
    // The tree stands on the front hill, a few steps behind him.
    const [place, times] = scene.wide.tree ?? [0.84, 1.14]
    const tree = { x: left + free * place, y: ground - 24 * scale, k: times * scale }
    return {
      wide: true,
      scale: spread,
      // Clear of the navigation, whatever the height of the window. In winter the tree is on the right, so it shines from the other side.
      sun: { x: isWinter(get()) ? left + free * 0.27 : W * scene.wide.sun[0], y: Math.max(H * (scene.wide.sun[1] + 0.06), H > 500 ? 192 : 130), on: true },
      far: ground - 74 * scale,
      near,
      anchor: { x: anchor.x, y: anchor.y + (scene.roomy?.cast ?? 0) * spread },
      dog: at,
      friend: friend ? { x: anchor.x + 66 * spread, y: ground } : null,
      size,
      mouth: mouthOf(at, size, beside ? 'left' : 'above', true, left + 20, pile ? pile.x - (scene.pile!.half + 8) * spread : W - 20),
      // It may grow out of the window: that is how big it feels.
      pile: pile ? { ...pile, high: pile.y / spread + 60 } : null,
      books: scene.books ? standing({ x: anchor.x + scene.books.x * spread, y: anchor.y + scene.books.y * spread }, spread, roof, W - 14, at.x + (52 * size) / DRAWN, true) : null,
      tree,
      way: 'wide',
      sky: H * 0.2,
    }
  }
  const all = part(' [data-stage]') ?? new DOMRect(0, window.scrollY + H - 200, W, 120)
  // Small choices lie on the grass beside him. With enough room above them he comes to the middle.
  const choices = part(' [data-at="beside"] .chips')
  const above = choices ? choices.top - all.top : all.height
  const roomy = scene.roomy && above >= scene.roomy.from ? scene.roomy : null
  const box = roomy ? new DOMRect(all.x, all.y, all.width, above) : all
  const room = roomy?.room ?? scene.room
  const hills = roomy?.hills ?? scene.hills
  const aside = roomy?.aside && isTelling() ? roomy.aside : 0
  const stand = roomy?.dog ?? scene.dog
  const hasDog = stand && { ...stand, x: stand.x + aside }
  const land = part(' [data-land]')
  const column = Math.min(W, 520)
  const sides = (roomy?.most ?? scene.most ?? 1.4) * (W < 600 ? Math.min(1.1, W / 390) : W / 390)
  // More space than in the design makes the picture grow. With less, the free space gets less first, above him and in front of
  // his feet, each by its share in the design. He only shrinks once his ears would touch what is above. On a phone he never takes
  // more of the height than at his largest in the design (18 of 100), and a little more only where the page is about him.
  const ground = hasDog ? (scene.foot ?? -hasDog.y) : 0
  const tall = hasDog ? (isWinter(get()) ? 150 : 126) * hasDog.k - hasDog.y - ground : room
  const least = Math.min(ground, 14)
  const fits = box.height >= room ? box.height / room : Math.min(1, box.height / (tall + (hasDog ? 12 + least : 0)))
  const wish = clamp(0.5, fits, Math.min(sides, (scene.big ?? 1.87) / (hasDog?.k ?? 1)))
  const share = H <= 500 ? 0.36 : scene.star ? 0.24 : 0.18
  const scale = hasDog && (W < 600 || H <= 500) ? Math.min(wish, (H * share) / (126 * hasDog.k)) : wish
  const free = box.height - tall * scale
  const front = hasDog && (scale < wish || box.height < room) ? Math.max(least * scale, Math.min((free * ground) / Math.max(1, room - tall), free - 12 * scale)) : ground * scale
  // The whole picture comes down, so the hills stay where they belong: under his feet.
  const base = box.bottom + ground * scale - front
  const landBase = land ? land.bottom : base
  const anchor = { x: box.left + box.width / 2, y: base }
  // On the first page the sun stays above the name, however short the window is.
  const [, top = 0, low = top] = scene.sun ?? []
  const high = look.scene === 'door' ? Math.min(top, H * 0.085) : H <= 750 ? low : top
  const side = (column / 390) * (Math.abs(hasDog?.x ?? 0) > 100 ? 1 : scale)
  const feet = hasDog ? base + hasDog.y * scale : base
  // With his winter cap on he is 150 high instead of 126. Where that would reach the words above, he is drawn a little smaller.
  const k = hasDog ? Math.min(hasDog.k * scale, isWinter(get()) ? (feet - all.top - 4) / 150 : Infinity) : 0
  // His ears and his tail stay on the page, also when he steps aside.
  const dog = hasDog ? { x: clamp(8 + 48 * k, anchor.x + (friend ? -66 * scale : hasDog.x * side), W - 6 - 58 * k), y: feet } : null
  const size = DRAWN * k * (friend ? PAIR : 1)
  // Below the last words. What flies stays under this line, and so does the pile.
  const sky = Math.max(50, all.top + 16)
  const pile = scene.pile && { x: anchor.x + scene.pile.x * scale, y: base + scene.pile.y * scale }
  const far = landBase + hills[0] * (land ? 1 : scale)
  const near = hills[1] === null ? Math.max(page.scrollHeight, H) + 60 : landBase + hills[1] * scale
  // The tree is as large as the sky above it allows.
  const lot = roomy ? roomy.tree : scene.tree
  const [off, hill] = typeof lot === 'object' ? [lot[0], near] : [lot ?? 0, far]
  const foot = { x: anchor.x + off * (column / 390) * (Math.abs(off) > 100 ? 1 : scale), y: 0 }
  foot.y = hill + crest(HILL, (foot.x / W) * 390) + 13 * scale
  const grown = Math.min(1.12 * scale, (foot.y - sky + 4) / TREE)
  return {
    wide: false,
    scale,
    sun: wide.matches ? { x: W * scene.wide.sun[0], y: H * scene.wide.sun[1], on: true } : scene.sun ? { x: W - scene.sun[0] - (W - column) / 2 + Math.max(0, 390 - W) * 0.8, y: high, on: true } : null,
    far,
    near,
    anchor: { x: anchor.x, y: anchor.y + (roomy?.cast ?? 0) * scale },
    dog,
    friend: friend && hasDog ? { x: anchor.x + 66 * scale, y: feet } : null,
    size,
    mouth: dog && mouthOf(dog, size, roomy?.says ?? scene.says ?? 'above', false, 0, pile ? pile.x - (scene.pile!.half + 7) * scale : W),
    pile: pile ? { ...pile, high: (pile.y - sky) / scale } : null,
    // On a short phone the lower edge of the free space comes before the place where they would stand.
    books: scene.books && dog ? standing({ x: anchor.x + (scene.books.x * column) / 390, y: Math.min(base + scene.books.y * scale, box.bottom - 5) }, scale, all.top + 4, W - 8, dog.x + 52 * k, false) : null,
    tree: lot !== undefined && grown > 0.4 ? { ...foot, k: grown } : null,
    way: `${roomy ? 'middle' : 'corner'}${aside}`,
    sky,
  }
}

/** What he does while nothing happens, and how long it takes: look around, tilt his head, flick an ear, lick his nose, yawn at night. */
const IDLE = { look: 2800, tilt: 2100, ear: 560, lick: 800, yawn: 2000 }

export function World() {
  const look = useLook()
  const scene = SCENES[look.scene]
  const wears = useApp((s) => s.wears)
  const winter = useApp(isWinter)
  const light = useLight()
  const passing = usePassing()
  const now = useRef<Light>(light)
  now.current = light
  const telling = useTelling()
  const root = useRef<HTMLDivElement>(null)
  const sun = useRef<HTMLDivElement>(null)
  const far = useRef<HTMLDivElement>(null)
  const near = useRef<HTMLDivElement>(null)
  const cast = useRef<HTMLDivElement>(null)
  const dog = useRef<HTMLDivElement>(null)
  const pal = useRef<HTMLDivElement>(null)
  const hop = useRef<HTMLDivElement>(null)
  const air = useRef<HTMLDivElement>(null)
  const pile = useRef<HTMLDivElement>(null)
  const tree = useRef<HTMLDivElement>(null)
  const fires = useRef<HTMLDivElement>(null)

  const [isWide, setWide] = useState(wide.matches)
  const [gait, setGait] = useState<Gait>(null)
  const [barking, setBarking] = useState(false)
  const [word, setWord] = useState<string | null>(null)
  const [talking, setTalking] = useState(false)
  const hush = useRef(0)
  const [extra, setExtra] = useState<{ mood?: Mood; bone?: boolean; took?: boolean }>({})
  const [hearts, setHearts] = useState<number[]>([])

  const plan = useRef<Plan | null>(null)
  const born = useRef(performance.now())
  const scrolled = useRef(0)
  const journey = useRef(0)
  /** counts his walks. Only the newest one may end with him sitting down. */
  const walks = useRef(0)
  const onHisWay = useRef(false)

  const [side, setSide] = useState<{ right: boolean; tuck?: boolean; now?: boolean }>({ right: false })
  const facing = useRef(false)
  const turns = useRef(0)
  const onFours = useRef(false)
  /** How long he needs before he can go this way. */
  const turning = (right: boolean) => (facing.current === right ? 0 : onFours.current ? 190 : 110)

  /** He is drawn facing left. To go right he looks at us for a moment, pulls in his tail, and is mirrored. */
  const face = async (right: boolean) => {
    const mine = ++turns.current
    const ms = turning(right)
    if (ms) {
      if (onFours.current) setGait({ pose: 'sit' })
      onFours.current = false
      setSide({ right: facing.current, tuck: true })
      await wait(ms)
      if (mine !== turns.current) return
      facing.current = right
      flushSync(() => setSide({ right, tuck: true, now: true }))
      void hop.current?.offsetWidth
    }
    setSide({ right })
  }

  const step = (pose: 'walk' | 'run', way: number, ms: number) => {
    onFours.current = true
    setGait({ pose, step: stepFor(pose, way, ms) })
  }

  const sitDown = () => {
    // Every walk is over now, also one he was only turning round for.
    walks.current++
    onHisWay.current = false
    onFours.current = false
    setGait(null)
    // Once he sits, his tail goes back to its own side.
    const mine = turns.current
    if (facing.current)
      void wait(300).then(() => {
        if (mine === turns.current && getLook().pose !== 'lie') void face(false)
      })
  }

  /** The sparks of the new year have the sky between the last words and the hills. */
  const openSky = () => {
    const el = fires.current
    const p = plan.current
    if (!el || !p) return
    const left = p.wide ? (p.mouth?.from ?? 0) : 0
    const high = p.far - p.sky
    Object.assign(el.style, { left: `${left}px`, top: `${p.sky}px`, width: `${document.documentElement.clientWidth - left}px`, height: `${Math.max(0, high)}px` })
    el.toggleAttribute('data-none', high < 84)
  }

  /** Moves everything to where it belongs. `ms` 0: at once, as when the window is dragged. */
  const settle = (ms: number, walk: boolean) => {
    const p = measure()
    const first = performance.now() - born.current < 80
    const quiet = still() || first || ms === 0
    const shift = scrolled.current
    scrolled.current = 0
    plan.current = p
    setMouth(p.mouth)
    setStand(p.books && { ...p.books, ms: quiet ? 0 : ms })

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
      // It was not there: then it comes up where it belongs, and does not cross the title on its way.
      if (p.sun && s.style.opacity === '0') s.style.transform = `translate3d(${p.sun.x}px, ${p.sun.y}px, 0)`
      else glide(s, p.sun ?? { x: now.x, y: now.y - shift }, ms * 1.25, EASE.travel)
      s.style.opacity = p.sun ? '1' : '0'
    }
    const t = tree.current
    if (t) {
      const before = Number(t.style.getPropertyValue('--k')) || 0
      const from = whereNow(t)
      const now = p.tree ?? { ...from, y: from.y - shift, k: before }
      const goal = `translate3d(${now.x}px, ${now.y}px, 0)`
      t.getAnimations().forEach((a) => a.id === 'glide' && a.cancel())
      t.style.setProperty('--k', String(now.k))
      t.style.transform = goal
      // It goes with the land. Where there was none, it fades in at its place.
      if (!quiet && before && t.style.opacity !== '0' && p.tree) t.animate([{ transform: `translate3d(${from.x}px, ${from.y - shift}px, 0) scale(${(from.k * before) / now.k})` }, { transform: goal }], { duration: ms, easing: EASE.travel }).id = 'glide'
      t.style.opacity = p.tree ? '1' : '0'
    }
    openSky()
    // On a longer page a flake has further to fall, and takes longer.
    root.current?.style.setProperty('--slow', clamp(0.7, root.current.offsetHeight / 860, 3).toFixed(2))
    if (cast.current) {
      cast.current.style.transform = `translate3d(${p.anchor.x}px, ${p.anchor.y}px, 0)`
      cast.current.style.setProperty('--s', String(p.scale))
      cast.current.dataset.way = p.way
      document.querySelector<HTMLElement>('.screen:not(.ghost) .stage')?.setAttribute('data-way', p.way)
    }
    // Once it flies apart, it no longer belongs to any screen.
    if (pile.current && p.pile && getLook().pile === 'stands') {
      const { style } = pile.current
      style.transform = `translate3d(${p.pile.x}px, ${p.pile.y}px, 0) scale(${p.scale})`
      style.setProperty('--high', p.pile.high.toFixed(0))
      pile.current.querySelectorAll<HTMLElement>('.w-piece').forEach((el) => el.toggleAttribute('data-out', Number(el.dataset.top) > p.pile!.high))
    }
    if (p.wide) {
      const words = part('')
      root.current?.querySelectorAll<HTMLElement>('.w-hill .w-plant').forEach((el) => {
        const x = (parseFloat(el.style.left) / 100) * innerWidth
        el.toggleAttribute('data-under', !!words && x > words.left - 6 && x < words.right + 14)
      })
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
      // What he says stays under the words of the page, and inside the window.
      el.style.setProperty('--roof', `${to.y - p.sky}px`)
      el.style.setProperty('--space', `${document.documentElement.clientWidth - to.x}px`)
      el.style.transform = goal
      if (quiet || wasGone) {
        if (el === dog.current) sitDown()
        if (still() && walk && !first) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180 })
        continue
      }
      const isDog = el === dog.current
      const k = (from.k * before) / p.size
      const way = Math.abs(to.x - from.x) / ((k + 1) * 0.5 * (p.size / DRAWN))
      // Up and down he goes with the land he stands on.
      const ride = (easing: string, time: number) => {
        const b = el.animate([{ translate: `0 ${y - to.y}px` }, { translate: '0 0' }], { duration: time, easing })
        b.id = 'glide'
      }
      // The room may still change while he is walking. Then he walks on, to the new place.
      if (isDog && way > 18 && (walk || onHisWay.current)) {
        const mine = ++walks.current
        const right = to.x > from.x
        const lag = turning(right)
        const pose = way / SPEED.walk > 1080 ? 'run' : 'walk'
        const time = pose === 'run' ? clamp(600, way / SPEED.run, 1500) : Math.max(440, way / SPEED.walk)
        onHisWay.current = true
        if (Math.abs(y - to.y) > 0.5) ride(EASE.travel, Math.max(ms, 380))
        trot(el, { x: from.x, y: to.y, k }, to, time, lag)
        const turned = face(right)
        if (!lag) step(pose, way, time)
        else void turned.then(() => mine === walks.current && onHisWay.current && step(pose, way, time))
        // He slides the last bit into his seat.
        void wait(lag + time - 110).then(() => mine === walks.current && sitDown())
        continue
      }
      // He is there already. Whatever he was in the middle of, he sits.
      if (isDog && (walk || onHisWay.current)) sitDown()
      if (far < 0.5 && Math.abs(k - 1) < 0.001) continue
      const a = el.animate([{ transform: `translate3d(${from.x}px, ${y}px, 0) scale(${k})` }, { transform: goal }], { duration: ms, easing: EASE.travel })
      a.id = 'glide'
    }
  }

  useEffect(() => beforeLeaving(() => (scrolled.current = window.scrollY)), [])

  useLayoutEffect(() => {
    journey.current++
    setExtra({})
    setWord(null)
    setTalking(false)
    sun.current?.getAnimations().forEach((a) => a.id === 'days' && a.cancel())
    passTo(null)
    settle(700, true)
  }, [look.scene, look.friend !== null, isWide])
  useEffect(() => () => passTo(null), [])

  // It begins to snow, or it stops. The tree has to know where to stand.
  const snowed = useRef(winter)
  useLayoutEffect(() => {
    if (snowed.current === winter) return
    snowed.current = winter
    settle(0, false)
  }, [winter])

  // He steps aside for his bubble, and back when it is gone.
  const told = useRef(telling)
  useLayoutEffect(() => {
    if (told.current === telling) return
    told.current = telling
    settle(500, true)
  }, [telling])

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
      if (p.way !== old.way) settle(700, true)
      else if (moved > 1) settle(380, false)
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

  const guide = useGuide()
  const [eyes, ahead] = useGaze(root, dog)
  // The pile is so high that he has to look up to it. In the tour he looks where his paw points.
  useEffect(() => {
    ahead.current(guide?.gaze ?? (look.pile === 'stands' ? { lx: 0.95, ly: -0.95 } : null))
  }, [look.pile, guide?.gaze])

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
    const walkTo = async (x: number, ms: number, pose: 'walk' | 'run' = 'walk') => {
      const el = dog.current
      const p = plan.current
      if (!el || !p?.dog) return
      const from = whereNow(el)
      const to = { x, y: p.dog.y }
      const mine = ++walks.current
      onHisWay.current = false
      const right = x > from.x
      const lag = turning(right)
      el.getAnimations().forEach((a) => a.id === 'glide' && a.cancel())
      el.style.transform = `translate3d(${to.x}px, ${to.y}px, 0)`
      const a = trot(el, from, to, ms, lag)
      const turned = face(right)
      const way = Math.abs(x - from.x) / (p.size / DRAWN)
      if (!lag) step(pose, way, ms)
      else void turned.then(() => mine === walks.current && step(pose, way, ms))
      await a.finished.catch(() => {})
    }
    /** Two nights in a few seconds. Sun and moon take turns, and the one that was up comes back to its place. */
    const passNights = async (p: Plan, gone: () => boolean) => {
      const el = sun.current
      if (!el || !p.sun) return
      const home = p.sun
      const left = p.wide ? (p.mouth?.from ?? 0) : 0
      const width = root.current!.clientWidth - left
      const middle = left + width / 2
      const reach = width * 0.43
      // They rise and set behind the hills, and stay below the words.
      const low = p.far + 90 * (p.wide ? 1.8 : 1)
      const high = Math.max(home.y, p.sky + 34)
      const at = (t: number) => ({ x: middle - Math.cos(t * Math.PI) * reach, y: low - Math.sin(t * Math.PI) * (low - high) })
      const start = Math.acos(clamp(-0.98, (middle - home.x) / reach, 0.98)) / Math.PI
      const off = { x: home.x - at(start).x, y: home.y - at(start).y }
      const DAY = 800
      const arcs = [
        { from: start, to: 1, ms: Math.max(420, (1 - start) * DAY) },
        { from: 0, to: 1, ms: DAY },
        { from: 0, to: 1, ms: DAY },
        { from: 0, to: 1, ms: DAY },
        { from: 0, to: start, ms: Math.max(520, start * DAY) },
      ]
      const all = arcs.reduce((n, a) => n + a.ms, 0)
      const frames: Keyframe[] = []
      let before = 0
      arcs.forEach(({ from, to, ms }, i) => {
        for (let n = 0; n <= 14; n++) {
          const u = n / 14
          const t = from + (to - from) * u
          const { x, y } = at(t)
          const near = i === 0 ? 1 - u : i === 4 ? u : 0
          // The last one stays up: from the top of the sky it goes straight to its own place.
          const stays = i === 4 && start > 0.5
          const over = !stays ? y + off.y * near - home.y : t < 0.5 ? y - home.y : (high - home.y) * (1 - ((t - 0.5) / (start - 0.5)) ** 2)
          frames.push({ translate: `${(x + off.x * near - home.x).toFixed(1)}px ${over.toFixed(1)}px`, offset: Math.min(1, (before + ms * u) / all) })
        }
        before += ms
      })
      const real = now.current
      const nightFirst = real === 'night'
      const days = el.animate(frames, { duration: all })
      days.id = 'days'
      for (const [i, { ms }] of arcs.entries()) {
        const moon = i % 2 === 0 ? nightFirst : !nightFirst
        // It gets light or dark while one of them is low.
        const [rise, set] = i === 0 ? [0, 0.3] : [i === 4 ? 0.12 : 0.06, 0.76]
        await wait(ms * rise)
        if (gone()) return
        passTo({ light: i === 0 || i === 4 ? real : moon ? 'night' : 'day', moon })
        await wait(ms * (i === 4 ? 1 - rise : set - rise))
        if (gone()) return
        if (i < 4) {
          passTo({ light: 'evening', moon })
          await wait(ms * (1 - set))
          if (gone()) return
        }
      }
      passTo(null)
    }
    castAs(async (act: Act, ms: number) => {
      if (act === 'tell') {
        // First he arrives and sits down. Then he talks.
        for (let i = 0; i < 44 && (onHisWay.current || onFours.current); i++) await wait(50)
        clearTimeout(hush.current)
        if (!still()) setTalking(true)
        hush.current = window.setTimeout(() => setTalking(false), ms)
        return
      }
      // Being petted or jumping for joy never stops him on his way.
      const mine = act === 'pet' || act === 'hop' ? journey.current : ++journey.current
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
        const from = innerWidth + p.size * 0.7
        el.classList.remove('away')
        el.style.opacity = '1'
        nowHere()
        el.getAnimations().forEach((a) => a.id === 'glide' && a.cancel())
        el.style.transform = `translate3d(${home.x}px, ${home.y}px, 0)`
        const way = (from - home.x) / (p.size / DRAWN)
        const time = clamp(700, way / SPEED.run, 1300)
        void face(false)
        step('run', way, time)
        await trot(el, { x: from, y: home.y, k: 1 }, home, time, 0).finished.catch(() => {})
        if (gone()) return
        const name = document.querySelector<HTMLElement>('.name')
        const top = home.y - scrollY - p.size * 0.93
        const jump = clamp(24, top - (name?.getBoundingClientRect().bottom ?? top - 60) + p.size * 0.03, innerHeight * 0.4)
        sitDown()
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
      const p = plan.current
      if (act === 'nights') {
        // He has to lie down first.
        for (let i = 0; i < 40 && !gone() && (onHisWay.current || onFours.current); i++) await wait(50)
        if (!gone() && !still() && p) await passNights(p, gone)
        return
      }
      if (act === 'nudge') {
        // A run-up, a leap, and his head meets the pile. That is the moment this is done; he lands by himself.
        if (!p?.dog || !p.pile || still()) return
        const k = p.size / DRAWN
        setExtra({ mood: 'joy' })
        await walkTo(p.pile.x - (SCENES[getLook().scene].pile!.half + 4) * p.scale - 56 * k, 330, 'run')
        if (gone()) return
        const leap = 640
        air.current?.animate(
          [
            { transform: 'none', easing: 'cubic-bezier(.2, .6, .35, 1)' },
            { transform: `translate(${26 * k}px, ${-58 * k}px) rotate(9deg)`, offset: 0.4, easing: 'cubic-bezier(.6, 0, .85, .5)' },
            { transform: `translate(${-6 * k}px, 0) scale(1.05, .93)`, offset: 0.86, easing: 'ease-out' },
            { transform: 'none' },
          ],
          { duration: leap },
        )
        dog.current?.querySelector('.w-shade')?.animate([{ opacity: 1 }, { opacity: 0.35, scale: '.7 1', offset: 0.4 }, { opacity: 1, offset: 0.86 }, { opacity: 1 }], { duration: leap })
        await wait(leap * 0.36)
        if (gone()) return
        if (get().sounds) void bark()
        void wait(leap * 0.5).then(() => !gone() && sitDown())
        return
      }
      // fetch: off to the bone, nose down, and proudly back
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
      await walkTo(there, 520)
      if (gone()) return
      setGait({ pose: 'sniff' })
      await wait(300)
      if (gone()) return
      treat()
      await wait(130)
      if (gone()) return
      await walkTo(home, 620)
      if (gone()) return
      sitDown()
      void jump()
    })
    return () => castAs(null)
  }, [])

  /* ---------- small things he does by himself ---------- */
  const [idle, setIdle] = useState<string | null>(null)
  /** the butterfly sits on his nose */
  const [guest, setGuest] = useState(false)
  const rest = gait === null && !talking && !barking && extra.mood === undefined && look.pose === 'sit' && (look.mood === 'happy' || look.mood === 'calm' || look.mood === 'joy')
  const free = rest && !guest
  const late = light === 'night'
  const quiet = useStill()
  useEffect(() => {
    if (!free || quiet) return
    let last = ''
    let t = 0
    const next = () => {
      t = window.setTimeout(() => {
        const acts = (Object.keys(IDLE) as (keyof typeof IDLE)[]).filter((a) => a !== last && (a !== 'yawn' || late))
        const act = acts[Math.floor(Math.random() * acts.length)]
        last = act
        setIdle(act)
        t = window.setTimeout(() => {
          setIdle(null)
          next()
        }, IDLE[act])
      }, 2400 + Math.random() * 4200)
    }
    next()
    return () => {
      clearTimeout(t)
      setIdle(null)
    }
  }, [free, late, quiet])

  /** The room for a butterfly, and his nose, as long as he sits still. None while he shows somebody around. */
  const openAir = (): Air | null => {
    const p = plan.current
    if (!p || !root.current || guide) return null
    const k = p.size / DRAWN
    const ground = p.dog?.y ?? p.anchor.y
    // No room between the words and the grass: then it comes another time.
    if (ground - 40 * k - p.sky < 24) return null
    return {
      wide: p.wide,
      k,
      left: p.mouth?.from ?? 0,
      right: root.current.clientWidth,
      top: p.wide ? p.sky : Math.max(p.sky, ground - 210 * Math.max(k, 0.9)),
      low: ground - 40 * k,
      nose: p.dog && !getLook().away ? { x: p.dog.x, y: p.dog.y - 102 * k } : null,
    }
  }

  const colour = (what: 'sky' | 'far' | 'near', c: string) => lit(light, what, winter ? cold(what, c) : c, winter)
  const sky = colour('sky', scene.sky)
  const back = colour('far', scene.land[0])
  const front = colour('near', isWide && scene.hills[1] === null ? '#c9dfc8' : scene.land[1])
  /** Grass on a hill of this colour. In the snow it is frozen. */
  const grass = (what: 'far' | 'near', i: 0 | 1, much: number) => lit(light, what, winter ? '#a3bfc4' : mix(scene.land[i], '#6f9f80', much), winter)
  // Around the page the browser goes on with its colour: the first line of the sky, which changes as slowly as the sky does.
  const [top, low] = skyEnds(light, sky, winter)
  const bottom = isWide || scene.hills[1] !== null ? front : scene.hills[0] < 100 ? back : low
  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', top)
    const { style } = document.documentElement
    style.setProperty('--around', top)
    style.setProperty('--below', bottom)
    const t = setTimeout(() => (style.transition = 'background-color .7s ease'), 60)
    return () => clearTimeout(t)
  }, [top, bottom])

  const sparks = winter && light === 'night' && !scene.calm && !quiet && !passing
  useLayoutEffect(openSky, [sparks])

  // He falls asleep once he lies, not on the way there.
  const mood = extra.mood ?? guide?.mood ?? (gait && look.mood === 'asleep' ? 'sleepy' : look.mood)
  const says = word ?? (gait ? null : look.says)
  return (
    <>
      <div ref={root} className="world" data-light={light} data-passing={passing ? (passing.moon ? 'moon' : 'sun') : undefined} data-wide={isWide || undefined} data-scene={look.scene} data-calm={scene.calm || undefined} style={{ '--sky': sky, '--far': back, '--near': front, '--far-grass': grass('far', 0, 0.34), '--near-grass': grass('near', 1, 0.36), '--fore-grass': grass('near', 1, 0.6), '--fir': winter ? lit(light, 'far', '#7fa8a2', true) : undefined } as React.CSSProperties}>
        <div className="w-sky" />
        <div className="w-night" aria-hidden="true">
          {STARS.map(([x, y, r], i) => (
            <i key={i} style={{ left: `${x}%`, top: `${y}%`, width: r, height: r, animationDelay: `${(i * 0.7) % 4}s` }} />
          ))}
          <b />
        </div>
        <div ref={sun} className="w-sun" aria-hidden="true">
          <i />
        </div>
        <div className="w-clouds" aria-hidden="true">
          <Cloud />
          <Cloud />
          <Cloud />
        </div>
        {sparks && (
          <div ref={fires} className="w-fires" aria-hidden="true">
            <Fireworks />
          </div>
        )}
        <Hill at={far} on="far" path={isWide ? FAR : HILL} wide={isWide} winter={winter} />
        <Hill at={near} on="near" path={isWide ? NEAR : HILL} wide={isWide} winter={winter} />
        {winter && (
          <div ref={tree} className="w-tree" aria-hidden="true">
            <Tree />
          </div>
        )}
        {winter ? <Snow /> : <Drift />}
        <div ref={cast} className="w-cast" aria-hidden="true">
          <Props of={scene.props ?? []} took={extra.took === true} friend={look.friend !== null} winter={winter} layer="back" />
        </div>
        <div ref={pal} className="w-actor w-pal" aria-hidden="true">
          {look.friend && (
            <>
              <Shade pose={look.pose} />
              <Biscuit pose={look.pose} mood={look.mood} wears={look.friend.wears} winter={winter} />
            </>
          )}
        </div>
        <div ref={dog} className="w-actor" data-lies={(gait?.pose ?? look.pose) === 'lie' || undefined}>
          <Shade pose={gait?.pose ?? look.pose} right={side.right} />
          <div ref={air} className="w-air">
            <div ref={hop} className="w-turn" data-right={side.right || undefined} data-tuck={side.tuck || undefined} data-now={side.now || undefined} style={gait?.step ? ({ '--pace': `${Math.round(gait.step)}ms` } as React.CSSProperties) : undefined}>
              <Biscuit pose={gait?.pose ?? look.pose} mood={mood} bone={extra.bone ?? guide?.bone ?? look.bone} wears={wears} winter={winter} barking={barking} talking={talking} idle={guest ? 'nose' : idle} />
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
        {look.pile && <Pile at={pile} bursts={look.pile === 'bursts'} />}
        <Fore winter={winter} />
        <Butterfly
          winter={winter}
          air={openAir}
          rest={rest && !telling && !scene.calm}
          watch={(at) => eyes.current(at)}
          onNose={(on) => {
            setGuest(on)
            eyes.current(null, on)
            if (!on) {
              // It tickles.
              setIdle('ear')
              window.setTimeout(() => setIdle(null), IDLE.ear)
            }
          }}
        />
        <div className="w-cast w-front" aria-hidden="true" ref={useFollow(cast)}>
          <Props of={scene.props ?? []} took={extra.took === true} friend={look.friend !== null} winter={winter} layer="front" />
        </div>
        {winter && <Snow front />}
      </div>
      <Edges top={top} bottom={bottom} wide={isWide} />
    </>
  )
}

/** His shadow stays on the grass, also when he does not. */
export const Shade = ({ pose, right }: { pose: Pose; right?: boolean }) => <i className="w-shade" data-pose={pose} data-right={right || undefined} />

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

const Hill = ({ at, on, path, wide, winter }: { at: RefObject<HTMLDivElement | null>; on: 'far' | 'near'; path: string; wide: boolean; winter: boolean }) => (
  <div ref={at} className={`w-hill w-${on}`} aria-hidden="true">
    <svg className="w-land" viewBox={`0 -60 ${wide ? 1600 : 390} 130`} preserveAspectRatio="none">
      <path d={path} />
    </svg>
    <Plants on={on} path={path} wide={wide} winter={winter} />
  </div>
)

const Cloud = () => (
  <svg viewBox="0 0 200 70">
    <path d="M28 62C6 62 2 36 24 33C24 12 56 6 66 22C78-2 124-2 130 24C152 14 172 30 164 44C190 42 192 62 172 62Z" />
  </svg>
)

/** Never behind the title of a page on a phone. The second line is only for the big sky of wide windows. */
const STARS: [x: number, y: number, size: number][] = [
  [7, 3.5, 3], [19, 5.5, 2], [31, 2.5, 2], [43, 5, 3], [56, 3, 2], [68, 6, 2], [92, 21, 3], [9, 24, 2], [48, 23.5, 2], [73, 27, 3], [28, 30, 2], [95, 37, 2], [4, 42, 3], [61, 44, 2],
  [51, 13, 3], [58, 24, 2], [66, 15, 2], [79, 9, 2], [84, 34, 3], [70, 36, 2], [96, 11, 2], [45, 34, 2], [39, 9, 2],
]

/**
 * He looks at the mouse, and at whatever was touched last. Nothing there: he watches the butterfly.
 * What comes back tells his eyes where to look. `hold`: he keeps looking there, whatever moves.
 */
function useGaze(root: RefObject<HTMLDivElement | null>, dog: RefObject<HTMLDivElement | null>) {
  const eyes = useRef<(at: Spot | null, hold?: boolean) => void>(() => {})
  /** where he looks while there is nothing else to see */
  const ahead = useRef<(way: { lx: number; ly: number } | null) => void>(() => {})
  const quiet = useStill()
  useEffect(() => {
    if (quiet) return
    let home = { lx: 0, ly: 0 }
    let frame = 0
    let rest = 0
    let moved = -1e4
    let held = false
    let x = 0
    let y = 0
    const turn = (lx: number, ly: number) => {
      dog.current?.style.setProperty('--lx', lx.toFixed(2))
      dog.current?.style.setProperty('--ly', ly.toFixed(2))
    }
    const rested = () => turn(home.lx, home.ly)
    const look = (to: Spot) => {
      const el = dog.current
      if (!el) return
      const box = el.getBoundingClientRect()
      const size = Number(el.style.getPropertyValue('--size').replace('px', '')) || DRAWN
      const dx = to.x - box.left
      const dy = to.y - (box.top - size * 0.62)
      const far = Math.hypot(dx, dy) || 1
      const pull = Math.min(1, far / 160)
      turn((dx / far) * pull, (dy / far) * pull)
    }
    ahead.current = (way) => {
      home = way ?? { lx: 0, ly: 0 }
      if (!held) rested()
    }
    eyes.current = (at, hold = false) => {
      held = hold
      if (hold) turn(0, 0)
      else if (performance.now() - moved < 2500) return
      else if (at) look({ x: at.x, y: at.y - (root.current?.dataset.wide === undefined ? scrollY : 0) })
      else rested()
    }
    const aim = () => {
      frame = 0
      if (!held) look({ x, y })
      root.current?.style.setProperty('--px', ((x / innerWidth) * 2 - 1).toFixed(3))
    }
    const at = (e: PointerEvent) => {
      x = e.clientX
      y = e.clientY
      moved = performance.now()
      frame ||= requestAnimationFrame(aim)
      clearTimeout(rest)
      if (e.pointerType !== 'mouse') rest = window.setTimeout(rested, 1400)
    }
    addEventListener('pointermove', at, { passive: true })
    addEventListener('pointerdown', at, { passive: true })
    return () => {
      removeEventListener('pointermove', at)
      removeEventListener('pointerdown', at)
      cancelAnimationFrame(frame)
      clearTimeout(rest)
      turn(0, 0)
    }
  }, [root, dog, quiet])
  return [eyes, ahead] as const
}
