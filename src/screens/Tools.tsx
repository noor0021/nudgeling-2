import { Page, To } from '../ui/kit.tsx'
import { Tip } from '../ui/Bubble.tsx'
import type { Route } from '../ui/route.ts'
import { useApp } from '../app/store.ts'
import { firstOpen } from '../app/rules.ts'
import { now } from '../app/time.ts'

export function Tools() {
  const first = useApp((s) => firstOpen(s, now())?.id)
  const tiles: { name: string; sub: string; tile: string; to: Route; arg?: string }[] = [
    { name: 'Music', sub: 'Feeling down?', tile: 'lavender', to: 'music' },
    { name: 'Focus timer', sub: '25 min, then rest', tile: 'pink', to: 'focus' },
    { name: 'Body double', sub: 'Study together', tile: 'mint', to: 'buddy' },
    { name: 'Pick for me', sub: 'Stuck choosing?', tile: 'yellow', to: 'pick' },
    { name: 'Brain dump', sub: 'Park a thought', tile: 'blue', to: 'dump' },
    { name: 'Habits', sub: 'No streak guilt', tile: 'paper', to: 'habits' },
    { name: 'Welcome back', sub: 'Restart gently', tile: 'pink', to: 'welcome' },
    { name: 'Make it tiny', sub: 'A 2-minute start', tile: 'lavender', to: first ? 'start' : 'task', arg: first ? `${first}~tiny` : 'new' },
    { name: 'Safe Corner', sub: 'Write it out', tile: 'paper', to: 'safe' },
  ]
  return (
    <Page scene="tools" cards title="Toolbox" sub="Pick what helps right now." action={<To name="settings" className="head-action">Settings</To>}>
      <div className="tiles">
        {tiles.map((t) => (
          <To key={t.name} name={t.to} arg={t.arg} className={`tile pressable tile-${t.tile}`}>
            <b className="fraunces">{t.name}</b>
            <span className="note">{t.sub}</span>
          </To>
        ))}
        <div className="tile-dog" data-stage />
      </div>
      <Tip id="tools">Nothing here is homework. Take one thing that helps, or none.</Tip>
      <div className="stage land" data-land />
    </Page>
  )
}
