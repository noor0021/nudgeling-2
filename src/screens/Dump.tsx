import { useRef, useState } from 'react'
import { get, set, useApp } from '../app/store.ts'
import * as r from '../app/rules.ts'
import { LIMITS, type Thought } from '../app/state.ts'
import { Button, Grow, Page, Stage } from '../ui/kit.tsx'
import { go } from '../ui/route.ts'
import { offerUndo, say } from '../ui/toast.ts'
import { careFirst } from './Care.tsx'
import { heavy } from '../app/care.ts'

export function Dump() {
  const thoughts = useApp((s) => s.thoughts)
  const [text, setText] = useState('')
  const field = useRef<HTMLTextAreaElement>(null)
  const park = () => {
    if (!text.trim()) return field.current?.focus()
    careFirst(text, () => {
      set((s) => r.park(s, [text]))
      setText('')
      field.current?.focus()
    })
  }
  const today = (x: Thought) =>
    careFirst(x.text, () => {
      const made = r.addTasks(r.dropThought(get(), x.id).state, [{ title: x.text, fine: heavy(x.text) }])
      set(() => made.state)
      say('It’s in your day now.')
    })
  const drop = (x: Thought) => {
    const { state, undo } = r.dropThought(get(), x.id)
    set(() => state)
    offerUndo('Let go of it', undo)
  }
  return (
    <Page scene="dump" cards title="Brain dump" sub="Park it here and get back to now.">
      <div className="dump-new">
        <Grow label="New thought" value={text} onText={setText} onEnter={park} max={LIMITS.thought} placeholder="Email the professor" field={field} enterKeyHint="done" />
        <Button className="gap-12" onClick={park}>
          Park it
        </Button>
      </div>
      <ul className="thoughts">
        {thoughts.map((x) => (
          <li key={x.id} className="thought card">
            <span>{x.text}</span>
            <button type="button" className="drop" aria-label={`Let go of ${x.text}`} onClick={() => drop(x)}>
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                <path d="M1 1L11 11M11 1L1 11" />
              </svg>
            </button>
            <Button look="chip" onClick={() => today(x)} aria-label={`Do today: ${x.text}`}>
              Do today
            </Button>
          </li>
        ))}
      </ul>
      <Stage at="beside">
        <div className="chips">
          <Button look="chip" onClick={() => go('empty')}>
            Empty your head
          </Button>
        </div>
      </Stage>
    </Page>
  )
}
