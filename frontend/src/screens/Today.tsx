import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { set, useApp } from '../app/store.ts'
import { askEarly } from '../app/ask.ts'
import * as r from '../app/rules.ts'
import type { State, Task } from '../app/state.ts'
import { dayOf, daysBetween, now, plusDays, weekday } from '../app/time.ts'
import { Button, Page, Sheet, Stage, To } from '../ui/kit.tsx'
import { Tip } from '../ui/Bubble.tsx'
import { go } from '../ui/route.ts'
import { leaveFrom, still } from '../ui/motion.ts'
import { offerUndo } from '../ui/toast.ts'
import { Bone } from '../world/Biscuit.tsx'
import { biscuit } from '../world/stage.ts'

/** Said without a hurry: "for tomorrow", and nothing at all once the day has passed. */
export function forWhen(by: string | null, today: string): string | null {
  if (!by) return null
  const n = daysBetween(today, by)
  if (n < 0) return null
  return n === 0 ? 'For today' : n === 1 ? 'For tomorrow' : n < 7 ? `For ${weekday(by)}` : `For ${new Date(`${by}T12:00`).toLocaleDateString('en', { day: 'numeric', month: 'long' })}`
}

/** What they wrote when they stopped takes the place of the note. When it is for stays. */
const under = (x: Task, today: string) => {
  const when = [x.moment, forWhen(x.by, today)].filter(Boolean).join(', ')
  return x.spot ? [when, `You were here: ${x.spot}`].filter(Boolean).join('. ') : [x.note, when].filter(Boolean).join(', ')
}

function words(s: State, t: number, list: Task[], left: number): { title: string; sub: string } {
  if (list.length === 0) return { title: 'A clear day', sub: 'Add one small thing, or just rest.' }
  if (left === 0) return { title: 'That’s today done', sub: 'Rest counts too. Biscuit is proud.' }
  const title = `${r.inWords(list.length)} ${list.length === 1 ? 'bone' : 'bones'} today`
  const level = r.energyToday(s, t)
  if (level === 'low') return { title, sub: `Low energy, so just ${r.plural(list.length, 'step')}.` }
  if (level === 'high') return { title, sub: 'Lots of energy. Start with any one.' }
  return { title, sub: 'A comfy day. One thing at a time.' }
}

export function Today() {
  const s = useApp((x) => x)
  const t = now()
  const today = dayOf(t)
  const { list, resting } = r.todayList(s, t)
  const open = list.filter((x) => !r.isDone(x, today))
  const { title, sub } = words(s, t, list, open.length)
  const [showing, setShowing] = useState(false)
  // Not in the way of the first picture.
  useEffect(() => {
    const t = setTimeout(askEarly, 600)
    return () => clearTimeout(t)
  }, [])

  const allDone = list.length > 0 && open.length === 0
  const before = useRef(allDone)
  useEffect(() => {
    if (allDone && !before.current) void biscuit('hop')
    before.current = allDone
  }, [allDone])

  const tick = (x: Task) => {
    if (r.isDone(x, today)) return set((y) => r.untick(y, now(), x.id))
    set((y) => r.tick(y, now(), x.id))
    offerUndo(`“${x.title.length > 24 ? `${x.title.slice(0, 22)}…` : x.title}” is done`, (y) => r.untick(y, now(), x.id))
  }

  return (
    <Page scene={allDone ? 'done' : 'today'} cards title={title} name="Today" sub={sub} biscuit={{ mood: allDone ? 'joy' : r.energyToday(s, t) === 'low' ? 'calm' : 'happy' }}>
      {list.length > 0 && (
        <ul className="tasks">
          {list.map((x) => (
            <Row key={x.id} x={x} today={today} boned={r.hasBone(s, t, x.id)} onTick={() => tick(x)} />
          ))}
        </ul>
      )}
      {resting.length > 0 && (
        <button type="button" className="resting note" onClick={() => setShowing(true)}>
          {r.plural(resting.length, 'task is', 'tasks are')} resting. Nothing is overdue.
        </button>
      )}
      {open.length > 0 ? (
        <Button className="btn-big today-go" onClick={() => go('start', `${open[0].id}~tiny`)}>
          Make it tiny
        </Button>
      ) : (
        <Button className="btn-big today-go" onClick={() => go(list.length ? 'bones' : 'empty')}>
          {list.length ? 'See your bones' : 'Empty your head'}
        </Button>
      )}
      <Stage at="beside">
        {open.length > 0 && <Tip id="today">Tap a task and we start with just two minutes. Tap its circle when it’s done.</Tip>}
        <div className="chips">
          <Button look="chip" onClick={() => go('task', 'new')}>
            Add a task
          </Button>
          {list.length > 0 && (
            <Button look="chip" onClick={() => go('empty')}>
              Empty your head
            </Button>
          )}
          {!allDone && s.asks && (
            <Button look="chip" onClick={() => go('energy')}>
              Change energy
            </Button>
          )}
        </div>
      </Stage>
      {showing && (
        <Sheet title="Resting" onClose={() => setShowing(false)}>
          <p className="note">They wait here without a deadline. Bring one over if you feel like it.</p>
          <ul className="plain-list">
            {resting.map((x) => (
              <li key={x.id} className="line">
                <button type="button" className="line-main" onClick={() => go('task', x.id)}>
                  <b>{x.title}</b>
                  <span className="note">{x.rests && x.rests > today ? (x.rests === plusDays(today, 1) ? 'Rests until tomorrow' : `Rests until ${weekday(x.rests)}`) : under(x, today)}</span>
                </button>
                <Button look="chip" onClick={() => set((y) => r.wake(y, x.id))} aria-label={`Do today: ${x.title}`}>
                  Do today
                </Button>
              </li>
            ))}
          </ul>
        </Sheet>
      )}
    </Page>
  )
}

function Row({ x, today, boned, onTick }: { x: Task; today: string; boned: boolean; onTick: () => void }) {
  const done = r.isDone(x, today)
  const li = useRef<HTMLLIElement>(null)
  useMoves(li)
  return (
    <li ref={li} className="task card" data-done={done || undefined} data-kept={x.spot && !done ? '' : undefined}>
      <button type="button" role="checkbox" aria-checked={done} className="tick" aria-label={`${x.title}: done`} onClick={onTick}>
        <svg viewBox="0 0 44 44" width="44" height="44" aria-hidden="true">
          <circle cx="22" cy="22" r="21" />
          <path d="M13.5 22.8L19.6 28.8L31 16.5" />
        </svg>
      </button>
      <To name={done ? 'task' : 'start'} arg={x.id} className="task-main">
        <span className="task-words" onClick={() => leaveFrom('step', li.current)}>
          <b>{x.title}</b>
          <span className="note">{done ? 'Done today' : under(x, today) || x.steps[x.at] || 'Two minutes is enough'}</span>
        </span>
        <Bone className="task-bone" size={38.4} dashed={false} />
        {boned && <span className="sr">Bone earned</span>}
      </To>
    </li>
  )
}

/** Cards slide to their new place when the list changes, instead of jumping there. */
function useMoves(el: React.RefObject<HTMLElement | null>) {
  const last = useRef<number | null>(null)
  useLayoutEffect(() => {
    const y = el.current?.offsetTop ?? 0
    const from = last.current
    last.current = y
    if (from === null || from === y || still()) return
    el.current?.animate([{ transform: `translateY(${from - y}px)` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.22, 1, .36, 1)' })
  })
}
