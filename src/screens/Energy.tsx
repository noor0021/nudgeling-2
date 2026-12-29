import { useState } from 'react'
import { get, set } from '../app/store.ts'
import { chooseEnergy } from '../app/rules.ts'
import type { Level } from '../app/state.ts'
import { now } from '../app/time.ts'
import { Page, Stage } from '../ui/kit.tsx'
import { currentPlace, go, turn } from '../ui/route.ts'
import type { Mood } from '../world/Biscuit.tsx'

const CHOICES: { level: Level; name: string; hint: string; tile: string; mood: Mood }[] = [
  { level: 'low', name: 'Low', hint: '1–3 tiny steps', tile: 'lavender', mood: 'sleepy' },
  { level: 'okay', name: 'Okay', hint: 'A comfy day', tile: 'yellow', mood: 'happy' },
  { level: 'high', name: 'High', hint: 'Ready for more', tile: 'pink', mood: 'joy' },
]

/** Asked once a day. Biscuit feels along with whatever you are about to choose. */
export function Energy() {
  const [near, setNear] = useState<Mood>('happy')
  const choose = (level: Level) => {
    if (currentPlace().name === 'today') turn(1)
    set((s) => chooseEnergy(s, now(), level))
    go('today', null, { replace: true, way: 1 })
  }
  return (
    <Page scene="energy" nav={false} cards title={<>How’s your energy today?</>} name="Your energy" sub="Biscuit is happy with any answer." biscuit={{ mood: near }}>
      <Stage />
      <div className="levels" onPointerLeave={() => setNear('happy')}>
        {CHOICES.map((c) => (
          <button key={c.level} type="button" className={`level card tile-${c.tile}`} onClick={() => choose(c.level)} onPointerEnter={(e) => e.pointerType === 'mouse' && setNear(c.mood)} onPointerDown={() => setNear(c.mood)} onFocus={() => setNear(c.mood)} aria-current={get().energy?.level === c.level && get().energy?.day === get().seen ? 'true' : undefined}>
            <b className="fraunces">{c.name}</b>
            <span className="note">{c.hint}</span>
          </button>
        ))}
      </div>
    </Page>
  )
}
