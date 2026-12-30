import { BREATHS } from '../app/breaths.ts'
import { Page, Stage } from '../ui/kit.tsx'
import { openCare } from './Care.tsx'

/** Four ways to breathe. Each opens over the page, with Biscuit and nothing else (Care.tsx). */
export function Breathe() {
  return (
    <Page scene="breathe" cards title="Breathe" sub="Pick one. Biscuit breathes along." biscuit={{ mood: 'calm' }}>
      <ul className="habits breaths">
        {BREATHS.map((b) => (
          <li key={b.id}>
            <button type="button" className={`habit breath card pressable tile-${b.tile}`} onClick={() => openCare('breathe', undefined, false, b.id)}>
              <b className="fraunces">{b.name}</b>
              <span className="note">{b.when}</span>
            </button>
          </li>
        ))}
      </ul>
      <Stage />
    </Page>
  )
}
