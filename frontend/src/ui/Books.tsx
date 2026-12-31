import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { BOOKS } from '../app/state.ts'
import { plural } from '../app/rules.ts'
import { BLUE, Drawn, GREEN, LILAC, ROSE, SUN, type Piece } from '../world/Pile.tsx'
import { useStand, type Stand } from '../world/stage.ts'
import { EASE, clamp, onPage, still } from './motion.ts'

/** Each is as high as the others, so the pile is exactly as high as its number. */
const HIGH = 22
const PIECES: Piece[] = [
  ['pages', 122, HIGH, 0, 0, LILAC], ['spine', 112, HIGH, -4, -1, ROSE], ['spine', 118, HIGH, 4, 1.2, BLUE], ['pages', 104, HIGH, -4, -1.4, GREEN], ['spine', 110, HIGH, 3, 1, SUN],
  ['spine', 98, HIGH, -5, -1.8, '#b7acd6'], ['pages', 104, HIGH, 5, 1.6, ROSE], ['spine', 94, HIGH, -2, -2, GREEN], ['pages', 96, HIGH, 4, 2.2, BLUE], ['spine', 84, HIGH, -3, -2.6, LILAC],
]
/** Where each one flies when it is taken away: out of the picture, and never across the number beside it. */
const AWAY = [[64, 30], [-22, -34], [84, 50], [-26, -28], [92, 64], [-20, -46], [80, 38], [-24, -40], [70, 70], [94, 42]]

/** Before anybody touched it. A small pile, and a question. */
const FIRST = 3
/** A finger needs some way for each book, however small they are drawn. */
const STEP = 14

type Props = {
  /** before the start, gone while somebody works, and the same question after it */
  when: 'before' | 'away' | 'after'
  /** what was said, if anything was */
  value: number | null
  /** after the start: how big it looked before */
  looked?: number | null
  onSet: (books: number) => void
  /** while it is being pulled: how high it is just now, and null once the finger lets go */
  onPull?: (books: number | null) => void
}

/**
 * "How big does it look?" The pile next to Biscuit is the answer: somebody pulls it up or down.
 * Nobody has to. After the start the same pile is back, and what is taken off it now was only air.
 */
