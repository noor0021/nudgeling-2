/** How long the second half of a double tap takes at most, and how far a finger slips in between. */
export const MOMENT = 450
const NEAR = 30

/** What a tap is for. A label stands for its field. */
function meant(target: EventTarget | null) {
  const el = target instanceof Element ? target.closest<HTMLElement>('button, a, label, input, textarea, select') : null
  return el instanceof HTMLLabelElement ? (el.control ?? el) : el
}
const nameOf = (el: HTMLElement | null) => el?.getAttribute('aria-label') ?? el?.textContent

/**
 * A double tap is still one tap. Screens follow each other quickly here, so its second half would
 * land on whatever has just come up under the finger: a habit is ticked, a task starts, a scene of
 * the introduction is over before it began. Whoever taps the same button again is always heard.
 */
export function oneTap() {
  let last: { on: HTMLElement; name?: string | null; at: number; x: number; y: number } | null = null
  addEventListener(
    'click',
    (e) => {
      const on = meant(e.target)
      if (last && e.timeStamp - last.at < MOMENT) {
        // A key has no place on the screen. It stays with its button.
        const here = e.detail > 0 ? Math.hypot(e.clientX - last.x, e.clientY - last.y) < NEAR : on === last.on
        if (here && (on !== last.on || nameOf(on) !== last.name)) {
          e.preventDefault()
          e.stopImmediatePropagation()
          return
        }
      }
      // A tap beside a button is no tap: the next one may follow at once.
      last = on && { on, name: nameOf(on), at: e.timeStamp, x: e.clientX, y: e.clientY }
    },
    true,
  )
}
