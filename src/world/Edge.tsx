import { useEffect, useState } from 'react'

/**
 * Safari on phones goes on with a page behind the clock and behind its own bar, in one plain colour:
 * that of a thing fixed to this edge of the window, or else that of the page. So these strips say
 * which colour it is. Nobody sees them (world.css), and a new colour needs a new strip, because
 * Safari only looks again when a fixed thing comes or goes. `late`: once the window it is in has
 * come to rest, in ms. `again`: a new strip whenever this changes.
 */
export function Edge({ at, colour, late = 0, again = '' }: { at: 'top' | 'bottom'; colour: string; late?: number; again?: string }) {
  const [here, setHere] = useState(late === 0)
  useEffect(() => {
    if (here) return
    const t = setTimeout(() => setHere(true), late)
    return () => clearTimeout(t)
  }, [here, late])
  return here ? <i key={colour + again} className={`edge edge-${at}`} style={{ backgroundColor: colour }} aria-hidden="true" /> : null
}

/** True as soon as the end of the page comes near. Before that, the page itself shows behind the bar. */
function useEnd() {
  const [end, setEnd] = useState(true)
  useEffect(() => {
    const look = () => setEnd(document.documentElement.scrollHeight - innerHeight - scrollY < 120)
    look()
    const watch = new ResizeObserver(look)
    watch.observe(document.body)
    addEventListener('scroll', look, { passive: true })
    addEventListener('resize', look)
    return () => {
      watch.disconnect()
      removeEventListener('scroll', look)
      removeEventListener('resize', look)
    }
  }, [])
  return end
}

/** The picture goes on. On phones the page itself has the colour of the sky, so there only the lower edge needs a strip. */
export function Edges({ top, bottom, wide }: { top: string; bottom: string; wide: boolean }) {
  const end = useEnd()
  return (
    <>
      {wide && <Edge at="top" colour={top} />}
      {(wide || end) && <Edge at="bottom" colour={bottom} />}
    </>
  )
}
