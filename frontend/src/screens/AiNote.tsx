import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { still } from '../ui/motion.ts'
import { biscuit } from '../world/stage.ts'
import { helper } from './Ai.tsx'

/** So long somebody has been looking for a step that is small enough when a note offers the AI. */
const LONG = 4.5 * 60_000

/** One such search. A look at "I'm stuck" or at another task in between still belongs to it. */
let search: { from: number; left: number; answered: boolean } | null = null
/** Somebody has started. The next search is a new one. */
export const endSearch = () => void (search = null)

/** Whether it is time for the note, and what to call once it is answered. One search brings one note. */
export function useLong(looking: boolean): [long: boolean, answered: () => void] {
  const [long, setLong] = useState(false)
  useEffect(() => {
    if (!looking) return
    const here = Date.now()
    if (search && here - search.left < LONG) search.from += here - search.left
    else search = { from: here, left: here, answered: false }
    // It looks at the clock again and again, because a phone in a pocket keeps no alarms. The first
    // look is when the page has come to rest.
    const tick = setInterval(() => {
      if (search && !search.answered && Date.now() - search.from >= LONG) setLong(true)
    }, 1000)
    return () => {
      clearInterval(tick)
      setLong(false)
      if (search) search.left = Date.now()
    }
  }, [looking])
  const answered = () => {
    if (search) search.answered = true
    setLong(false)
  }
  return [long, answered]
}

/** It comes from above, like a note of the phone, and stays until somebody answers it. */
export function AiNote({ onYes, onLater }: { onYes: () => void; onLater: () => void }) {
  const going = useRef(false)
  useEffect(() => void biscuit('hop'), [])
  const then = (next: () => void) => async (e: MouseEvent<HTMLElement>) => {
    if (going.current) return
    going.current = true
    const note = e.currentTarget.closest('.ai-note')
    if (!still()) await note?.animate({ opacity: 0, transform: 'translateY(-20px) scale(.97)' }, { duration: 140, easing: 'cubic-bezier(.3, .2, .6, 1)', fill: 'forwards' }).finished.catch(() => {})
    next()
  }
  return (
    <div className="ai-note">
      <img src="/icon-192.png" alt="" width="44" height="44" />
      <p>
        <b>A tricky one?</b> {helper().name} can find a tiny step for exactly this task.
      </p>
      <div className="ai-note-go">
        <button type="button" onClick={then(onLater)}>
          Later
        </button>
        <button type="button" onClick={then(onYes)}>
          Turn it on
        </button>
      </div>
    </div>
  )
}
