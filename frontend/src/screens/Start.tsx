import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { get, set, useApp, useNow } from '../app/store.ts'
import * as r from '../app/rules.ts'
import { giftAt } from '../app/gifts.ts'
import { LIMITS, type Task } from '../app/state.ts'
import { smaller } from '../app/steps.ts'
import { aiReady, askEarly, askSteps, mayAskSoon } from '../app/ask.ts'
import { clockFace, now } from '../app/time.ts'
import { Books } from '../ui/Books.tsx'
import { Button, Grow, Page, Stage, Switch, To } from '../ui/kit.tsx'
import { back, go } from '../ui/route.ts'
import { EASE, growFrom, still } from '../ui/motion.ts'
import { unlock } from '../ui/sounds.ts'
import { offerUndo, say } from '../ui/toast.ts'
import { biscuit } from '../world/stage.ts'
import { Bone } from '../world/Biscuit.tsx'
import { helper, openConsent, useAi } from './Ai.tsx'
import { careFirst, openCare } from './Care.tsx'
import { AiNote, endSearch, useLong } from './AiNote.tsx'

/** "Just 2 minutes": one task, one tiny step. Before, during and after those two minutes. */
export function Start({ arg }: { arg: string | null }) {
  const [id, how] = (arg ?? '').split('~')
  const s = useApp((x) => x)
  const x = r.findTask(s, id)
  const mine = s.start?.task === id ? s.start : null
  /** They stopped just now, and are asked where they were. This is the start that has ended. */
  const [left, setLeft] = useState<typeof s.start>(null)
  const [spot, setSpot] = useState('')
  const [wished, setWished] = useState(how === 'tiny' ? 1 : 0)
  /** how high the pile is while somebody pulls it */
  const [pulled, setPulled] = useState<number | null>(null)
  /** steps from the AI for exactly this task, if it was allowed to help */
  const [found, setFound] = useState<string[] | null>(null)
  const [busy, setBusy] = useState(false)
  const ai = useAi()
  /** "Make it tiny" offers the AI right here, to whoever has not turned it on. The switch then stays, to turn it off again too. */
  const missing = how === 'tiny' && (ai === 'new' || ai === 'off')
  const [offer, setOffer] = useState(missing)
  if (missing && !offer) setOffer(true)
  /** Whoever finds no step that is small enough for minutes gets it offered by a note, too. Once it was on, never again. */
  const [long, answered] = useLong(missing && !mine && s.hints && !s.aiTried)
  const running = mine !== null && !mine.over
  const t = useNow(running)
  const card = useRef<HTMLDivElement>(null)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    if (how === 'tiny') void aiReady()
    else askEarly()
    return () => {
      alive.current = false
    }
  }, [])

  useLayoutEffect(() => growFrom('step', card.current), [])
  useEffect(() => {
    if (!x) go('today', null, { replace: true, way: -1 })
  }, [x])

  const base = x ? r.stepOf(x) : ''
  // The bigger it looks to them, the smaller it begins. They see it while they pull.
  const looks = pulled ?? x?.looks ?? null
  const asked = wished + r.smallerBy(looks)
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
    endSearch()
    const first = !r.hasBone(get(), now(), x.id)
    // The steps that were there wait behind the new ones.
    if (found) set((y) => r.setSteps(y, x.id, [...found, ...x.steps.slice(x.at)]))
    set((y) => r.begin(y, now(), x.id, step))
    void biscuit(first ? 'fetch' : 'hop')
  }
  const less = async () => {
    if (busy) return
    if (get().ai === 'on') {
      setBusy(true)
      const a = (await mayAskSoon()) ? await askSteps(x.title, x.note, step) : null
      if (!alive.current || get().start?.task === x.id) return
      setBusy(false)
      // Switched off while it was thinking.
      if (get().ai !== 'on') return
      if (a?.ok) return setFound(a.value.steps)
      if (a?.why === 'care' && !x.fine) openCare('care', () => {})
    }
    setFound(null)
    setWished((n) => n + 1)
  }
  /** Turned on, it shows at once what it is good for. Turned off, the step of the phone is back. */
  const flip = async (on: boolean) => {
    if (on) return void ((await openConsent()) && alive.current && less())
    setFound(null)
    set((y) => ({ ...y, ai: 'off' }))
  }
  const yes = () => {
    answered()
    // The switch says the same and stays, so the keyboard goes on from there.
    document.querySelector<HTMLElement>('.screen:not(.ghost) .ai-offer button')?.focus({ preventScroll: true })
    void flip(true)
  }
  const finish = () => {
    set((y) => r.tick(y, now(), x.id))
    offerUndo('Finished. Well done, you.', (y) => r.untick(y, now(), x.id))
    go('today', null, { way: -1 })
  }
  // It ends at once, whatever they do with the question.
  const stop = () => {
    setLeft(mine)
    setSpot(x.spot)
    set(r.stopHere)
  }

  if (left) {
    const leave = (words: string) => {
      say(words)
      go('today', null, { way: -1 })
    }
    const keep = () =>
      careFirst(spot, () => {
        set((y) => r.keepPlace(y, x.id, spot))
        leave(!spot.trim() ? 'Good. That counts.' : left.bone ? 'Your bone stays. So does your place.' : 'Your place is kept. No rush.')
      })
    return (
      <Page scene="start" nav={false} title="Where were you?" sub="One line, and Biscuit keeps your place." biscuit={{ mood: 'listen', bone: true }} className="start start-over start-where">
        <div ref={card} className="step card" data-kept={spot.trim() ? '' : undefined}>
          <Where spot={spot} onText={setSpot} onEnter={keep} />
        </div>
        <Stage>
          {null}
          {left.looked && <Books key="books" when="away" value={null} onSet={() => {}} />}
        </Stage>
        <Button key="keep" className="btn-big" onClick={keep}>
          Keep my place
        </Button>
        <Button key="skip" look="text" className="start-later" onClick={() => leave(left.bone ? 'Your bone stays. That was a real start.' : 'Good. That counts.')}>
          Skip
        </Button>
      </Page>
    )
  }

  if (mine?.over) {
    const next = r.nextStep(s)
    const size = r.sizeNow(s)
    const again = (books: number) => {
      const before = r.sizeNow(get()) ?? mine.looked!
      set((y) => r.looksNow(y, books))
      if (books < before) void biscuit('hop')
    }
    const sub = size && mine.looked ? shrunk(mine.looked, size) : 'That was the hard part.'
    return (
      <Page scene="start" nav={false} title="You started" name="You started" sub={<span key={sub}>{sub}</span>} biscuit={{ mood: 'joy', bone: true }} className="start start-over">
        <div ref={card} className="step card">
          <h2 ref={words}>{next ?? 'That was the last step'}</h2>
          <p>{next ? 'Want two more minutes?' : 'Is it finished, or good enough?'}</p>
        </div>
        <Stage>
          {null}
          {mine.looked && <Books key="books" when="after" value={size} looked={mine.looked} onSet={again} />}
        </Stage>
        <p className="sr" role="status">
          {size ? sub : ''}
        </p>
        <Button key="on" className="btn-big" onClick={() => (next ? set((y) => r.keepGoing(y, now())) : finish())}>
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
    const gift = giftAt(s.bones)
    return (
      <Page scene="start" nav={false} title="You’re doing it" name={clockFace(left)} biscuit={{ mood: 'happy', bone: true }} className="start start-on">
        <div ref={card} className="step card" data-kept={x.spot ? '' : undefined}>
          <h2 ref={words}>{step}</h2>
          <Here x={x} />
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
              <Bone size={30} turn={-12} />
              <span>
                One bone, for starting
                {gift && <small>New to wear: {gift.name.toLowerCase()}</small>}
              </span>
            </p>
          )}
          {mine.looked && <Books key="books" when="away" value={null} onSet={() => {}} />}
        </Stage>
        <Button key="did" className="btn-big" onClick={() => set(r.stepDone)}>
          Did it
        </Button>
        <Button key="stop" look="text" className="start-later" onClick={stop}>
          Stop here, that’s fine
        </Button>
      </Page>
    )
  }

  const past = r.shrank(s, x.id, looks)
  const bone = has ? 'You have its bone. This one is extra.' : 'Starting earns the bone.'
  return (
    <Page scene="start" nav={false} home="today" title="Just 2 minutes" name={x.title} biscuit={{ mood: busy ? 'think' : (looks ?? 0) > 6 ? 'listen' : 'happy' }} className="start" action={<To name="task" arg={x.id} className="head-action">Edit</To>}>
      <div ref={card} className="step card" aria-live="polite" data-kept={x.spot ? '' : undefined}>
        <h2 ref={words}>{step}</h2>
        <Here x={x} />
        <p>{past ? r.remembers(past) : r.smallerBy(looks) && !found ? 'It looks big, so we start tiny.' : x.spot ? `No rush. ${bone}` : bone}</p>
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
        <Books key="books" when="before" value={x.looks} onPull={setPulled} onSet={(books) => set((y) => r.looksLike(y, x.id, books))} />
      </Stage>
      {offer && ai !== 'none' && ai !== 'never' ? (
        <div className="card ai-offer">
          <Switch on={ai === 'on'} label="Help from an AI" hint={ai !== 'on' ? 'Finds a tiny step for exactly this task' : found ? `From ${helper().by}. It can be wrong.` : busy ? 'Looking at this one task…' : 'It sees only what you ask it'} onChange={(on) => void flip(on)} />
        </div>
      ) : (
        found && <p className="note center by-ai">From {helper().by}. It can be wrong.</p>
      )}
      <Button key="start" className="btn-big" onClick={begin}>
        {has ? 'Start 2 minutes' : 'Start and fetch a bone'}
      </Button>
      <Button key="later" look="text" className="start-later" onClick={() => back('today')}>
        Not now, that is okay
      </Button>
      <div role="status">{long && <AiNote onYes={yes} onLater={answered} />}</div>
    </Page>
  )
}

