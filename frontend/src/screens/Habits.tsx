import { useRef, useState } from 'react'
import { get, set, useApp } from '../app/store.ts'
import * as r from '../app/rules.ts'
import { LIMITS } from '../app/state.ts'
import { dayOf, now } from '../app/time.ts'
import { Button, Grow, Page, Sheet, Stage } from '../ui/kit.tsx'
import { offerUndo } from '../ui/toast.ts'
import { biscuit } from '../world/stage.ts'
import { careFirst } from './Care.tsx'
import { heavy } from '../app/care.ts'

const IDEAS = ['Drink water', 'Stretch', 'Take meds', 'Open a window', 'Sleep by 1 am', 'Step outside']

export function Habits() {
  const habits = useApp((s) => s.habits)
  const today = dayOf(now())
  const done = habits.filter((h) => h.done === today).length
  const [editing, setEditing] = useState(false)
  const tap = (id: string) => {
    const was = habits.find((h) => h.id === id)?.done === today
    set((s) => r.tapHabit(s, now(), id))
    if (!was) void biscuit('hop')
  }
  return (
    <Page
      scene="habits"
      cards
      title="Tiny habits"
      sub="Missed days don’t reset anything."
      action={
        <button type="button" className="head-action" onClick={() => setEditing(true)}>
          {habits.length ? 'Edit' : 'Add'}
        </button>
      }
    >
      {habits.length > 0 ? (
        <>
          <ul className="habits">
            {habits.map((h) => (
              <li key={h.id}>
                <button type="button" className="habit card pressable" aria-pressed={h.done === today} onClick={() => tap(h.id)}>
                  <b>{h.name}</b>
                  <span className="note">{h.done === today ? 'Done today' : 'Tap when done'}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="habits-line" aria-live="polite">
            {done === 0 ? 'Whenever you feel like it.' : done === habits.length ? 'All of them today. Lovely.' : `${done} of ${habits.length} today. Every one counts.`}
          </p>
        </>
      ) : (
        <div className="which card habits-none">
          <h2>Start with one</h2>
          <p>Something so small it’s almost silly.</p>
          <div className="chips chips-center">
            {IDEAS.slice(0, 4).map((x) => (
              <Button key={x} look="chip" onClick={() => set((s) => r.addHabit(s, x))}>
                {x}
              </Button>
            ))}
          </div>
        </div>
      )}
      <Stage />
      {editing && <Edit onClose={() => setEditing(false)} />}
    </Page>
  )
}

function Edit({ onClose }: { onClose: () => void }) {
  const habits = useApp((s) => s.habits)
  const [text, setText] = useState('')
  const field = useRef<HTMLTextAreaElement>(null)
  const add = (name: string) => {
    if (!name.trim()) return field.current?.focus()
    careFirst(name, () => {
      set((s) => r.addHabit(s, name, heavy(name)))
      setText('')
    })
  }
  const ideas = IDEAS.filter((x) => !habits.some((h) => h.name === x)).slice(0, 3)
  return (
    <Sheet title="Your habits" onClose={onClose}>
      <ul className="plain-list">
        {habits.map((h) => (
          <li key={h.id} className="line">
            <span className="line-main">
              <b>{h.name}</b>
              <span className="note">{h.times ? `${r.plural(h.times, 'time')} so far` : 'New'}</span>
            </span>
            <Button
              look="chip"
              aria-label={`Remove ${h.name}`}
              onClick={() => {
                const { state, undo } = r.removeHabit(get(), h.id)
                set(() => state)
                offerUndo(`${h.name} removed`, undo)
              }}
            >
              Remove
            </Button>
          </li>
        ))}
      </ul>
      <Grow label="A new habit" value={text} onText={setText} onEnter={() => add(text)} max={LIMITS.habit} placeholder="Fill my bottle" field={field} enterKeyHint="done" />
      {ideas.length > 0 && (
        <div className="chips gap-s">
          {ideas.map((x) => (
            <Button key={x} look="chip" onClick={() => add(x)}>
              {x}
            </Button>
          ))}
        </div>
      )}
      <Button className="gap-m" onClick={() => add(text)}>
        Add habit
      </Button>
    </Sheet>
  )
}
