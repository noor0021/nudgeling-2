import { useEffect, useMemo, useRef, useState } from 'react'
import { get, set } from '../app/store.ts'
import * as r from '../app/rules.ts'
import { heavy } from '../app/care.ts'
import { LIMITS } from '../app/state.ts'
import { suggest } from '../app/steps.ts'
import { dayOf, now, plusDays, weekday } from '../app/time.ts'
import { Button, Choices, Grow, Page, Sheet, Stage } from '../ui/kit.tsx'
import { back, go } from '../ui/route.ts'
import { offerUndo } from '../ui/toast.ts'
import { careFirst } from './Care.tsx'

/** Adding or changing one thing to do. Only its name is needed. */
export function Task({ arg }: { arg: string | null }) {
  const old = arg && arg !== 'new' ? r.findTask(get(), arg) : null
  const [title, setTitle] = useState(old?.title ?? '')
  const [note, setNote] = useState(old?.note ?? '')
  const [step, setStep] = useState(old ? r.stepOf(old) : '')
  const [by, setBy] = useState<string | null>(old?.by ?? null)
  const [spot, setSpot] = useState(old?.spot ?? '')
  const [asking, setAsking] = useState(false)
  // Two lines are enough to begin with. The rest waits behind a button.
  const [more, setMore] = useState(old !== null)
  const extra = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    if (more && !old) extra.current?.focus({ preventScroll: true })
  }, [more, old])
  const field = useRef<HTMLTextAreaElement>(null)
  const today = dayOf(now())
  const days = useMemo(
    () => [
      { name: 'No day', value: null as string | null },
      { name: 'Today', value: today },
      { name: 'Tomorrow', value: plusDays(today, 1) },
      ...[2, 3, 4, 5, 6].map((n) => ({ name: weekday(plusDays(today, n)).slice(0, 3), value: plusDays(today, n) })),
    ],
    [today],
  )
  const idea = title.trim() ? suggest(title)[0] : ''

  const save = () => {
    if (!title.trim()) return field.current?.focus()
    const fine = old?.fine && old.title === title
    const keep = () => {
      const meant = heavy(title)
      if (old) {
        const steps = [...old.steps]
        if (step.trim()) steps[old.at] = step.trim()
        set((s) => r.keepPlace(r.editTask(s, old.id, { title, note, steps: step.trim() ? steps : [], by, fine: meant }), old.id, spot))
        back('today')
      } else {
        const rest = suggest(title).slice(1)
        set((s) => r.addTasks(s, [{ title, note, steps: step.trim() ? [step, ...rest] : [], by, fine: meant }]).state)
        go('today', null, { replace: true, way: -1 })
      }
    }
    if (fine) keep()
    else careFirst(`${title}\n${note}\n${step}\n${spot}`, keep)
  }
  const remove = () => {
    if (!old) return
    const { state, undo } = r.removeTask(get(), old.id)
    set(() => state)
    offerUndo(`“${old.title.length > 22 ? `${old.title.slice(0, 20)}…` : old.title}” is gone`, undo)
    go('today', null, { replace: true, way: -1 })
  }
  return (
    <Page scene="plain" nav={false} cards home="today" title={old ? 'Change it' : 'One small thing'} name={old ? 'Edit task' : 'Add a task'} sub={old ? 'Nothing here is set in stone.' : 'Only the first line is needed.'} biscuit={{ mood: title && !old ? 'listen' : 'happy' }} action={old && <button type="button" className="head-action" onClick={() => setAsking(true)}>Delete</button>}>
      <section className="form card">
        <Grow label="What is it?" value={title} onText={setTitle} onEnter={save} max={LIMITS.title} placeholder="Read 2 pages" field={field} enterKeyHint="done" />
        {old?.spot && <Grow label="Where you were" value={spot} onText={setSpot} onEnter={save} max={LIMITS.spot} placeholder="Page 3, second paragraph" enterKeyHint="done" />}
        <Grow label="First tiny step" value={step} onText={setStep} onEnter={save} max={LIMITS.step} placeholder={idea || 'Biscuit finds one for you'} enterKeyHint="done" />
        {more ? (
          <>
            <Grow label="A little more, if you like" value={note} onText={setNote} onEnter={save} max={LIMITS.note} placeholder="Biology, chapter 4" field={extra} enterKeyHint="done" />
            <div>
              <p className="label" aria-hidden="true">
                Is it for a day?
              </p>
              <Choices label="Is it for a day?" options={days} value={days.some((d) => d.value === by) ? by : null} onPick={setBy} />
            </div>
          </>
        ) : (
          <Button look="chip" onClick={() => setMore(true)}>
            Add a note or a day
          </Button>
        )}
      </section>
      <Button className="gap-m" onClick={save}>
        {old ? 'Save' : 'Add it'}
      </Button>
      <Stage />
      {asking && old && (
        <Sheet title="Delete this task?" onClose={() => setAsking(false)}>
          <p>“{old.title}” leaves your list. Its bones stay with Biscuit.</p>
          <div className="pair gap-m">
            <Button look="line" onClick={() => setAsking(false)}>
              Keep it
            </Button>
            <Button className="btn-small" onClick={remove}>
              Delete
            </Button>
          </div>
        </Sheet>
      )}
    </Page>
  )
}
