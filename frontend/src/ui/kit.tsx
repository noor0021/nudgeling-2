import { useEffect, useId, useLayoutEffect, useRef, type ButtonHTMLAttributes, type KeyboardEvent, type ReactNode, type RefObject } from 'react'
import { back, go, href, type Address, type Route } from './route.ts'
import { leaveFrom } from './motion.ts'
import { useWorld, type Look } from '../world/stage.ts'
import { Edge } from '../world/Edge.tsx'
import type { SceneId } from '../world/scenes.ts'

/* The parts every screen is made of. */

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { look?: 'main' | 'paper' | 'line' | 'text' | 'chip' }
export const Button = ({ look = 'main', className = '', ...rest }: ButtonProps) => <button type="button" className={`btn btn-${look} ${className}`} {...rest} />

/** The way back. */
export const Arrow = () => (
  <svg className="arrow-to" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
    <path d="M19.5 12H4.5M11 5.5L4.5 12L11 18.5" />
  </svg>
)

/** A link to another screen that looks like whatever it wraps. */
export function To({ name, arg = null, className, children, label, mark }: { name: Address; arg?: string | null; className?: string; children: ReactNode; label?: string; mark?: string }) {
  return (
    <a
      className={className}
      href={href(name, arg)}
      aria-label={label}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return
        e.preventDefault()
        if (mark) leaveFrom(mark, e.currentTarget)
        go(name, arg)
      }}
    >
      {children}
    </a>
  )
}

type PageProps = HeaderProps & {
  scene: SceneId
  /** how Biscuit is on this screen */
  biscuit?: Partial<Omit<Look, 'scene'>>
  /** title of the window, when it differs from the title on the page */
  name?: string
  /** cards reach a little further than the text, as in the design */
  cards?: boolean
  nav?: boolean
  className?: string
  children: ReactNode
}

/** When the button that somebody pressed is gone, the keyboard goes on from the title, as on a new screen. */
function useKeptFocus(page: RefObject<HTMLElement | null>) {
  const at = useRef<Element | null>(null)
  useEffect(() => {
    const el = page.current
    const into = (e: FocusEvent) => (at.current = e.target as Element)
    el?.addEventListener('focusin', into)
    return () => el?.removeEventListener('focusin', into)
  }, [page])
  useEffect(() => {
    if (at.current?.isConnected !== false || document.activeElement !== document.body) return
    page.current?.querySelector('h1')?.focus({ preventScroll: true })
  })
}

/** One screen: its header, its content, and the scene behind it. */
export function Page({ scene, biscuit = {}, name, cards = false, nav = true, className = '', children, ...head }: PageProps) {
  useWorld(scene, biscuit)
  useTitle(name ?? (typeof head.title === 'string' ? head.title : 'Nudgeling'))
  const page = useRef<HTMLElement>(null)
  useKeptFocus(page)
  return (
    <main ref={page} className={`screen s-${scene} ${cards ? 'wide-side' : ''} ${nav ? '' : 'no-nav'} ${className}`}>
      <Header {...head} />
      {children}
    </main>
  )
}

type HeaderProps = {
  title: ReactNode
  sub?: ReactNode
  /** the word "Back", for screens without the navigation, and where it leads when nothing is behind us. All others have the arrow (App.tsx). */
  home?: Route
  /** a quiet text button across from the title */
  action?: ReactNode
}

function Header({ title, sub, home, action }: HeaderProps) {
  return (
    <header className="head">
      {home && (
        <button type="button" className="back" onClick={() => back(home)}>
          <Arrow />
          Back
        </button>
      )}
      <div className="head-row">
        <h1 key={typeof title === 'string' ? title : undefined} tabIndex={-1}>
          {title}
        </h1>
        {action}
      </div>
      {sub && <p className="sub">{sub}</p>}
    </header>
  )
}

/**
 * The free space of a screen. Biscuit gets the empty room in it, which the picture behind the page
 * measures. Small extra choices go over it, under it, or beside him, never on top of him.
 */
export const Stage = ({ children, at = 'over' }: { children?: ReactNode; at?: 'over' | 'under' | 'beside' }) => (
  <div className="stage" data-at={children ? at : undefined}>
    {at === 'over' && children}
    <div className="room" data-stage />
    {at !== 'over' && children}
  </div>
)

