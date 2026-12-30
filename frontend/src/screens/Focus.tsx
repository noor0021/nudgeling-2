import { useState } from 'react'
import { set, useApp, useNow } from '../app/store.ts'
import * as r from '../app/rules.ts'
import { clockFace, now } from '../app/time.ts'
import { Button, Page, Stage } from '../ui/kit.tsx'
import { Minutes, Typed } from '../ui/Minutes.tsx'
import { unlock } from '../ui/sounds.ts'

const AROUND = 2 * Math.PI * 128

export function Focus() {
  const timer = useApp((s) => (s.timer?.kind === 'focus' || s.timer?.kind === 'break' ? s.timer : null))
  const one = useApp((s) => r.firstOpen(s, now())?.title)
  const round = useApp((s) => s.round)
  const running = r.isRunning(timer)
  const t = useNow(running)
  const total = (timer?.minutes ?? round) * 60_000
  const left = timer ? r.leftOf(timer, t) : total
  const rest = timer?.kind === 'break'
  const pause = r.restAfter(round)
  const [typing, setTyping] = useState(false)
  const pick = (n: number) => set((s) => ({ ...s, round: n }))
  const main = () => {
    unlock()
    const at = now()
    set((s) => (!timer ? r.startTimer(s, at, 'focus', s.round) : running ? r.pauseTimer(s, at) : r.resumeTimer(s, at)))
  }
  const sub = rest ? 'Look out of the window. Drink something.' : one ? `One thing: ${one[0].toLowerCase()}${one.slice(1)}.` : 'One thing at a time.'
  return (
    <Page scene="focus" title={rest ? 'Little break' : 'Focus time'} name={timer ? `${clockFace(left)} ${rest ? 'break' : 'focus'}` : 'Focus time'} sub={sub} biscuit={running ? (rest ? { mood: 'joy' } : { pose: 'lie', mood: 'asleep' }) : { mood: 'happy' }}>
      <Minutes className="dial" value={round} onPick={pick} off={timer !== null}>
        <div className="ring" role="timer" aria-label={`${clockFace(left)} left`} data-long={(timer?.minutes ?? round) >= 100 || undefined}>
          <svg viewBox="0 0 270 270" aria-hidden="true">
            <circle className="ring-back" cx="135" cy="135" r="128" />
            <circle className="ring-go" cx="135" cy="135" r="128" strokeDasharray={AROUND} strokeDashoffset={-AROUND * (1 - left / total)} data-on={timer !== null || undefined} />
          </svg>
          {timer ? (
            <span className="fraunces">{clockFace(left)}</span>
          ) : (
            <Typed value={round} face={clockFace(left)} onPick={pick} onTyping={setTyping}>
              <span className="fraunces">{clockFace(left)}</span>
            </Typed>
          )}
        </div>
        {!timer && (
          <p className="note dial-note" aria-hidden="true">
            {typing ? 'minutes' : 'Tap to type'}
          </p>
        )}
      </Minutes>
      <Stage />
      <Button onClick={main}>{!timer ? 'Start' : running ? 'Pause' : 'Go on'}</Button>
      <div className="pair gap-12">
        <Button look="paper" className="btn-small" onClick={() => set(r.clearTimer)}>
          Reset
        </Button>
        <Button
          look="paper"
          className="btn-small"
          onClick={() => {
            unlock()
            set((s) => r.startTimer(s, now(), 'break', pause))
          }}
          aria-label={`Break ${pause} minutes`}
        >
          Break {pause}
        </Button>
      </div>
    </Page>
  )
}
