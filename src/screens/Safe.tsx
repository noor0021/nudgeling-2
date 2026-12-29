import { useEffect, useRef, useState } from 'react'
import { get, isSaving, set, useApp } from '../app/store.ts'
import { heavy } from '../app/care.ts'
import { LIMITS } from '../app/state.ts'
import { Button, Page, Stage } from '../ui/kit.tsx'
import { offerUndo } from '../ui/toast.ts'
import { openCare } from './Care.tsx'

/** A place to write that nobody reads. It is kept on this device and never sent anywhere. */
export function Safe() {
  const note = useApp((s) => s.note)
  const [listening, setListening] = useState(false)
  const rest = useRef(0)
  const offered = useRef(false)

  const write = (text: string) => {
    set((s) => ({ ...s, note: text }))
    setListening(true)
    clearTimeout(rest.current)
    rest.current = window.setTimeout(() => setListening(false), 2200)
  }

  // Once someone pauses, and only once: a hand held out, never in the middle of a word.
  useEffect(() => {
    if (offered.current || listening || !note || !heavy(note)) return
    const t = setTimeout(() => {
      offered.current = true
      openCare('care', undefined, true)
    }, 900)
    return () => clearTimeout(t)
  }, [note, listening])
  useEffect(() => () => clearTimeout(rest.current), [])

  const letGo = () => {
    const old = get().note
    set((s) => ({ ...s, note: '' }))
    offerUndo('Let go. It’s gone.', (s) => ({ ...s, note: s.note ? `${old}\n${s.note}` : old }))
  }

  return (
    <Page scene="safe" cards root title="Safe Corner" sub="Biscuit just listens. It stays on your phone." biscuit={{ mood: listening ? 'listen' : 'happy' }}>
      <section className="diary card">
        <label htmlFor="diary" className="label">
          What’s on your mind?
        </label>
        <textarea id="diary" value={note} maxLength={LIMITS.safe} placeholder="Write as little as you like" onChange={(e) => write(e.target.value)} autoComplete="off" />
      </section>
      {!isSaving() && <p className="note center gap-s">This browser doesn’t keep anything, so your words are gone when you close it.</p>}
      <Stage>
        <div className="chips chips-top">
          <Button look="chip" onClick={() => openCare('breathe')}>
            Breathe with Biscuit
          </Button>
          {note && (
            <Button look="chip" onClick={letGo}>
              Let it go
            </Button>
          )}
        </div>
      </Stage>
    </Page>
  )
}