export function Books({ when, value, looked = null, onSet, onPull }: Props) {
  const stand = useStand()
  const box = useRef<HTMLDivElement>(null)
  /** where it stood */
  const foot = useRef<Stand | null>(null)
  /** what the finger holds, until it lets go */
  const [held, keepHeld] = useState<number | null>(null)
  const setHeld = (n: number | null) => {
    keepHeld(n)
    onPull?.(n)
  }
  const grab = useRef<{ y: number; n: number; moved: boolean } | null>(null)
  /** They fall into place one after the other, once the page has arrived and its title is read. */
  const [part, setPart] = useState<'wait' | 'in' | 'there'>('wait')
  const here = when !== 'away' && stand !== null
  useEffect(() => {
    if (!here) return setPart('wait')
    // Biscuit comes from that side. He walks past first.
    const first = setTimeout(() => setPart('in'), still() ? 0 : 620)
    const then = setTimeout(() => setPart('there'), still() ? 0 : 1700)
    return () => {
      clearTimeout(first)
      clearTimeout(then)
    }
  }, [when, here])

  useLayoutEffect(() => {
    const el = box.current
    if (!el || !stand) return
    let on = true
    const page = el.closest<HTMLElement>('.screen')!
    const put = () => {
      // While a page slides in, "fixed" counts from this page and not from the window.
      const slides = page.getAnimations().filter((a) => a.playState !== 'finished')
      const from = !stand.fixed ? onPage(el.parentElement!) : slides.length ? onPage(page) : { x: 0, y: 0 }
      el.style.left = `${stand.x - from.x}px`
      el.style.top = `${stand.y - from.y}px`
      if (stand.fixed && slides.length) void Promise.allSettled(slides.map((a) => a.finished)).then(() => on && put())
    }
    put()
    // The words above it need another line, so everything below them moves: it goes there as he does.
    const was = foot.current
    foot.current = stand
    if (was && part === 'there' && stand.ms && !still()) {
      const now = new DOMMatrixReadOnly(getComputedStyle(el).transform)
      el.getAnimations().forEach((a) => a.id === 'glide' && a.cancel())
      const from = `translate(${was.x + now.e - stand.x}px, ${was.y + now.f - stand.y}px)`
      el.animate([{ transform: from }, { transform: 'none' }], { duration: stand.ms, easing: EASE.travel }).id = 'glide'
    }
    const watch = new ResizeObserver(put)
    watch.observe(el.parentElement!)
    return () => {
      on = false
      watch.disconnect()
    }
  }, [stand])

  if (!stand) return null
  const { k, high, over } = stand
  // Three short lines above the bone. Where there is no room for them, two words have to do.
  const line = 1.125 * parseFloat(getComputedStyle(document.documentElement).fontSize)
  const low = !stand.fixed && high - over < 3 * line + 2
  const n = held ?? value ?? (when === 'after' ? (looked ?? FIRST) : FIRST)
  const said = held !== null || value !== null
  const shown = part === 'wait' ? 0 : n
  const set = (to: number) => onSet(clamp(1, to, BOOKS))

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    grab.current = { y: e.clientY, n, moved: false }
  }
  const move = (e: PointerEvent) => {
    const g = grab.current
    if (!g) return
    const by = g.y - e.clientY
    if (!g.moved && Math.abs(by) < 5) return
    g.moved = true
    setHeld(clamp(1, Math.round(g.n + by / Math.max(STEP, HIGH * k)), BOOKS))
  }
  const up = (e: PointerEvent) => {
    const g = grab.current
    grab.current = null
    setHeld(null)
    if (!g) return
    if (g.moved) return set(held ?? g.n)
    // Only tapped. On the grip it is one book: one more before the start, one less after it. Beside it, the pile gets as high as the finger is.
    const at = box.current!.getBoundingClientRect().top - e.clientY
    const top = g.n * HIGH * k
    set(at > top - 10 && at < top + 34 ? g.n + (when === 'after' ? -1 : 1) : Math.ceil(at / (HIGH * k)))
  }
  const key = (e: KeyboardEvent) => {
    const to = { ArrowUp: n + 1, ArrowRight: n + 1, ArrowDown: n - 1, ArrowLeft: n - 1, PageUp: n + 3, PageDown: n - 3, Home: 1, End: BOOKS }[e.key]
    if (to === undefined) return
    e.preventDefault()
    set(to)
  }

  const words = when === 'after' ? (low ? ['And', 'now?'] : ['How\u00a0big', 'is\u00a0it', 'now?']) : low ? ['How', 'big?'] : ['How\u00a0big', 'does\u00a0it', 'look?']
  return (
    <div
      ref={box}
      className="books"
      data-when={when}
      data-part={part}
      data-fixed={stand.fixed || undefined}
      data-large={k > 1.1 || undefined}
      data-held={held !== null || undefined}
      style={{ '--k': k, '--n': n, '--over': `${Math.min(over, high - (low ? 2 : 3) * line)}px`, '--gap': `${Math.max(0, stand.x - stand.from)}px` } as CSSProperties}
    >
      <p className="books-words" aria-hidden="true">
        {said ? (
          <>
            <b className="fraunces">{n}</b> {when === 'after' ? 'now' : n === 1 ? 'book' : 'books'}
          </>
        ) : (
          words.join(' ')
        )}
      </p>
      <div className="books-pile" aria-hidden="true">
        <i className="books-shade" />
        <div className="books-lean">
          {PIECES.map(([kind, wide, high, x, turn, colour], i) => (
            <span key={i} className="book" style={{ left: x - wide / 2, bottom: i * HIGH, rotate: `${turn}deg`, '--i': i, '--fx': `${AWAY[i][0]}px`, '--fr': `${AWAY[i][1]}deg` } as CSSProperties} data-off={i >= shown || undefined} data-air={(when === 'after' && said && looked !== null && i >= shown && i < looked) || undefined}>
              <svg viewBox={`0 0 ${wide} ${high}`} width={wide} height={high}>
                <Drawn kind={kind} w={wide} h={high} colour={colour!} i={i} />
              </svg>
              <svg className="book-air" viewBox={`0 0 ${wide} ${high}`} width={wide} height={high}>
                <rect x="1.5" y="1.5" width={wide - 3} height={high - 3} rx="4" />
              </svg>
            </span>
          ))}
        </div>
      </div>
      <div
        className="books-hold"
        role="slider"
        tabIndex={here ? 0 : -1}
        aria-label={when === 'after' ? 'How big is it now?' : 'How big does it look?'}
        aria-orientation="vertical"
        aria-valuemin={1}
        aria-valuemax={BOOKS}
        aria-valuenow={n}
        aria-valuetext={said ? plural(n, 'book') : 'Not said yet'}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => {
          grab.current = null
          setHeld(null)
        }}
        onKeyDown={key}
      >
        <i className="books-grip">
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <path d="M7.5 9.6L12 5L16.5 9.6M7.5 14.4L12 19L16.5 14.4" />
          </svg>
        </i>
      </div>
    </div>
  )
}
