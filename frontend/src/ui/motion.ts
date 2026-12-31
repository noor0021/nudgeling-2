import { useSyncExternalStore } from 'react'
import { isWinter } from '../app/state.ts'
import { get, onChange } from '../app/store.ts'

/** Shared rules for everything that moves. */

const quiet = matchMedia('(prefers-reduced-motion: reduce)')
/** True when the person asked for less motion: on their device, or in the settings. */
export const still = () => quiet.matches || !get().moves

const listen = (f: () => void) => {
  const off = onChange(f)
  quiet.addEventListener('change', f)
  return () => {
    off()
    quiet.removeEventListener('change', f)
  }
}
export const useStill = () => useSyncExternalStore(listen, still)
/** Only what the device says. Then the settings of the app cannot change it. */
export const useQuiet = () => useSyncExternalStore(listen, () => quiet.matches)

/** What someone chose for the whole page, where the styles can see it. */
export function dress() {
  const put = () => {
    document.documentElement.toggleAttribute('data-still', still())
    document.documentElement.toggleAttribute('data-large', get().large)
    document.documentElement.toggleAttribute('data-winter', isWinter(get()))
  }
  put()
  listen(put)
}

/* ---------- another world, or another sky ---------- */

/** What grows and falls into the picture when it is new. In a new world it is there already. */
const ARRIVES = ['w-tree-in', 'w-snow-in', 'w-appear']
/** On an iPhone it changes at once, without the fading: nobody could try that there yet. */
const iphone = CSS.supports('-webkit-touch-callout', 'none')
let fading: Promise<unknown> = Promise.resolve()
/** Done when only one picture is left. */
export const onePicture = () => fading

/**
 * The world changes as a whole: the old picture fades, and the new one under it is complete from its
 * first moment. Without this one half of the things was there at once and the other half still on its
 * way: firs on a green meadow, light words on a light sky.
 */
export function newPicture(change: () => void) {
  const root = document.documentElement
  let done = false
  const now = async () => {
    if (done) return
    done = true
    root.toggleAttribute('data-cut', true)
    try {
      change()
      // React has drawn it after this.
      await null
      for (const a of document.getAnimations()) if (ARRIVES.includes((a as CSSAnimation).animationName)) a.finish()
      void root.offsetWidth
    } finally {
      root.toggleAttribute('data-cut', false)
    }
  }
  if (still() || iphone || document.hidden || !document.startViewTransition) return void now()
  // A browser that is too busy to take a picture does not keep anybody waiting.
  setTimeout(now, 300)
  const both = document.startViewTransition(now)
  both.ready.catch(() => {})
  // The browser lets nobody tap through the old picture. So a tap ends it, and counts for what is under it.
  const tap = (e: MouseEvent) => {
    if (e.target !== root) return
    both.skipTransition()
    const { clientX, clientY, detail } = e
    const under = document.elementFromPoint(clientX, clientY)
    if (e.type !== 'click' || !under || under === root) return
    e.stopImmediatePropagation()
    under.closest<HTMLElement>('button, a, input, textarea, select')?.focus({ preventScroll: true })
    under.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, clientX, clientY, detail }))
  }
  addEventListener('pointerdown', tap, true)
  addEventListener('click', tap, true)
  fading = both.finished
    .catch(() => {})
    // The second half of a tap that ended it is still to come.
    .then(() => {
      setTimeout(() => {
        removeEventListener('pointerdown', tap, true)
        removeEventListener('click', tap, true)
      }, 700)
    })
}

export const EASE = {
  /** things that arrive */
  out: 'cubic-bezier(.22, 1, .36, 1)',
  /** things that travel */
  travel: 'cubic-bezier(.45, .05, .25, 1)',
  spring: 'linear(0, .029, .103, .204, .317, .433, .545, .647, .736, .813, .876, .927, .965, .994, 1.014, 1.027, 1.035, 1.038, 1.038, 1.036, 1.033, 1.029, 1.024, 1.02, 1.016, 1.012, 1.009, 1.006, 1)',
  bouncy: 'linear(0, .05, .173, .336, .511, .677, .823, .94, 1.026, 1.083, 1.115, 1.126, 1.122, 1.108, 1.088, 1.066, 1.044, 1.025, 1.01, .998, .991, .986, .984, .984, .986, .988, .991, .994, 1)',
}

export const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms))
export const clamp = (low: number, v: number, high: number) => Math.min(high, Math.max(low, v))

/** Where something belongs on the page, also while its screen is still sliding in. */
export function onPage(el: HTMLElement) {
  let x = 0
  let y = 0
  for (let e: HTMLElement | null = el; e; e = e.offsetParent as HTMLElement | null) {
    x += e.offsetLeft
    y += e.offsetTop
  }
  return new DOMRect(x, y, el.offsetWidth, el.offsetHeight)
}

/* ---------- one thing growing into another ---------- */

const marks = new Map<string, { box: DOMRect; at: number }>()

/** Remembers where something is, just before the screen changes. */
export const leaveFrom = (key: string, el: Element | null) => {
  if (el) marks.set(key, { box: el.getBoundingClientRect(), at: performance.now() })
}

/** Lets the new thing grow out of the place of the old one. */
export function growFrom(key: string, el: HTMLElement | null, radius = 0) {
  const mark = marks.get(key)
  marks.delete(key)
  if (!el || !mark || still() || performance.now() - mark.at > 600) return
  const a = mark.box
  const b = el.getBoundingClientRect()
  if (!b.width || !b.height) return
  el.animate(
    [
      { transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}, ${a.height / b.height})`, borderRadius: `${radius}px` },
      { transform: 'none' },
    ],
    { duration: 460, easing: EASE.spring },
  )
}

/** The old screen stays for a moment as a picture, fading, while the new one is already in use. */
export function leaveGhost(el: HTMLElement | null, way = 0) {
  if (!el || still()) return
  document.querySelectorAll('.ghost').forEach((g) => g.remove())
  const box = el.getBoundingClientRect()
  const ghost = el.cloneNode(true) as HTMLElement
  ghost.classList.add('ghost')
  ghost.inert = true
  ghost.setAttribute('aria-hidden', 'true')
  ghost.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'))
  ghost.querySelectorAll('iframe, audio').forEach((n) => n.remove())
  Object.assign(ghost.style, { top: `${box.top}px`, left: `${box.left}px`, width: `${box.width}px`, height: `${box.height}px` })
  document.body.append(ghost)
  const gone = ghost.animate(
    [
      { opacity: 1, transform: 'none' },
      { opacity: 0, transform: `translateX(${way * -14}px)` },
    ],
    { duration: 130, easing: 'cubic-bezier(.3, .2, .6, 1)', fill: 'forwards' },
  )
  gone.finished.finally(() => ghost.remove()).catch(() => {})
}
