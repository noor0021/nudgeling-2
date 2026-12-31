import { useEffect } from 'react'
import { get, set, useApp } from '../app/store.ts'
import * as r from '../app/rules.ts'
import { now } from '../app/time.ts'
import { Button, Page, Stage } from '../ui/kit.tsx'
import { currentPlace, go, turn } from '../ui/route.ts'
import { biscuit } from '../world/stage.ts'

/** After some days away: no count of them, no pile, no questions. If somebody told him where they were, he still knows. */
export function Welcome() {
  useEffect(() => {
    const t = setTimeout(() => void biscuit('hop'), 700)
    return () => clearTimeout(t)
  }, [])
  const kept = useApp((s) => r.firstKept(s, now()))
  const on = (tiny: boolean) => {
    const first = kept ?? r.firstOpen(get(), now())
    if (tiny) go(first ? 'start' : 'task', first ? `${first.id}~tiny` : 'new')
    else if (currentPlace().name === 'today') turn(1)
    else go('today')
    set((s) => ({ ...s, back: false }))
  }
  return (
    <Page scene="welcome" title="Good to see you" sub="No overdue pile. Nothing to explain." biscuit={{ mood: 'happy' }}>
      {kept && (
        <section className="card kept" data-kept="">
          <p className="note">Biscuit kept your place</p>
          <h2>{kept.title}</h2>
          <p className="here">
            You were here: <b>{kept.spot}</b>
          </p>
        </section>
      )}
      <Stage />
      <Button onClick={() => on(true)}>Try one tiny step</Button>
      <Button look="paper" className="gap-12" onClick={() => on(false)}>
        Just look at today
      </Button>
    </Page>
  )
}
