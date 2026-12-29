import { useEffect, useLayoutEffect } from 'react'
import { beforeLeaving, currentPlace, direction, go, href, usePlace, type Route } from './ui/route.ts'
import { leaveGhost } from './ui/motion.ts'
import { hold, hush, release, say, useToast } from './ui/toast.ts'
import { chime } from './ui/sounds.ts'
import { DEMO, get, newDay, onTimeUp, useApp } from './app/store.ts'
import { energyToday, isRunning } from './app/rules.ts'
import { now } from './app/time.ts'
import { biscuit } from './world/stage.ts'
import { World } from './world/World.tsx'
import { Landing } from './screens/Landing.tsx'
import { Hello } from './screens/Hello.tsx'
import { Energy } from './screens/Energy.tsx'
import { Today } from './screens/Today.tsx'
import { Task } from './screens/Task.tsx'
import { Start } from './screens/Start.tsx'
import { Stuck } from './screens/Stuck.tsx'
import { Empty } from './screens/Empty.tsx'
import { Bones } from './screens/Bones.tsx'
import { Safe } from './screens/Safe.tsx'
import { Tools } from './screens/Tools.tsx'
import { Music } from './screens/Music.tsx'
import { Focus } from './screens/Focus.tsx'
import { Buddy, Join } from './screens/Buddy.tsx'
import { Pick } from './screens/Pick.tsx'
import { Dump } from './screens/Dump.tsx'
import { Habits } from './screens/Habits.tsx'
import { Welcome } from './screens/Welcome.tsx'
import { Back } from './screens/Back.tsx'
import { Settings } from './screens/Settings.tsx'
import { Care } from './screens/Care.tsx'
import { AskFirst } from './screens/Ai.tsx'
import { DemoBar } from './screens/DemoBar.tsx'

const SCREENS: Record<Route, (p: { arg: string | null }) => React.ReactNode> = {
  door: Landing, hello: Hello, energy: Energy, today: Today, task: Task, start: Start, stuck: Stuck, empty: Empty, bones: Bones, safe: Safe,
  tools: Tools, music: Music, focus: Focus, buddy: Buddy, pick: Pick, dump: Dump, habits: Habits, welcome: Welcome, back: Back, settings: Settings, join: Join,
}

const TABS: { name: Route; label: string; also: Route[] }[] = [
  { name: 'today', label: 'Today', also: ['empty'] },
  { name: 'tools', label: 'Tools', also: ['music', 'focus', 'buddy', 'pick', 'dump', 'habits', 'welcome', 'settings'] },
  { name: 'bones', label: 'Bones', also: ['back'] },
  { name: 'safe', label: 'Safe', also: [] },
]

export function App() {
  const place = usePlace()
  const asked = useApp((s) => energyToday(s, now()) !== null)
  const back = useApp((s) => s.back)
  // The day begins with one question, and after some days away with a hello.
  const name: Route = place.name === 'today' ? (back ? 'welcome' : asked ? 'today' : 'energy') : place.name
  const key = `${name}/${(place.arg ?? '').split('~')[0]}`
  const Screen = SCREENS[name]

  useEffect(() => {
    // Someone comes back to an open tab on another day. Two running minutes are never cut short.
    const look = () => !document.hidden && !(get().start && isRunning(get().timer)) && newDay()
    document.addEventListener('visibilitychange', look)
    const bell = onTimeUp((t) => {
      if (now() - (t.endsAt ?? 0) > 60_000) return
      if (get().sounds) void chime()
      void biscuit('hop')
      if (t.kind === 'focus') say('25 minutes. Stretch a little.')
      if (t.kind === 'break') say('Break’s over, whenever you’re ready.')
      if (t.kind === 'buddy') say('Time. That was good work, you two.')
      if (t.kind === 'start' && currentPlace().name !== 'start') say('Two minutes are done. You started.')
    })
    return () => {
      document.removeEventListener('visibilitychange', look)
      bell()
    }
  }, [])

  useEffect(() => beforeLeaving((way) => leaveGhost(document.querySelector<HTMLElement>('.screen:not(.ghost)'), way)), [])

  // A new screen starts at its top, and screen readers start at its title.
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
    document.querySelector<HTMLElement>('.screen:not(.ghost)')?.setAttribute('data-way', String(direction()))
    if (direction() !== 0) document.querySelector<HTMLElement>('.screen:not(.ghost) h1')?.focus({ preventScroll: true })
  }, [key])

  return (
    <div className="app" data-demo={DEMO || undefined}>
      <Screen key={key} arg={place.arg} />
      <Nav at={name} />
      <Toasts />
      <World />
      <Care />
      <AskFirst />
      {DEMO && <DemoBar />}
    </div>
  )
}

function Nav({ at }: { at: Route }) {
  const on = TABS.findIndex((t) => t.name === at || t.also.includes(at))
  const off = on < 0 || undefined
  return (
    <>
      <a
        className="brand"
        href="#/"
        data-off={off}
        onClick={(e) => {
          e.preventDefault()
          go('today')
        }}
      >
        Nudgeling
      </a>
      <nav className="nav" data-off={off} aria-label="Main">
        <i style={{ transform: `translateX(${Math.max(0, on) * 100}%)` }} aria-hidden="true" />
        {TABS.map((t, i) => (
          <a
            key={t.name}
            href={href(t.name)}
            aria-current={currentPlace().name === t.name ? 'page' : undefined}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey) return
              e.preventDefault()
              go(t.name, null, { way: Math.sign(i - on) || -1 })
            }}
          >
            {t.label}
          </a>
        ))}
      </nav>
    </>
  )
}

function Toasts() {
  const t = useToast()
  return (
    <div className="toasts" role="status" aria-live="polite">
      {t && (
        <div key={t.id} className="toast" onPointerEnter={hold} onPointerLeave={release} onFocus={hold} onBlur={release}>
          <span>{t.text}</span>
          {t.undo ? (
            <button type="button" onClick={t.undo}>
              Undo
            </button>
          ) : (
            <button type="button" className="sr" onClick={hush}>
              Close
            </button>
          )}
        </div>
      )}
    </div>
  )
}
