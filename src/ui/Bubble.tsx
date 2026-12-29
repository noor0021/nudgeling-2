import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { set, useApp } from '../app/store.ts'
import { biscuit, setTelling, useMouth, type Mouth } from '../world/stage.ts'
import { clamp, onPage, still, wait } from './motion.ts'

/** His mouth moves about as long as somebody needs to read it. */
export const talkTime = (words: string) => clamp(1200, words.length * 34, 2900)

/** The tail of the bubble: it leaves the edge that faces him and bends to his mouth. */
function tail(w: number, h: number, x: number, y: number, from: number) {
  const beside = Math.max(x - w, -x) >= Math.max(y - h, -y)
  const edge = beside ? (x > w ? w - 1 : 1) : y > h ? h - 1 : 1
  const at = clamp(30, beside ? y - 4 : from, (beside ? h : w) - 30)
  const bend = edge + ((beside ? x : y) - edge) * 0.6
  const point = (along: number, out: number) => (beside ? `${out.toFixed(1)} ${along.toFixed(1)}` : `${along.toFixed(1)} ${out.toFixed(1)}`)
  return `M${point(at - 11, edge)}Q${point(at - 4, bend)} ${x.toFixed(1)} ${y.toFixed(1)}Q${point(at + 5, bend)} ${point(at + 11, edge)}Z`
}

/**
 * Puts the bubble next to his face. On phones it has its place on the page and only makes room for
 * him; on wide windows it stands in the picture. `m.k` is his size, so everything keeps its distance.
 */
function place(el: HTMLElement, m: Mouth) {
  const { style } = el
  style.cssText = ''
  const { k, side } = m
  const ears = 46 * k + 10
  const free = getComputedStyle(el).position === 'absolute'
  let at = { x: 0, y: 0 }
  if (m.fixed) {
    style.position = 'fixed'
    style.margin = '0'
    style.left = style.top = '0'
    // Its width comes from the words alone, not from the screen that is still sliding in around it.
    style.width = 'max-content'
    style.maxWidth = `${side === 'left' ? Math.min(330, m.x - ears - m.from) : Math.min(innerHeight > 500 ? 340 : 380, m.to - m.from)}px`
    const w = el.offsetWidth
    const h = el.offsetHeight
    at = side === 'left' ? { x: m.x - ears - w, y: clamp(16, m.y - 14 * k - h / 2, innerHeight - h - 16) } : { x: clamp(m.from, m.x - 40, m.to - w), y: m.y - 47 * k - 14 - h }
    style.left = `${at.x}px`
    style.top = `${at.y}px`
  } else {
    const stage = el.parentElement!
    const s = onPage(stage)
    if (free) {
      if (side === 'right') style.left = `${m.x + ears - s.x}px`
      const room = Math.min(stage.offsetWidth, m.to - s.x)
      if (room < stage.offsetWidth) style.maxWidth = `${room}px`
      const w = el.offsetWidth
      const h = el.offsetHeight
      // Above him it is in the middle, but always wide enough for the tail to pass beside his head.
      if (side === 'above') style.left = `${clamp(0, Math.max(m.x - w / 2, m.x + 60 * k + 36 - w) - s.x, room - w)}px`
      style.top = `${side === 'right' ? clamp(8, m.y - 14 * k - h / 2 - s.y, stage.offsetHeight - h) : Math.max(0, m.y - 47 * k - 16 - h - s.y)}px`
    } else if (side === 'left') {
      style.marginRight = `${Math.max(0, s.x + stage.offsetWidth - (m.x - ears))}px`
      const own = onPage(el).y
      // As high as his face, as far as there is room.
      style.top = `${clamp(s.y + 8 - own, m.y - 8 * k - el.offsetHeight / 2 - own, 0)}px`
    }
    at = onPage(el)
  }
  const cheek = { left: [-21, 0], right: [21, 0], above: [21, -1], below: [-18, 5] }[side]
  const x = m.x + cheek[0] * k - at.x
  const y = m.y + cheek[1] * k - at.y
  style.transformOrigin = `${x}px ${y}px`
  el.querySelector('path')!.setAttribute('d', tail(el.offsetWidth, el.offsetHeight, x, y, m.x + (side === 'below' ? -56 : 60) * k - at.x))
}

/**
 * Biscuit says something: he sits down, opens his mouth, and the bubble comes out of it. In the tour
 * `open` says when. On phones another one of him talks there, with his own `mouth`.
 */
export function Bubble({ children, button, mouth: other, open }: { children: string; button?: ReactNode; mouth?: Mouth | null; open?: boolean }) {
  const el = useRef<HTMLDivElement>(null)
  const his = useMouth()
  const mouth = other === undefined ? his : other
  const [on, setOn] = useState(false)

  useLayoutEffect(() => {
    if (open !== undefined) return
    setTelling(true)
    return () => setTelling(false)
  }, [])
  useEffect(() => {
    if (open !== undefined) return
    let here = true
    void Promise.all([biscuit('tell', talkTime(children)), still() ? null : wait(340)]).then(() => here && setOn(true))
    return () => {
      here = false
    }
  }, [children])

  useLayoutEffect(() => {
    const box = el.current
    if (!box || !mouth) return
    place(box, mouth)
    let frame = 0
    const again = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => box.isConnected && place(box, mouth))
    }
    const watch = new ResizeObserver(again)
    watch.observe(box.parentElement!)
    document.fonts?.ready.then(again)
    return () => {
      watch.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [mouth, children])

  return (
    <div ref={el} className="tip" role="note" data-on={(open ?? on) || undefined}>
      <svg className="tip-tail" aria-hidden="true">
        <path />
      </svg>
      <p>
        {children} {button}
      </p>
    </div>
  )
}

/** One small explanation from Biscuit, shown once, and not at all to those who switched them off. */
export function Tip({ id, children }: { id: string; children: string }) {
  const seen = useApp((s) => !s.hints || s.tips.includes(id))
  if (seen) return null
  const done = async (e: React.MouseEvent<HTMLButtonElement>) => {
    const box = e.currentTarget.closest('.tip')
    if (!still()) await box?.animate({ opacity: 0, transform: 'scale(.86)' }, { duration: 130, easing: 'cubic-bezier(.3, .2, .6, 1)', fill: 'forwards' }).finished.catch(() => {})
    const had = box?.contains(document.activeElement)
    set((s) => ({ ...s, tips: [...s.tips, id] }))
    if (had) document.querySelector<HTMLElement>('.screen:not(.ghost) h1')?.focus({ preventScroll: true })
  }
  return (
    <Bubble
      button={
        <button type="button" className="tip-ok" onClick={(e) => void done(e)}>
          Got it
        </button>
      }
    >
      {children}
    </Bubble>
  )
}
