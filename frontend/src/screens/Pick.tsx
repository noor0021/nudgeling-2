import { useEffect, useRef, useState } from 'react'
import { get, useApp } from '../app/store.ts'
import * as r from '../app/rules.ts'
import { dayOf, now } from '../app/time.ts'
import { Button, Page, Stage } from '../ui/kit.tsx'
import { go } from '../ui/route.ts'
import { EASE, leaveFrom, still, wait } from '../ui/motion.ts'
import { biscuit } from '../world/stage.ts'

/** Chance decides. The names roll by like a slot machine, slower and slower, and stop at one. */
export function Pick() {
  const list = useApp((s) => s.tasks)
  const open = r.todayList({ ...get(), tasks: list }, now()).list.filter((x) => !r.isDone(x, dayOf(now())))
  const [shown, show] = useState<{ id: string | null; title: string }>({ id: null, title: 'Which one first?' })
  const [rolling, setRolling] = useState(false)
  const words = useRef<HTMLHeadingElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  const roll = async () => {
    if (rolling || open.length === 0) return
    setRolling(true)
    const others = open.filter((x) => x.id !== shown.id)
    const won = (others.length ? others : open)[Math.floor(Math.random() * (others.length || open.length))]
    const turns = still() || open.length === 1 ? 0 : 11
    for (let i = 0; i < turns; i++) {
      const pass = open[(i + open.indexOf(won) + open.length * 20 - turns) % open.length]
      show({ id: null, title: pass.title })
      const ms = 62 + i * i * 2.1
      words.current?.animate([{ transform: 'translateY(16px)', opacity: 0.1 }, { transform: 'none', opacity: 1, offset: 0.5 }, { transform: 'none', opacity: 1 }], { duration: ms, easing: 'ease-out' })
      await wait(ms)
      if (!alive.current) return
    }
    show({ id: won.id, title: won.title })
    if (!still()) card.current?.animate([{ transform: 'scale(.96)' }, { transform: 'none' }], { duration: 700, easing: EASE.bouncy })
    setRolling(false)
    void biscuit('hop')
  }
  const chosen = open.find((x) => x.id === shown.id)

  if (open.length === 0)
    return (
      <Page scene="pick" title="Pick for me" sub="No deciding. Just tap.">
        <div className="which card">
          <h2>Nothing to choose from</h2>
          <p>Add one small thing first.</p>
        </div>
        <Button className="gap-12" onClick={() => go('task', 'new')}>
          Add a task
        </Button>
        <Stage />
      </Page>
    )
  return (
    <Page scene="pick" title="Pick for me" sub="No deciding. Just tap." biscuit={{ mood: rolling ? 'listen' : 'happy' }}>
      <div ref={card} className="which card" aria-live="polite" aria-busy={rolling}>
        <h2 ref={words}>{shown.title}</h2>
        <p>{chosen ? 'This one. Two minutes is enough.' : rolling ? 'Hmm…' : 'Let chance choose.'}</p>
      </div>
      <Button className="gap-12" onClick={() => void roll()} aria-disabled={rolling}>
        {chosen ? 'Pick another' : 'Pick for me'}
      </Button>
      <Button
        look="paper"
        className="gap-12"
        aria-disabled={rolling}
        onClick={() => {
          if (!chosen) return void roll()
          leaveFrom('step', card.current)
          go('start', chosen.id)
        }}
      >
        Start this one
      </Button>
      <Stage />
    </Page>
  )
}
