import { useEffect, useLayoutEffect } from 'react'
import { back, beforeLeaving, currentPlace, direction, go, href, lastPage, usePlace, useSide, type Route } from './ui/route.ts'
import { Arrow } from './ui/kit.tsx'
import { leaveGhost } from './ui/motion.ts'
import { useView } from './ui/tour.ts'
import { say } from './ui/toast.ts'
import { Toasts } from './ui/Toasts.tsx'
import { chime } from './ui/sounds.ts'
import { notify } from './ui/notify.ts'
import { DEMO, get, newDay, onTimeUp, useApp } from './app/store.ts'
import { energyToday, isRunning, plural } from './app/rules.ts'
import { now } from './app/time.ts'
import type { ToolId } from './app/tools.ts'
import { biscuit } from './world/stage.ts'
import { World } from './world/World.tsx'
import { BonePath } from './world/Biscuit.tsx'
import { Landing } from './screens/Landing.tsx'
import { Enter } from './screens/Enter.tsx'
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
import { Get } from './screens/Get.tsx'
import { Pick } from './screens/Pick.tsx'
import { Dump } from './screens/Dump.tsx'
import { Habits } from './screens/Habits.tsx'
import { Breathe } from './screens/Breathe.tsx'
import { Welcome } from './screens/Welcome.tsx'
import { Back } from './screens/Back.tsx'
import { Side } from './screens/Side.tsx'
import { Care } from './screens/Care.tsx'
import { AskFirst } from './screens/Ai.tsx'
import { DemoBar } from './screens/DemoBar.tsx'
import { Tour } from './screens/Tour.tsx'

const SCREENS: Record<Route, (p: { arg: string | null }) => React.ReactNode> = {
  door: Landing, enter: Enter, hello: Hello, energy: Energy, today: Today, task: Task, start: Start, stuck: Stuck, empty: Empty, bones: Bones, safe: Safe,
  tools: Tools, music: Music, focus: Focus, buddy: Buddy, pick: Pick, dump: Dump, habits: Habits, breathe: Breathe, welcome: Welcome, back: Back, join: Join, get: Get,
}

const TABS: { name: Route; label: string; also: Route[] }[] = [
  { name: 'today', label: 'Today', also: ['empty'] },
  { name: 'tools', label: 'Tools', also: ['music', 'focus', 'buddy', 'pick', 'dump', 'habits', 'breathe', 'welcome'] },
  { name: 'bones', label: 'Bones', also: ['back'] },
  { name: 'safe', label: 'Safe', also: [] },
]

export function App() {
  const place = usePlace()
  const side = useSide()
  const asked = useApp((s) => !s.asks || energyToday(s, now()) !== null)
  const returned = useApp((s) => s.back)
  const away = useApp((s) => s.away)
  // While Biscuit shows somebody around, he turns the pages, and nothing in them can be touched.
  const around = place.name === 'hello' && place.arg === 'around'
  const view = useView()
  const shown = around ? view : null
  // The day begins with one question, and after some days away with a hello. A tool that was put away has no screen.
  const name: Route = shown ? shown.on : place.name === 'today' ? (returned ? 'welcome' : asked ? 'today' : 'energy') : away.includes(place.name as ToolId) ? 'tools' : place.name
  const arg = shown ? shown.arg : place.arg
  const key = `${name}/${(arg ?? '').split('~')[0]}`
  const Screen = SCREENS[name]

  useEffect(() => {
    // Someone comes back to an open tab on another day. Two running minutes are never cut short.
    const look = () => !document.hidden && !(get().start && isRunning(get().timer)) && newDay()
    document.addEventListener('visibilitychange', look)
    const bell = onTimeUp((t) => {
      // In a tab nobody looks at, browsers let a page look at the clock only once a minute.
      if (now() - (t.endsAt ?? 0) > 90_000) return
      const { sounds, tells } = get()
      const words = {
        start: 'Two minutes are done. You started.',
        focus: `${plural(t.minutes, 'minute')}. Stretch a little.`,
        break: 'Break’s over, whenever you’re ready.',
        buddy: 'Time. That was good work, you two.',
      }[t.kind]
      if (sounds) void chime()
      if (tells && document.hidden) void notify(words, !sounds)
      void biscuit('hop')
      if (t.kind !== 'start' || currentPlace().name !== 'start') say(words)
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
  }, [key, around])

  return (
    <>
      <div className="app" data-demo={(DEMO && !around) || undefined} data-tour={around ? (shown?.tabs ? 'tabs' : '') : undefined} inert={around}>
        {(shown || !around) && <Screen key={key} arg={arg} />}
        <Nav at={name} page={key} />
        {!side && !around && <Toasts />}
        <World />
        <Side tour={shown?.side} />
        <Care />
        <AskFirst />
        {DEMO && !around && <DemoBar />}
      </div>
      {around && <Tour />}
    </>
  )
}

/** Their first button leads on, and there is nothing to go back to. */
const FIRST: Route[] = ['door', 'enter', 'hello', 'join', 'get']

function Nav({ at, page }: { at: Route; page: string }) {
  const on = TABS.findIndex((t) => t.name === at || t.also.includes(at))
  const off = on < 0 || undefined
  const behind = useApp((s) => lastPage(s) > 0)
  // A tool that somebody opened by its address belongs to the Toolbox.
  const home = TABS.find((t) => t.also.includes(at))?.name ?? (at === 'start' ? 'today' : null)
  return (
    <>
      <div className="arrow" data-off={FIRST.includes(at) || !(behind || home) || undefined}>
        {/* On each page it is another button: the second half of a double tap does not go back twice. */}
        <button key={page} type="button" aria-label="Back" onClick={() => back(home ?? 'today')}>
          <Arrow />
        </button>
      </div>
      <button type="button" className="menu" data-off={off} data-root={TABS.some((t) => t.name === at) || undefined} aria-label="Settings" aria-haspopup="dialog" onClick={() => go('settings')}>
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
          <path d="M3 4.5H21M3 19.5H14" />
          <g transform="translate(12 12) scale(.36)">
            <BonePath />
          </g>
        </svg>
      </button>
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
