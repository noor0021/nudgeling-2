import { Page, To } from '../ui/kit.tsx'
import { Tip } from '../ui/Bubble.tsx'
import { go } from '../ui/route.ts'
import { useApp } from '../app/store.ts'
import { firstOpen, has, plural } from '../app/rules.ts'
import { TOOLS } from '../app/tools.ts'
import { now } from '../app/time.ts'

export function Tools() {
  const s = useApp((x) => x)
  const first = firstOpen(s, now())?.id
  const tiles = TOOLS.filter((t) => has(s, t.id))
  const gone = TOOLS.length - tiles.length
  return (
    <Page scene="tools" cards root title="Toolbox" sub="Pick what helps right now.">
      <div className="tiles">
        {tiles.map((t) => (
          <To key={t.id} name={t.id === 'tiny' ? (first ? 'start' : 'task') : t.id} arg={t.id === 'tiny' ? (first ? `${first}~tiny` : 'new') : null} className={`tile pressable tile-${t.tile}`}>
            <b className="fraunces">{t.name}</b>
            <span className="note">{t.id === 'focus' ? t.sub.replace('25', String(s.round)) : t.sub}</span>
          </To>
        ))}
        <To name="safe" className="tile pressable tile-paper">
          <b className="fraunces">Safe Corner</b>
          <span className="note">Write it out</span>
        </To>
        <div className="tile-dog" data-stage />
      </div>
      <Tip id="tools">Nothing here is homework. Take one thing that helps, or none.</Tip>
      {gone > 0 && (
        <button type="button" className="resting note" onClick={() => go('settings', 'toolbox')}>
          {plural(gone, 'tool is', 'tools are')} put away.
        </button>
      )}
      <div className="stage land" data-land />
    </Page>
  )
}