/** A text field that grows with its words. */
export function Grow({ value, onText, onEnter, label, hideLabel, max, field, ...rest }: {
  value: string
  onText: (v: string) => void
  onEnter?: () => void
  label: string
  hideLabel?: boolean
  max: number
  placeholder?: string
  field?: RefObject<HTMLTextAreaElement | null>
  enterKeyHint?: 'done' | 'enter' | 'go' | 'next'
  rows?: number
  autoFocus?: boolean
}) {
  const id = useId()
  const own = useRef<HTMLTextAreaElement>(null)
  const el = field ?? own
  useLayoutEffect(() => {
    const t = el.current
    if (!t) return
    t.style.height = 'auto'
    t.style.height = `${t.scrollHeight + t.offsetHeight - t.clientHeight}px`
  }, [value, el])
  return (
    <div className="field">
      <label htmlFor={id} className={hideLabel ? 'sr' : 'label'}>
        {label}
      </label>
      <textarea
        id={id}
        ref={el}
        rows={rest.rows ?? 1}
        value={value}
        maxLength={max}
        placeholder={rest.placeholder}
        enterKeyHint={rest.enterKeyHint}
        autoComplete="off"
        onChange={(e) => onText(onEnter ? e.target.value.replace(/\n/g, ' ') : e.target.value)}
        onKeyDown={(e) => {
          if (onEnter && e.key === 'Enter' && !e.nativeEvent.isComposing) {
            e.preventDefault()
            onEnter()
          }
        }}
      />
    </div>
  )
}

/** A row of chips of which one is chosen. Arrow keys move along it, as in any group of choices. */
export function Choices<T extends string | number | null>({ label, options, value, onPick, className = '' }: { label: string; options: { name: string; value: T }[]; value: T; onPick: (v: T) => void; className?: string }) {
  // It may be none of them, when somebody has a number of their own.
  const at = options.findIndex((o) => o.value === value)
  return (
    <div className={`chips ${className}`} role="radiogroup" aria-label={label}>
      {options.map((o, i) => (
        <Button key={o.name} look="chip" role="radio" aria-checked={i === at} tabIndex={i === Math.max(0, at) ? 0 : -1} onClick={() => onPick(o.value)} onKeyDown={(e) => arrows(e, i, options.length, (n) => onPick(options[n].value))}>
          {o.name}
        </Button>
      ))}
    </div>
  )
}

export function arrows(e: KeyboardEvent<HTMLElement>, i: number, count: number, pick: (n: number) => void) {
  const step = ['ArrowDown', 'ArrowRight'].includes(e.key) ? 1 : ['ArrowUp', 'ArrowLeft'].includes(e.key) ? -1 : 0
  if (!step) return
  e.preventDefault()
  const n = (i + step + count) % count
  pick(n)
  ;(e.currentTarget.parentElement?.children[n] as HTMLElement | undefined)?.focus()
}

/** On or off, in a line that says what it does. */
export function Switch({ on, off, label, hint, onChange }: { on: boolean; off?: boolean; label: string; hint: string; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-disabled={off || undefined} className="setting" onClick={() => !off && onChange(!on)}>
      <span>
        <b>{label}</b>
        <span className="note">{hint}</span>
      </span>
      <i className="switch" aria-hidden="true" />
    </button>
  )
}

/** Sets the title of the window. */
export function useTitle(title: string) {
  useEffect(() => {
    document.title = title === 'Nudgeling' ? title : `${title} · Nudgeling`
  }, [title])
}

/** A window over the page: from below on phones, in the middle elsewhere. Escape and a tap outside close it. */
export function Sheet({ title, onClose, children, className = '' }: { title: string; onClose: () => void; children: ReactNode; className?: string }) {
  const el = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const d = el.current
    if (d && !d.open) d.showModal()
  }, [])
  const close = () => {
    const d = el.current
    if (!d || d.dataset.closing) return
    d.dataset.closing = '1'
    d.close()
    setTimeout(onClose, 180)
  }
  return (
    <dialog
      ref={el}
      className={`sheet ${className}`}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => e.target === el.current && close()}
    >
      <div className="sheet-in">
        <div className="sheet-head">
          <h2 id={id}>{title}</h2>
          <button type="button" className="head-action" onClick={close}>
            Close
          </button>
        </div>
        {children}
      </div>
      <Edge at="top" colour="color-mix(in srgb, #3d405b 34%, var(--around))" late={300} />
      <Edge at="bottom" colour="var(--paper)" late={430} />
    </dialog>
  )
}
