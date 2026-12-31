import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { get, set } from '../app/store.ts'
import * as r from '../app/rules.ts'
import { heavy } from '../app/care.ts'
import { LIMITS } from '../app/state.ts'
import { clockFace } from '../app/time.ts'
import { Button, Grow, Page, Stage } from '../ui/kit.tsx'
import { Bubble } from '../ui/Bubble.tsx'
import { go } from '../ui/route.ts'
import { growFrom, leaveFrom, still, wait } from '../ui/motion.ts'
import { unlock } from '../ui/sounds.ts'
import { MOMENT } from '../ui/tap.ts'
import { biscuit, type Look } from '../world/stage.ts'
import type { SceneId } from '../world/scenes.ts'
import { careFirst } from './Care.tsx'

const EXAMPLES = ['Start my essay', 'Answer that message', 'Tidy my room', 'Study for the exam']

/**
 * Biscuit shows how the app works, as a small play with the app's own card and buttons: a pile up to
 * the sky, one nudge, one tiny step, one bone, and days that go by without taking it away. Then he
 * shows the main things in the app itself (Tour.tsx), and then it is the person's turn. What they
 * write is real.
 */
const PARTS: { scene: SceneId; title: string; sub?: string; says: string; button: string }[] = [
  { scene: 'hello', title: 'This is Biscuit', says: 'Hi! I’ll sit with you in the hardest moment of any task: the start.', button: 'Hi, Biscuit' },
  { scene: 'pile', title: 'Too big to start?', says: 'That’s a lot. Shall I give it a nudge?', button: 'Make it tiny' },
  { scene: 'step', title: 'Just 2 minutes', says: 'Only this one thing. The rest can wait.', button: 'Start and fetch a bone' },
  { scene: 'step', title: 'You started', says: 'A bone for starting, not for finishing.', button: 'And if I stop?' },
  { scene: 'nights', title: 'Then you stop', sub: 'That’s fine. Days go by.', says: 'Good to see you! I kept your bone and your place.', button: 'Show me around' },
  { scene: 'hello', title: 'What are you putting off?', says: 'Just one thing. You only have to begin it.', button: 'Make it tiny' },
]
const [PILE, STEP, BONE, NIGHTS, YOURS] = [1, 2, 3, 4, 5]

