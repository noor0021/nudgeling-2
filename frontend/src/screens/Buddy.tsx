import { useMemo, useState } from 'react'
import { get, set, useApp, useNow } from '../app/store.ts'
import * as r from '../app/rules.ts'
import { clockFace, now } from '../app/time.ts'
import { LENGTHS, fromCode, linkTo, wholeSecond, type Seat } from '../app/together.ts'
import { qr } from '../app/qr.ts'
import { Button, Choices, Page, Sheet, Stage } from '../ui/kit.tsx'
import { Minutes, Typed } from '../ui/Minutes.tsx'
import { say } from '../ui/toast.ts'
import { unlock } from '../ui/sounds.ts'
import { go } from '../ui/route.ts'

/** Biscuit works beside you. With a friend, two puppies sit at one long desk. */
export function Buddy() {
  const timer = useApp((s) => (s.timer?.kind === 'buddy' ? s.timer : null))
  const seat = useApp((s) => s.seat)
  const round = useApp((s) => s.round)
  const running = r.isRunning(timer)
  const t = useNow(running)
  const left = timer ? r.leftOf(timer, t) : round * 60_000
  const [inviting, setInviting] = useState(false)
  const pick = (n: number) => set((s) => ({ ...s, round: n }))

  const main = () => {
    unlock()
    const at = now()
    set((s) => (!timer ? r.startTimer(s, at, 'buddy', s.round) : running ? r.pauseTimer(s, at) : r.resumeTimer(s, at)))
  }
  return (
    <Page
      scene="buddy"
      title="Study buddy"
      name={timer ? `${clockFace(left)} together` : 'Study buddy'}
      sub={seat ? 'Two puppies, one clock. Start wherever you are.' : 'You work, Biscuit works beside you.'}
      biscuit={{ pose: 'desk', mood: running ? 'calm' : 'happy', friend: seat ? { wears: seat.hat } : null }}
      className={seat ? 'with-friend' : ''}
      action={
        <button type="button" className="head-action" onClick={() => setInviting(true)}>
          {seat ? 'Show code' : 'Invite'}
        </button>
      }
    >
      <Minutes className="desk-clock" value={round} onPick={pick} off={timer !== null}>
        <div className="clock card" role="timer" aria-label={`${clockFace(left)} left`} data-long={(timer?.minutes ?? round) >= 100 || undefined}>
          {timer ? (
            <span className="fraunces">{clockFace(left)}</span>
          ) : (
            <Typed value={round} face={clockFace(left)} onPick={pick}>
              <span className="fraunces">{clockFace(left)}</span>
            </Typed>
          )}
        </div>
      </Minutes>
      <Stage />
      {seat && running ? (
        <Button look="paper" onClick={() => set(r.clearTimer)}>
          Leave the desk
        </Button>
      ) : (
        <div className="desk-do">
          <Button onClick={main}>{!timer ? 'Study together' : running ? 'Pause' : 'Go on'}</Button>
          <Button look="paper" className="btn-small" onClick={() => set(r.clearTimer)}>
            Reset
          </Button>
        </div>
      )}
      {inviting && <Invite seat={seat} onClose={() => setInviting(false)} />}
    </Page>
  )
}

const home = () => `${location.origin}${location.pathname}`

