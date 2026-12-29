import { useRef, useState } from 'react'
import { get, set } from '../app/store.ts'
import * as r from '../app/rules.ts'
import { heavy } from '../app/care.ts'
import { LIMITS } from '../app/state.ts'
import { Button, Grow, Page, Stage } from '../ui/kit.tsx'
import { Bubble } from '../ui/Bubble.tsx'
import { go } from '../ui/route.ts'
import { biscuit } from '../world/stage.ts'
import { careFirst } from './Care.tsx'

const EXAMPLES = ['Start my essay', 'Answer that message', 'Tidy my room', 'Study for the exam']

/**
 * The introduction is the real thing: three short steps, and at the end the first two minutes are
 * done. Nothing to read about, everything to try. It can be left at any moment.
 */
export function Hello() {
  const [part, setPart] = useState(0)
  const [text, setText] = useState('')
  const field = useRef<HTMLTextAreaElement>(null)

  const skip = () => {
    set((s) => ({ ...s, met: true }))
    go('today', null, { replace: true, way: 1 })
  }
  const next = () => {
    if (part < 2) {
      setPart(part + 1)
      window.scrollTo(0, 0)
      void biscuit('hop')
      return
    }
    if (!text.trim()) return field.current?.focus()
    careFirst(text, () => {
      const { state, ids } = r.addTasks(get(), [{ title: text, fine: heavy(text) }])
      set(() => ({ ...state, met: true }))
      go('start', ids[0], { replace: true, way: 1 })
    })
  }
  const parts = [
    {
      title: 'This is Biscuit',
      says: 'Hi! I’ll sit with you in the hardest moment of any task: the start.',
      button: 'Hi, Biscuit',
    },
    {
      title: 'It works like this',
      says: 'Three small things, that’s all.',
      button: 'Let’s try it',
    },
    {
      title: 'What are you putting off?',
      says: 'Just one thing. You only have to begin it.',
      button: 'Make it tiny',
    },
  ]
  const p = parts[part]
  return (
    <Page key={part} scene="hello" nav={false} cards title={p.title} name="Hello" biscuit={{ mood: part === 2 && text ? 'listen' : 'happy' }} className="hello" action={<button type="button" className="head-action" onClick={skip}>Skip</button>}>
      {part === 1 && (
        <ol className="how">
          <li className="card">
            <span className="how-pic tile-lavender" aria-hidden="true">
              <svg viewBox="0 0 40 40">
                <path className="ink" d="M8 13h24M8 20h16M8 27h9" />
              </svg>
            </span>
            <span>
              <b>Name it, make it tiny</b>
              <span className="note">Biscuit finds a first step that takes two minutes.</span>
            </span>
          </li>
          <li className="card">
            <span className="how-pic tile-yellow" aria-hidden="true">
              <svg viewBox="0 0 40 40">
                <circle className="ink" cx="20" cy="20" r="13" />
                <path className="ink" d="M20 12v8l5 4" />
              </svg>
            </span>
            <span>
              <b>Start for two minutes</b>
              <span className="note">You get a bone for starting, not for finishing.</span>
            </span>
          </li>
          <li className="card">
            <span className="how-pic tile-pink" aria-hidden="true">
              <svg viewBox="0 0 40 40">
                <path className="ink" d="M20 31C4 21 9 9 20 16C31 9 36 21 20 31Z" />
              </svg>
            </span>
            <span>
              <b>Stop whenever you like</b>
              <span className="note">No streaks to lose. A missed day changes nothing.</span>
            </span>
          </li>
        </ol>
      )}
      {part === 2 && (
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
      <Stage>
        <Bubble>{p.says}</Bubble>
      </Stage>
      <Button onClick={next}>{p.button}</Button>
      <p className="dots" role="img" aria-label={`Step ${part + 1} of 3`}>
        {parts.map((_, i) => (
          <i key={i} data-on={i === part || undefined} />
        ))}
      </p>
    </Page>
  )
}
