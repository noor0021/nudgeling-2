import { useEffect, useRef, useState } from 'react'
import { get, set } from '../app/store.ts'
import * as r from '../app/rules.ts'
import { heavy } from '../app/care.ts'
import { askSort, type Sorted } from '../app/ask.ts'
import { sortHere } from '../app/sort.ts'
import { suggest } from '../app/steps.ts'
import { dayOf, now } from '../app/time.ts'
import { Button, Page, Stage } from '../ui/kit.tsx'
import { go } from '../ui/route.ts'
import { say } from '../ui/toast.ts'
import { shrink } from '../ui/photo.ts'
import { allowed, useAi } from './Ai.tsx'
import { careFirst, openCare } from './Care.tsx'
import { forWhen } from './Today.tsx'
import { biscuit } from '../world/stage.ts'

type Found = Sorted & { by: 'claude' | 'phone' }
type Photo = { type: string; data: string; url: string }

/** What was typed survives a look at another screen, but never a closed tab. */
let kept = ''

/** Everything out of the head at once. Biscuit (or Claude, if allowed) makes a short list of it. */
export function Empty() {
  const [text, setText] = useState(kept)
  const [photo, setPhoto] = useState<Photo | null>(null)
  const [busy, setBusy] = useState(false)
  const [found, setFound] = useState<Found | null>(null)
  const [left, setLeft] = useState<Set<number>>(new Set())
  const field = useRef<HTMLTextAreaElement>(null)
  const alive = useRef(true)
  /** ends the wait for Claude, when it takes long */
  const enough = useRef<() => void>(() => {})
  const [slow, setSlow] = useState(false)
  const ai = useAi()
  const today = dayOf(now())
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  useEffect(() => {
    if (!busy) return setSlow(false)
    const t = setTimeout(() => setSlow(true), 5000)
    return () => clearTimeout(t)
  }, [busy])
  const write = (v: string) => {
    kept = v
    setText(v)
  }

  const sort = async (meant: boolean) => {
    const withClaude = !meant && (await allowed())
    if (!alive.current) return
    setBusy(true)
    let answer: Found | null = null
    if (withClaude) {
      const waited = new Promise<{ ok: false; why: 'away' }>((done) => (enough.current = () => done({ ok: false, why: 'away' })))
      const a = await Promise.race([askSort(text, photo ? { type: photo.type, data: photo.data } : undefined), waited])
      if (!alive.current) return
      if (a.ok) answer = { ...a.value, by: 'claude' }
      else if (a.why === 'care') {
        setBusy(false)
        return openCare('care', () => void sort(true))
      } else if (photo && !text.trim()) {
        setBusy(false)
        return say('The photo didn’t get through. Try again, or type a few words.')
      }
    } else if (photo && !text.trim()) {
      setBusy(false)
      return say('A photo needs Claude’s help. You can also type a few words.')
    }
    if (!answer) {
      // Biscuit has a good sniff at it. Long enough to see, short enough not to wait.
      await new Promise((done) => setTimeout(done, 700))
      answer = { ...sortHere(text, today), by: 'phone' }
    }
    if (!alive.current) return
    setBusy(false)
    setLeft(new Set())
    setFound(answer)
    window.scrollTo({ top: 0 })
    void biscuit('hop')
  }
  const go1 = () => {
    if (!text.trim() && !photo) return field.current?.focus()
    careFirst(text, () => void sort(heavy(text)))
  }

  const keep = () => {
    if (!found) return
    const chosen = found.tasks.filter((_, i) => !left.has(i))
    const made = r.addTasks(
      get(),
      chosen.map((x) => ({ title: x.title, note: x.note, by: x.due, steps: [x.step, ...suggest(x.title).filter((y) => y !== x.step).slice(1)], fine: heavy(x.title) })),
    )
    set(() => r.park(made.state, found.thoughts))
    kept = ''
    say(chosen.length ? `${r.plural(chosen.length, 'small thing')} in your day` : 'Parked. Your head is a little lighter.')
    go(chosen.length ? 'today' : 'dump', null, { replace: true, way: 1 })
  }

  if (found)
    return (
      <Page scene="empty" cards title="Look, it’s smaller now" name="Your head, sorted" sub={found.say} biscuit={{ mood: 'happy' }}>
        {found.tasks.length > 0 && (
          <ul className="found">
            {found.tasks.map((x, i) => {
              const on = !left.has(i)
              const when = forWhen(x.due, today)
              return (
                <li key={i} style={{ '--i': i } as React.CSSProperties}>
                  <button
                    type="button"
                    className="found-one card pressable"
                    aria-pressed={on}
                    onClick={() =>
                      setLeft((was) => {
                        const next = new Set(was)
                        if (!next.delete(i)) next.add(i)
                        return next
                      })
                    }
                  >
                    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
                      <circle cx="12" cy="12" r="11" />
                      <path d="M7 12.6L10.4 16L17 8.8" />
                    </svg>
                    <span>
                      <b>{x.title}</b>
                      <span className="note">{x.step}</span>
                      {(x.note || when) && <span className="note found-more">{[x.note, when].filter(Boolean).join(', ')}</span>}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        {found.thoughts.length > 0 && (
          <section className="parked">
            <h2 className="label">Just thoughts, parked for you</h2>
            <ul>
              {found.thoughts.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </section>
        )}
        <Button className="gap-m" onClick={keep}>
          {found.tasks.length > left.size ? 'Put these in my day' : 'Keep the thoughts'}
        </Button>
        <Button look="text" onClick={() => setFound(null)}>
          Back to my words
        </Button>
        <p className="note center">{found.by === 'claude' ? 'Sorted by Claude, an AI. It can be wrong: tap away what doesn’t fit.' : 'Sorted on your phone. Tap away what doesn’t fit.'}</p>
        <Stage />
      </Page>
    )

  return (
    <Page scene="empty" cards title="Empty your head" sub="All of it, in any order. Messy is fine." biscuit={busy ? { pose: 'sniff', mood: 'think' } : { mood: text ? 'listen' : 'happy' }}>
      <section className="diary card" aria-busy={busy}>
        <label htmlFor="head" className="label">
          What’s in there?
        </label>
        <textarea id="head" ref={field} className="head-dump" value={text} maxLength={2000} disabled={busy} placeholder="History essay for Friday, call mum, the room is a mess, I never answered Sam…" onChange={(e) => write(e.target.value)} autoComplete="off" />
        {photo && (
          <p className="photo">
            <img src={photo.url} alt="Your photo" />
            <Button look="chip" onClick={() => setPhoto(null)}>
              Remove photo
            </Button>
          </p>
        )}
      </section>
      <Button className="gap-12" onClick={go1} disabled={busy}>
        {busy ? 'Biscuit is sniffing through it…' : 'Sort it for me'}
      </Button>
      {slow && text.trim() && (
        <Button look="text" onClick={() => enough.current()}>
          Don’t wait, sort it here
        </Button>
      )}
      <p className="note center gap-s" role="status">
        {ai === 'on' ? 'Claude helps with this. You choose what stays.' : ai === 'new' ? 'Nothing is sent before you say so.' : 'This happens on your phone.'}
      </p>
      <Stage>
        {(ai === 'on' || ai === 'new') && !photo && !busy && (
          <div className="chips chips-top">
            <label className="btn btn-chip">
              Photo of a worksheet
              <input
                type="file"
                accept="image/*"
                className="sr"
                onChange={async (e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ''
                  if (!file) return
                  const small = await shrink(file)
                  if (small) setPhoto(small)
                  else say('That picture couldn’t be opened. Try another one.')
                }}
              />
            </label>
          </div>
        )}
      </Stage>
    </Page>
  )
}