function Invite({ seat, onClose }: { seat: Seat | null; onClose: () => void }) {
  const [minutes, setMinutes] = useState<number>(useApp((s) => s.round))
  const wears = useApp((s) => s.wears)
  const start = () => {
    unlock()
    // Real time, not the demo's: both phones have to agree on it.
    const endsAt = wholeSecond(Date.now() + minutes * 60_000)
    set((s) => r.sitDown(s, now(), { endsAt: endsAt + (now() - Date.now()), minutes, hat: wears }))
  }
  return (
    <Sheet title={seat ? 'Your friend scans this' : 'Start with a friend'} onClose={onClose}>
      {seat ? (
        <Code seat={seat} />
      ) : (
        <>
          <p className="note">Pick how long. Then your friend scans a code or opens a link, and both clocks end at the same second. No account, nothing to install.</p>
          <Minutes className="gap-m" value={minutes} onPick={setMinutes}>
            <Typed value={minutes} face={`${minutes} min`} onPick={setMinutes}>
              <span className="fraunces">{minutes}</span> min
            </Typed>
          </Minutes>
          <Choices className="gap-12" label="How long" options={LENGTHS.map((n) => ({ name: `${n} min`, value: n }))} value={minutes} onPick={setMinutes} />
          <Button className="gap-m" onClick={start}>
            Start {r.plural(minutes, 'minute')}
          </Button>
        </>
      )}
    </Sheet>
  )
}

function Code({ seat }: { seat: Seat }) {
  // What is shared is the real moment it ends, without the demo's jump in time.
  const link = useMemo(() => linkTo({ ...seat, endsAt: seat.endsAt - (now() - Date.now()), hat: get().wears }, home()), [seat])
  const dots = useMemo(() => qr(link), [link])
  const size = dots.length + 8
  const path = dots.flatMap((row, y) => row.flatMap((on, x) => (on ? [`M${x + 4} ${y + 4}h1v1h-1z`] : []))).join('')
  const share = async () => {
    const text = `${r.plural(seat.minutes, 'minute')}, together? Open this and start with me.`
    if (navigator.share) {
      try {
        return await navigator.share({ title: 'Nudgeling', text, url: link })
      } catch (e) {
        if ((e as Error).name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(link)
      say('Link copied')
    } catch {
      say('Copying didn’t work here. The code does.')
    }
  }
  return (
    <>
      <div className="code">
        <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Code to scan with a phone camera" shapeRendering="crispEdges">
          <path fill="#fff" d={`M0 0h${size}v${size}H0z`} />
          <path fill="#3d405b" d={path} />
        </svg>
      </div>
      <p className="note center">Nobody can see who joined, not even you. Say hi to each other.</p>
      <Button className="gap-m" onClick={() => void share()}>
        Send the link
      </Button>
    </>
  )
}

/** Opened from a friend's link: what it says, before anything starts. */
export function Join({ arg }: { arg: string | null }) {
  const seat = useMemo(() => fromCode(arg ?? ''), [arg])
  const over = !seat || seat.endsAt <= Date.now()
  const t = useNow(!over)
  const left = seat ? seat.endsAt - (t - (now() - Date.now())) : 0
  const sit = () => {
    if (!seat) return
    unlock()
    const shifted = { ...seat, endsAt: seat.endsAt + (now() - Date.now()) }
    set((s) => ({ ...r.sitDown(s, now(), shifted), met: true }))
    go('buddy', null, { replace: true, way: 1 })
  }
  const again = () => {
    set((s) => r.takeOut(s, 'buddy'))
    go('buddy', null, { replace: true })
  }
  return (
    <Page scene="buddy" nav={false} title={over ? 'That one is over' : 'A friend saved you a seat'} name="Together" sub={over ? 'The desk is free again. Start a new one any time.' : 'Same clock, wherever you are. Bring your thing.'} biscuit={{ pose: 'desk', mood: 'happy', friend: over ? null : { wears: seat?.hat ?? null } }}>
      {!over && (
        <p className="clock card" role="timer" data-long={seat.minutes >= 100 || undefined}>
          <span className="fraunces">{clockFace(left)}</span>
        </p>
      )}
      <Stage />
      {over ? (
        <Button onClick={again}>Start a new one</Button>
      ) : (
        <Button onClick={sit}>Sit down with them</Button>
      )}
      <Button look="paper" className="btn-small gap-12" onClick={() => go('door', null, { replace: true })}>
        {over ? 'Just look around' : 'Not now'}
      </Button>
    </Page>
  )
}