export function Hello({ arg }: { arg: string | null }) {
  const [part, setPart] = useState(arg === 'yours' ? YOURS : 0)
  /** the part he has already played. After it he says something about it. */
  const [told, setTold] = useState(-1)
  const [bursts, setBursts] = useState(false)
  const [awake, setAwake] = useState(false)
  const [text, setText] = useState('')
  const field = useRef<HTMLTextAreaElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const at = useRef(0)
  /** since when he is on his way to the pile */
  const nudging = useRef(0)

  // Each part is played once. A tap goes on at any time, so nobody has to wait for the end.
  useEffect(() => {
    at.current = part
    const here = () => at.current === part
    void (async () => {
      if (part === PILE && !still()) await wait(1050)
      if (part === BONE) await biscuit('fetch')
      if (part === NIGHTS) {
        await wait(40)
        await biscuit('nights')
        if (!here()) return
        setAwake(true)
        void biscuit('hop')
        if (!still()) await wait(480)
      }
      if (here()) setTold(part)
    })()
    return () => {
      at.current = -1
    }
  }, [part])

  // The sheet that is left of the pile becomes the card.
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
    if (part === STEP) growFrom('step', card.current)
  }, [part])

  const nudge = async () => {
    if (nudging.current) {
      // Tapped again, so somebody is in a hurry, and nobody has to wait for him. A double tap is no hurry.
      if (performance.now() - nudging.current > MOMENT) setPart(STEP)
      return
    }
    nudging.current = performance.now()
    setTold(-1)
    await wait(30)
    await biscuit('nudge')
    if (at.current !== PILE) return
    setBursts(true)
    if (!still()) await wait(560)
    if (at.current !== PILE) return
    leaveFrom('step', document.querySelector('.w-last'))
    setPart(STEP)
  }
  const skip = () => {
    set((s) => ({ ...s, met: true }))
    go('today', null, { replace: true, way: 1 })
  }
  const next = () => {
    unlock()
    if (part === PILE) return void nudge()
    if (part === NIGHTS) return go('hello', 'around', { replace: true, way: 1 })
    if (part < YOURS) {
      if (part === 0) void biscuit('hop')
      return setPart(part + 1)
    }
    if (!text.trim()) return field.current?.focus()
    careFirst(text, () => {
      const { state, ids } = r.addTasks(get(), [{ title: text, fine: heavy(text) }])
      set(() => ({ ...state, met: true }))
      go('start', ids[0], { replace: true, way: 1 })
    })
  }

  const p = PARTS[part]
  const how: Partial<Look>[] = [
    {},
    { mood: told === PILE || nudging.current ? 'happy' : 'listen', pile: bursts ? 'bursts' : 'stands' },
    { pile: 'bursts' },
    { bone: told === BONE },
    awake ? { mood: 'joy', bone: true } : { pose: 'lie', mood: 'asleep', bone: true, says: 'Zzz' },
    { mood: text ? 'listen' : 'happy' },
  ]
  return (
    <Page scene={p.scene} nav={false} cards title={p.title} sub={p.sub} name="Hello" biscuit={how[part]} className="hello" action={<button type="button" className="head-action" onClick={skip}>Skip</button>}>
      {(part === STEP || part === BONE) && (
        <div ref={card} className="step card">
          <h2>Open a blank page</h2>
          {part === STEP ? <p>Starting earns the bone.</p> : <TwoMinutes over={told === BONE} />}
        </div>
      )}
      {part === YOURS && (
        <div className="hello-one">
          <Grow label="The thing you’re putting off" hideLabel value={text} onText={setText} onEnter={next} max={LIMITS.title} placeholder="My history essay" field={field} enterKeyHint="go" />
          <div className="chips gap-12">
            {EXAMPLES.map((x) => (
              <Button key={x} look="chip" onClick={() => setText(x)}>
                {x}
              </Button>
            ))}
          </div>
        </div>
      )}
      <Stage>{told === part && <Bubble key={part}>{p.says}</Bubble>}</Stage>
      <Button onClick={next}>{p.button}</Button>
      <p className="dots" role="img" aria-label={`Step ${part + 1} of ${PARTS.length}`}>
        {PARTS.map((_, i) => (
          <i key={i} data-on={i === part || undefined} />
        ))}
      </p>
      <p className="sr" role="status">
        {told === part ? `${p.title}. ${p.says}` : ''}
      </p>
    </Page>
  )
}

/** Two minutes, in the time he needs to fetch a bone. */
function TwoMinutes({ over }: { over: boolean }) {
  const words = useRef<HTMLSpanElement>(null)
  const bar = useRef<HTMLElement>(null)
  useEffect(() => {
    if (over || still()) return
    const from = performance.now()
    let frame = 0
    const tick = () => {
      const u = Math.min(1, (performance.now() - from) / 1750)
      const gone = u * u * (3 - 2 * u)
      if (words.current) words.current.textContent = clockFace(120_000 * (1 - gone))
      if (bar.current) bar.current.style.transform = `scaleX(${gone})`
      if (u < 1) frame = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(frame)
  }, [over])
  return (
    <>
      {over ? (
        <p key="over">Two minutes, and it’s begun.</p>
      ) : (
        <p key="left" className="left" aria-hidden="true">
          <span ref={words} className="fraunces">
            2:00
          </span>{' '}
          left
        </p>
      )}
      <div className="bar" aria-hidden="true">
        <i ref={bar} style={over ? { transform: 'none' } : { transform: 'scaleX(0)', transition: 'none' }} />
      </div>
    </>
  )
}
