import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { HELPLINE, heavy } from '../app/care.ts'
import { Button } from '../ui/kit.tsx'
import { go } from '../ui/route.ts'
import { still, wait } from '../ui/motion.ts'
import { Biscuit } from '../world/Biscuit.tsx'
import { Edge } from '../world/Edge.tsx'
import { helpNear } from '../app/helplines.ts'

/**
 * When words sound heavy, people come before tasks. Nothing is sorted, shortened or sent. Biscuit
 * stays, and says who can listen right now.
 */
type Open = { view: 'care' | 'breathe'; said: boolean; meant?: () => void }
let open: Open | null = null
const listeners = new Set<() => void>()
const tell = () => listeners.forEach((f) => f())

/** `said`: heavy words were written just now. Else somebody only looks for someone to talk to. */
export function openCare(view: Open['view'] = 'care', meant?: () => void, said = meant !== undefined) {
  open = { view, said, meant }
  tell()
}
const close = () => {
  open = null
  tell()
}

/** Looks at words before anything else happens with them. `fine` carries on when they were ordinary. */
export function careFirst(text: string, fine: () => void) {
  if (heavy(text)) openCare('care', fine)
  else fine()
}

export function Care() {
  const now = useSyncExternalStore((f) => (listeners.add(f), () => void listeners.delete(f)), () => open)
  return now ? <Layer key="care" {...now} /> : null
}

function Layer({ view: first, said, meant }: Open) {
  const el = useRef<HTMLDialogElement>(null)
  const [view, setView] = useState(first)
  useEffect(() => {
    el.current?.showModal()
  }, [])
  const leave = async (then?: () => void) => {
    el.current?.close()
    await wait(still() ? 0 : 200)
    close()
    then?.()
  }
  const help = helpNear()
  return (
    <dialog
      ref={el}
      className="care"
      aria-labelledby="care-title"
      onCancel={(e) => {
        e.preventDefault()
        void leave()
      }}
    >
      {view === 'care' ? (
        <div className="care-in">
          <Biscuit size={150} mood="calm" />
          <h1 id="care-title">{said ? 'That sounds really heavy' : 'You don’t have to carry it alone'}</h1>
          <p>
            {said
              ? 'I’m glad you wrote it down. Biscuit is staying right here. You don’t have to do anything else today, and you don’t have to carry this alone.'
              : 'Telling one person can make it lighter: a friend, someone in your family, a teacher. Or the people below, who are there to listen. Biscuit stays with you.'}
          </p>
          <div className="care-help">
            {help.lines.map((h) => (
              <a key={h.href} className="btn btn-main" href={h.href}>
                {h.label}
              </a>
            ))}
            {help.note && <p className="note">{help.note}</p>}
            <a className="btn btn-paper" href={HELPLINE} target="_blank" rel="noreferrer">
              Find someone to talk to near you
            </a>
            <p className="note">{help.urgent}</p>
          </div>
          <div className="care-more">
            <Button look="chip" onClick={() => setView('breathe')}>
              Breathe with Biscuit
            </Button>
            <Button look="chip" onClick={() => void leave(() => go('safe'))}>
              Safe Corner
            </Button>
          </div>
          <Button look="text" onClick={() => void leave(meant)}>
            {meant ? 'I meant something else' : 'Close'}
          </Button>
        </div>
      ) : (
        <Breathe onDone={() => (first === 'breathe' ? void leave() : setView('care'))} />
      )}
      <Edge at="top" colour="var(--top)" />
      <Edge at="bottom" colour="var(--ground)" />
    </dialog>
  )
}

const PARTS = [
  { word: 'Breathe in', ms: 4000, size: 1 },
  { word: 'Hold it softly', ms: 2000, size: 1 },
  { word: 'And let it out', ms: 6000, size: 0.62 },
]

/** In for four, out for six: the longer breath out is what calms. */
function Breathe({ onDone }: { onDone: () => void }) {
  const [n, setN] = useState(-1)
  useEffect(() => {
    const t = setTimeout(() => setN((x) => x + 1), n < 0 ? 900 : PARTS[n % 3].ms)
    return () => clearTimeout(t)
  }, [n])
  const part = n < 0 ? null : PARTS[n % 3]
  const round = Math.floor(Math.max(0, n) / 3) + 1
  return (
    <div className="care-in breathe">
      <h1 id="care-title" aria-live="polite">
        {part?.word ?? 'Get comfortable'}
      </h1>
      <div className="lung" aria-hidden="true">
        <i style={{ transform: `scale(${part?.size ?? 0.62})`, transitionDuration: `${part && part.size !== 1 ? 6000 : part?.word === 'Breathe in' ? 4000 : 600}ms` }} />
        <Biscuit size={170} mood={n < 0 ? 'calm' : 'asleep'} />
      </div>
      <p>{round > 4 ? 'You can stop whenever you like.' : 'Follow the circle. There is no wrong way.'}</p>
      <Button look="paper" onClick={onDone}>
        That’s enough
      </Button>
    </div>
  )
}
