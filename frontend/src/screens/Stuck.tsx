import { useEffect, useRef, useState } from 'react'
import { get, set, useApp } from '../app/store.ts'
import * as r from '../app/rules.ts'
import { heavy } from '../app/care.ts'
import { askStuck, type WayIn } from '../app/ask.ts'
import { MOMENTS, WHYS, reason, wayIn, type Why } from '../app/stuck.ts'
import { dayOf, now, plusDays } from '../app/time.ts'
import { Button, Grow, Page, Stage } from '../ui/kit.tsx'
import { go } from '../ui/route.ts'
import { EASE, still } from '../ui/motion.ts'
import { play } from '../ui/music.ts'
import { unlock } from '../ui/sounds.ts'
import { say } from '../ui/toast.ts'
import { biscuit } from '../world/stage.ts'
import { allowed, helper, useAi } from './Ai.tsx'
import { careFirst, openCare } from './Care.tsx'

/** Starting is rarely about planning. First the feeling gets a name, then it gets a way in. */
export function Stuck({ arg }: { arg: string | null }) {
  const x = useApp((s) => r.findTask(s, arg))
  const [why, setWhy] = useState<Why | null>(null)
  const [asked, setAsked] = useState(0)
  const [words, setWords] = useState('')
  const [busy, setBusy] = useState(false)
  const [heard, setHeard] = useState<WayIn | null>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  const alive = useRef(true)
  /** counts the choices: an answer that comes after another choice is not needed any more */
  const turn = useRef(0)
  const ai = useAi()
  const music = useApp((s) => r.has(s, 'music'))
  const desk = useApp((s) => r.has(s, 'buddy'))
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  useEffect(() => {
    if (!x) go('today', null, { replace: true, way: -1 })
  }, [x])

  const answer = useRef<HTMLHeadingElement>(null)
  const base = x ? r.stepOf(x) : ''
  const step = why && x ? (heard && asked === 0 ? heard.step : wayIn(why, x.title, base, asked)) : ''
  useEffect(() => {
    if (asked && !still()) answer.current?.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: EASE.out })
  }, [asked])
  if (!x) return null

  const choose = (w: Why) => {
    turn.current++
    setBusy(false)
    setWhy(w)
    setHeard(null)
    setAsked(0)
    window.scrollTo({ top: 0 })
  }
  const begin = (then?: () => void) => {
    unlock()
    const first = !r.hasBone(get(), now(), x.id)
    set((s) => r.begin(s, now(), x.id, step, why))
    if (heard?.then.length) set((s) => r.setSteps(s, x.id, [...heard.then, base]))
    then?.()
    go('start', x.id, { replace: true, way: 1 })
    void biscuit(first ? 'fetch' : 'hop')
  }
  const tell = async (meant: boolean) => {
    const yes = !meant && (await allowed())
    if (!alive.current) return
    if (!yes) return choose('where')
    const mine = ++turn.current
    setBusy(true)
    const a = await askStuck(x.title, base, words)
    if (!alive.current || mine !== turn.current) return
    setBusy(false)
    if (a.ok) {
      setWhy(a.value.why)
      setAsked(0)
      setHeard(a.value)
      window.scrollTo({ top: 0 })
    } else if (a.why === 'care') openCare('care', () => void tell(true))
    else {
      choose('where')
      say('The AI is out of reach. Here’s Biscuit’s own idea.')
    }
  }

  if (!why)
    return (
      <Page scene="empty" nav={false} cards home="today" title="What’s in the way?" sub="No wrong answers. It helps to name it." biscuit={busy ? { pose: 'sniff', mood: 'think' } : { mood: 'listen' }} className="stuck">
        <div className="tiles whys">
          {WHYS.map((w) => (
            <button key={w.id} type="button" className={`tile pressable tile-${w.tile}`} onClick={() => choose(w.id)}>
              <b className="fraunces">{w.name}</b>
              <span className="note">{w.hint}</span>
            </button>
          ))}
        </div>
        {(ai === 'on' || ai === 'new') && (
          <div className="own-words">
            <Grow label="Or in your own words" value={words} onText={setWords} max={400} placeholder="I open it and my head goes blank" field={field} enterKeyHint="done" onEnter={() => words.trim() && careFirst(words, () => void tell(heavy(words)))} />
            <Button look="line" className="gap-12" disabled={busy} onClick={() => (words.trim() ? careFirst(words, () => void tell(heavy(words))) : field.current?.focus())}>
              {busy ? 'Biscuit is thinking…' : 'Tell Biscuit'}
            </Button>
          </div>
        )}
        <Stage />
      </Page>
    )

  const w = reason(why)!
  // "It's too big" says as much as a high pile. Then he remembers what became of the last big ones.
  const past = why === 'big' ? r.shrank(get(), x.id, Math.max(x.looks ?? 0, 7)) : null
  const later = (day: string | null, moment: string | null, text: string) => {
    set((s) => r.tieTo(r.restUntil(s, x.id, day), x.id, moment))
    say(text)
    go('today', null, { replace: true, way: -1 })
  }
  const tomorrow = plusDays(dayOf(now()), 1)
  return (
    <Page scene="start" nav={false} title={w.title} name="A way in" sub={heard ? heard.say : w.sub} biscuit={{ mood: why === 'low' || why === 'tired' ? 'calm' : 'happy' }} className="start">
      {why === 'later' ? (
        <div className="step card">
          <h2>When, then?</h2>
          <div className="chips chips-center">
            {MOMENTS.map((m) => (
              <Button key={m} look="chip" onClick={() => later(null, m, `${m}. Biscuit will keep it for you.`)}>
                {m}
              </Button>
            ))}
          </div>
        </div>
      ) : why === 'low' ? (
        <div className="step card">
          <h2>What would feel good?</h2>
          <div className="chips chips-center">
            <Button look="chip" onClick={() => go('safe')}>
              Write it out
            </Button>
            {music && (
              <Button look="chip" onClick={() => go('music')}>
                Some music
              </Button>
            )}
            <Button look="chip" onClick={() => openCare('breathe')}>
              Breathe
            </Button>
            <Button look="chip" onClick={() => openCare()}>
              Talk to someone
            </Button>
          </div>
        </div>
      ) : (
        <div className="step card" aria-live="polite">
          <h2 ref={answer}>{step}</h2>
          <p>{past ? r.remembers(past) : why === 'boring' && music ? 'With Puppy steps playing. Two minutes.' : why === 'drift' ? 'Then two minutes, with Biscuit watching.' : 'That’s all. Starting earns the bone.'}</p>
        </div>
      )}
      <Stage>
        {why !== 'later' && why !== 'low' && why !== 'boring' && (
          <div className="chips chips-top">
            <Button look="chip" onClick={() => setAsked((n) => n + 1)}>
              Another idea
            </Button>
            {why === 'drift' && desk && (
              <Button look="chip" onClick={() => go('buddy')}>
                Study with Biscuit
              </Button>
            )}
          </div>
        )}
      </Stage>
      {heard && asked === 0 && <p className="note center by-ai">From {helper().by}. It can be wrong.</p>}
      {why === 'later' || why === 'low' ? (
        <Button className="btn-big" onClick={() => later(tomorrow, null, 'It rests until tomorrow. So can you.')}>
          Let it rest until tomorrow
        </Button>
      ) : (
        <Button className="btn-big" onClick={() => begin(why === 'boring' && music ? () => play('steps') : undefined)}>
          {r.hasBone(get(), now(), x.id) ? 'Start 2 minutes' : 'Start and fetch a bone'}
        </Button>
      )}
      {why === 'tired' ? (
        <Button look="text" className="start-later" onClick={() => later(tomorrow, null, 'It rests until tomorrow. So can you.')}>
          Let it rest until tomorrow
        </Button>
      ) : (
        <Button look="text" className="start-later" onClick={() => setWhy(null)}>
          It’s something else
        </Button>
      )}
    </Page>
  )
}
