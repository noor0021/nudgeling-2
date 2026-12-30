import { useEffect } from 'react'
import { get, set } from '../app/store.ts'
import * as r from '../app/rules.ts'
import { now } from '../app/time.ts'
import { Button, Page, Stage } from '../ui/kit.tsx'
import { currentPlace, go, turn } from '../ui/route.ts'
import { biscuit } from '../world/stage.ts'

/** After some days away: no count of them, no pile, no questions. */
export function Welcome() {
  useEffect(() => {
    const t = setTimeout(() => void biscuit('hop'), 700)
    return () => clearTimeout(t)
  }, [])
  const on = (tiny: boolean) => {
    const first = r.firstOpen(get(), now())
    if (tiny) go(first ? 'start' : 'task', first ? `${first.id}~tiny` : 'new')
    else if (currentPlace().name === 'today') turn(1)
    else go('today')
    set((s) => ({ ...s, back: false }))
  }
  return (
    <Page scene="welcome" title="Good to see you" sub="No overdue pile. Nothing to explain." biscuit={{ mood: 'happy' }}>
      <Stage />
      <Button onClick={() => on(true)}>Try one tiny step</Button>
      <Button look="paper" className="gap-12" onClick={() => on(false)}>
        Just look at today
      </Button>
    </Page>
  )
}
