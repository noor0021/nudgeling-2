import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { get, set, useApp, useNow } from '../app/store.ts'
import * as r from '../app/rules.ts'
import { smaller } from '../app/steps.ts'
import { aiReady, askSteps, mayAskSoon } from '../app/ask.ts'
import { clockFace, now } from '../app/time.ts'
import { Button, Page, Stage, To } from '../ui/kit.tsx'
import { back, go } from '../ui/route.ts'
import { EASE, growFrom, still } from '../ui/motion.ts'
import { unlock } from '../ui/sounds.ts'
import { offerUndo, say } from '../ui/toast.ts'
import { biscuit } from '../world/stage.ts'
import { Bone } from '../world/Biscuit.tsx'
import { helper } from './Ai.tsx'
import { openCare } from './Care.tsx'

/** "Just 2 minutes": one task, one tiny step. Before, during and after those two minutes. */
export function Start({ arg }: { arg: string | null }) {
  const [id, how] = (arg ?? '').split('~')
  const s = useApp((x) => x)
  const x = r.findTask(s, id)
  const mine = s.start?.task === id ? s.start : null
  const [asked, setAsked] = useState(how === 'tiny' ? 1 : 0)
  /** steps from the AI for exactly this task, if it was allowed to help */
  const [found, setFound] = useState<string[] | null>(null)
  const [busy, setBusy] = useState(false)
  const running = mine !== null && !mine.over
  const t = useNow(running)
  const card = useRef<HTMLDivElement>(null)
  const last = useRef(-1000)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    // Asked early, so that the first "Smaller, please" does not have to wait for it.
    if (get().ai === 'on') void aiReady()
    return () => {
      alive.current = false
    }
  }, [])

  useLayoutEffect(() => growFrom('step', card.current), [])
  useEffect(() => {
    if (!x) go('today', null, { replace: true, way: -1 })
  }, [x])

  const base = x ? r.stepOf(x) : ''
  const step = mine ? mine.step : found ? found[0] : asked ? smaller(base, asked - 1) : base
  const has = x ? r.hasBone(s, now(), x.id) : false

  // Another idea: the old words make room for the new ones.
  const words = useRef<HTMLHeadingElement>(null)
  const shown = useRef(step)
  useLayoutEffect(() => {
    if (shown.current === step) return
    shown.current = step
    if (!still()) words.current?.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: EASE.out })
  }, [step])

  if (!x) return null

  const begin = () => {
    unlock()
    const first = !r.hasBone(get(), now(), x.id)
    // The steps that were there wait behind the new ones.
    if (found) set((y) => r.setSteps(y, x.id, [...found, ...x.steps.slice(x.at)]))
    set((y) => r.begin(y, now(), x.id, step))
    void biscuit(first ? 'fetch' : 'hop')
  }
  const less = async () => {
    if (busy) return
    if (s.ai === 'on') {
      setBusy(true)
      const a = (await mayAskSoon()) ? await askSteps(x.title, x.note, step) : null
      if (!alive.current || get().start?.task === x.id) return
      setBusy(false)
      if (a?.ok) return setFound(a.value.steps)
      if (a?.why === 'care' && !x.fine) openCare('care', () => {})
    }
    setFound(null)
    setAsked((n) => n + 1)
  }
  // The next button comes up right under the finger: a double tap is still one tap.
  const once = (f: () => void) => () => {
    if (performance.now() - last.current < 450) return
    last.current = performance.now()
    f()
  }
  const finish = () => {
    set((y) => r.tick(y, now(), x.id))
    offerUndo('Finished. Well done, you.', (y) => r.untick(y, now(), x.id))
    go('today', null, { way: -1 })
  }
  const stop = () => {
    const bone = mine?.bone
    set(r.stopHere)
    say(bone ? 'Your bone stays. That was a real start.' : 'Good. That counts.')
    go('today', null, { way: -1 })
  }

  if (mine?.over) {
    const next = r.nextStep(s)
    return (
      <Page scene="start" nav={false} title="You started" name="You started" sub="That was the hard part." biscuit={{ mood: 'joy', bone: true }} className="start start-over">
        <div ref={card} className="step card">
          <h2 ref={words}>{next ?? 'That was the last step'}</h2>
          <p>{next ? 'Want two more minutes?' : 'Is it finished, or good enough?'}</p>
        </div>
        <Stage />
        <Button className="btn-big" onClick={once(() => (next ? set((y) => r.keepGoing(y, now())) : finish()))}>
          {next ? 'Keep going' : 'It’s finished'}
        </Button>
        <div className="pair after">
          {next && (
            <Button look="paper" className="btn-small" onClick={finish}>
              It’s finished
            </Button>
          )}
          <Button look="paper" className="btn-small" onClick={stop}>
            Stop here
          </Button>
        </div>
      </Page>
    )
  }

  if (running) {
    const left = r.leftOf(s.timer, t)
    return (
      <Page scene="start" nav={false} title="You’re doing it" name={clockFace(left)} biscuit={{ mood: 'happy', bone: true }} className="start start-on">
        <div ref={card} className="step card">
          <h2 ref={words}>{step}</h2>
          <p className="left" role="timer" aria-label={`${clockFace(left)} left`}>
            <span className="fraunces">{clockFace(left)}</span> left
          </p>
          <div className="bar" aria-hidden="true">
            <i style={{ transform: `scaleX(${1 - left / 120_000})` }} />
          </div>
        </div>
        <Stage>
          {mine.bone && (
            <p className="earned">
              <Bone size={30} turn={-12} /> One bone, for starting
            </p>
          )}
        </Stage>
        <Button className="btn-big" onClick={once(() => set(r.stepDone))}>
          Did it
        </Button>
        <Button look="text" className="start-later" onClick={stop}>
          Stop here, that’s fine
        </Button>
      </Page>
    )
  }

  return (
    <Page scene="start" nav={false} home="today" title="Just 2 minutes" name={x.title} biscuit={{ mood: busy ? 'think' : 'happy' }} className="start" action={<To name="task" arg={x.id} className="head-action">Edit</To>}>
      <div ref={card} className="step card" aria-live="polite">
        <h2 ref={words}>{step}</h2>
        <p>{has ? 'You have its bone. This one is extra.' : 'Starting earns the bone.'}</p>
      </div>
      <Stage>
        <div className="chips chips-top">
          <Button look="chip" aria-disabled={busy} onClick={() => void less()}>
            {busy ? 'Thinking…' : 'Smaller, please'}
          </Button>
          <Button look="chip" onClick={() => go('stuck', x.id)}>
            I’m stuck
          </Button>
        </div>
      </Stage>
      {found && <p className="note center by-ai">From {helper().by}. It can be wrong.</p>}
      <Button className="btn-big" onClick={once(begin)}>
        {has ? 'Start 2 minutes' : 'Start and fetch a bone'}
      </Button>
      <Button look="text" className="start-later" onClick={() => back('today')}>
        Not now, that is okay
      </Button>
    </Page>
  )
}