/** What starting did to it, in the numbers they said themselves. It may also have grown: that is no mistake. */
const shrunk = (looked: number, now: number) =>
  now < looked ? `It looked like ${r.plural(looked, 'book')}. Now it’s ${now}.` : now > looked ? 'It’s a big one. You started anyway.' : looked < 5 ? 'That was the hard part.' : `Still ${looked}, and you started anyway.`

/** The line they left for themselves. */
const Here = ({ x }: { x: Task }) =>
  x.spot ? (
    <p className="here">
      You were here: <b>{x.spot}</b>
    </p>
  ) : null

/** For whoever does not feel like typing. */
const SPOTS = ['Just begun', 'Halfway', 'Nearly done']

/** One short line about where they were. */
function Where({ spot, onText, onEnter }: { spot: string; onText: (words: string) => void; onEnter: () => void }) {
  const field = useRef<HTMLTextAreaElement>(null)
  // With a mouse there is a keyboard as well. On a phone it would jump up and hide half of the page.
  useEffect(() => {
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return
    field.current?.focus({ preventScroll: true })
    field.current?.select()
  }, [])
  return (
    <>
      <Grow label="Where were you?" hideLabel value={spot} onText={onText} onEnter={onEnter} max={LIMITS.spot} placeholder="Page 3, second paragraph" field={field} enterKeyHint="done" />
      <div className="chips chips-center">
        {SPOTS.map((words) => (
          <Button key={words} look="chip" aria-pressed={spot === words} onClick={() => onText(spot === words ? '' : words)}>
            {words}
          </Button>
        ))}
      </div>
      <p className="note center free">
        <span>No pressure. You can skip it.</span> <span>Nothing is marked overdue.</span>
      </p>
    </>
  )
}
