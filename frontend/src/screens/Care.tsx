import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { BREATHS, SMALL, beatAt, type BreathId } from '../app/breaths.ts'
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
type Open = { view: 'care' | 'breathe'; said: boolean; way: BreathId; meant?: () => void }
let open: Open | null = null
const listeners = new Set<() => void>()
const tell = () => listeners.forEach((f) => f())

/** `said`: heavy words were written just now. Else somebody only looks for someone to talk to. `way`: how to breathe. */
export function openCare(view: Open['view'] = 'care', meant?: () => void, said = meant !== undefined, way: BreathId = 'long') {
  open = { view, said, way, meant }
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

function Layer({ view: first, said, way, meant }: Open) {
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
        <Breathe way={way} onDone={() => (first === 'breathe' ? void leave() : setView('care'))} />
      )}
      <Edge at="top" colour="var(--top)" />
      <Edge at="bottom" colour="var(--ground)" />
    </dialog>
  )
}

/** The circle and Biscuit breathe, and somebody breathes with them. The seconds are there for whoever wants less movement. */
function Breathe({ way, onDone }: { way: BreathId; onDone: () => void }) {
  const b = BREATHS.find((x) => x.id === way) ?? BREATHS[0]
  const [t, setT] = useState(-1)
  useEffect(() => {
    const clock = setInterval(() => setT((x) => x + 1), 1000)
    return () => clearInterval(clock)
  }, [])
  const at = t < 0 ? null : beatAt(b, t)
  const of = 'of' in b ? b.of : 4
  const over = at !== null && at.round > of
  return (
    <div className="care-in breathe">
      <h1 id="care-title" aria-live="polite">
        {at?.beat.word ?? 'Get comfortable'}
      </h1>
      <p className="breathe-left fraunces" aria-hidden="true">
        {at?.left ?? ''}
      </p>
      <div className="lung" aria-hidden="true">
        <i style={{ transform: `scale(${at?.beat.size ?? SMALL})`, transitionDuration: `${(at?.beat.s ?? 1) * 1000}ms` }} />
        <Biscuit size={170} mood={at ? 'asleep' : 'calm'} />
      </div>
      <p>{over ? 'You can stop whenever you like.' : 'of' in b && at ? `Finger ${at.round} of ${b.of}` : b.note}</p>
      <Button look="paper" onClick={onDone}>
        That’s enough
      </Button>
    </div>
  )
}
