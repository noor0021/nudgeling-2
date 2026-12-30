import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { LONGEST, SHORTEST } from '../app/state.ts'
import { lessTime, moreTime, plural } from '../app/rules.ts'

/**
 * Somebody's own number of minutes: a little less, a little more, or typed. `children` is what
 * stands between the two buttons, with a `Typed` in it. `off`: the clock runs, so it is only shown.
 */
export function Minutes({ value, onPick, off = false, className = '', children }: { value: number; onPick: (n: number) => void; off?: boolean; className?: string; children: ReactNode }) {
  const [said, setSaid] = useState('')
  const step = (to: number) => {
    if (to === value) return
    onPick(to)
    setSaid(plural(to, 'minute'))
  }
  const nudge = (to: number, name: string, d: string) => (
    <button type="button" className="nudge" aria-label={name} aria-disabled={to === value || undefined} onClick={() => step(to)}>
      <svg viewBox="0 0 18 18" aria-hidden="true">
        <path d={d} />
      </svg>
    </button>
  )
  return (
    <div className={`minutes ${className}`} data-off={off || undefined}>
      {nudge(lessTime(value), 'Less time', 'M3 9H15')}
      {children}
      {nudge(moreTime(value), 'More time', 'M3 9H15M9 3V15')}
      <span className="sr" role="status">
        {said}
      </span>
    </div>
  )
}

/** The number itself. A tap on it, and it can be typed. Every number counts at once, so "Start" is always right. `face`: how it is written there, for whoever hears it or says it. */
export function Typed({ value, face, onPick, onTyping, children }: { value: number; face: string; onPick: (n: number) => void; onTyping?: (on: boolean) => void; children: ReactNode }) {
  const [words, setWords] = useState<string | null>(null)
  const field = useRef<HTMLInputElement>(null)
  const shown = useRef<HTMLButtonElement>(null)
  const before = useRef(value)
  const typing = words !== null

  const was = useRef(false)
  /** Enter and Escape keep the keyboard at this place. A tap somewhere else goes there. */
  const stay = useRef(false)
  useLayoutEffect(() => {
    if (was.current === typing) return
    was.current = typing
    onTyping?.(typing)
    if (typing) field.current?.select()
    else if (stay.current) shown.current?.focus({ preventScroll: true })
    stay.current = false
  }, [typing, onTyping])

  if (!typing)
    return (
      <button
        ref={shown}
        type="button"
        className="typed"
        aria-label={`${face}, type another number`}
        onClick={() => {
          before.current = value
          setWords(String(value))
        }}
      >
        {children}
      </button>
    )
  return (
    <input
      ref={field}
      className="typed"
      aria-label={`Minutes, from ${SHORTEST} to ${LONGEST}`}
      inputMode="numeric"
      enterKeyHint="done"
      autoComplete="off"
      maxLength={3}
      autoFocus
      value={words}
      onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, '')
        const n = Math.min(LONGEST, Number(digits))
        setWords(digits && String(n))
        if (n >= SHORTEST) onPick(n)
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' && e.key !== 'Escape') return
        // Escape would close the window this is in as well.
        e.preventDefault()
        e.stopPropagation()
        if (e.key === 'Escape') onPick(before.current)
        stay.current = true
        setWords(null)
      }}
      onBlur={() => setWords(null)}
    />
  )
}
