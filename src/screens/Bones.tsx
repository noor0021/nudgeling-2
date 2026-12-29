import { useState } from 'react'
import { set, useApp } from '../app/store.ts'
import { KENNEL, plural } from '../app/rules.ts'
import { GIFTS, earned, nextGift } from '../app/gifts.ts'
import { Button, Page, Sheet, Stage } from '../ui/kit.tsx'
import { Tip } from '../ui/Bubble.tsx'
import { go } from '../ui/route.ts'
import { Biscuit, Bone } from '../world/Biscuit.tsx'

/** Every start is a bone, and bones never go away. Each kennel holds twelve. */
export function Bones() {
  const bones = useApp((s) => s.bones)
  const told = useApp((s) => !s.hints || s.tips.includes('bones'))
  const [dressing, setDressing] = useState(false)
  const kennels = Math.floor(bones / KENNEL)
  const inside = bones % KENNEL
  const toGo = KENNEL - inside
  return (
    <Page scene="bones" cards root title="Biscuit’s collection" sub="Every bone is a time you started.">
      <section className="box card">
        <p className="box-count">
          <b className="fraunces">{inside}</b> <span>of {KENNEL} bones</span>
          {kennels > 0 && <span className="box-kennels">{plural(kennels, 'full kennel')}</span>}
        </p>
        <div className="bar" aria-hidden="true">
          <i style={{ transform: `scaleX(${inside / KENNEL})` }} />
        </div>
        <ul className="slots" aria-hidden="true">
          {Array.from({ length: KENNEL }, (_, i) => (
            <li key={i} data-full={i < inside || undefined} style={{ '--i': i } as React.CSSProperties}>
              <Bone size={46.4} turn={-17} dashed={i >= inside} />
            </li>
          ))}
        </ul>
      </section>
      {told ? (
        <p className="box-line">{toGo === KENNEL && bones > 0 ? 'A new kennel. All your bones are safe.' : `${toGo} more for a new kennel. Saved bones stay.`}</p>
      ) : (
        <Tip id="bones">I bring you a bone for starting, not for finishing. One for each task, each day.</Tip>
      )}
      <Stage at="under">
        <div className="chips">
          <Button look="chip" onClick={() => setDressing(true)}>
            Dress up
          </Button>
          <Button look="chip" onClick={() => go('back')}>
            Looking back
          </Button>
        </div>
      </Stage>
      {dressing && <Wardrobe onClose={() => setDressing(false)} />}
    </Page>
  )
}

/** Things to wear come with the bones and are never taken away. */
function Wardrobe({ onClose }: { onClose: () => void }) {
  const bones = useApp((s) => s.bones)
  const wears = useApp((s) => s.wears)
  const [glad, setGlad] = useState(false)
  const next = nextGift(bones)
  const has = earned(bones)
  return (
    <Sheet title="Biscuit’s wardrobe" onClose={onClose}>
      <div className="mirror">
        <Biscuit size={168} wears={wears} mood={glad ? 'joy' : 'happy'} />
      </div>
      <p className="note center">{next ? `${plural(next.at - bones, 'more bone')} until the ${next.name.toLowerCase()}.` : 'He has everything a puppy could wish for.'}</p>
      <ul className="wear">
        {GIFTS.map((g) => {
          const mine = has.includes(g)
          const on = wears === g.id
          return (
            <li key={g.id}>
              <button
                type="button"
                className="card pressable"
                disabled={!mine}
                aria-pressed={on}
                onClick={() => {
                  set((s) => ({ ...s, wears: on ? null : g.id }))
                  setGlad(true)
                  setTimeout(() => setGlad(false), 1200)
                }}
              >
                <Biscuit size={66} wears={g.id} mood={mine ? 'happy' : 'calm'} />
                <b>{g.name}</b>
                <span className="note">{on ? 'Wearing it' : mine ? 'Put it on' : `At ${g.at} bones`}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </Sheet>
  )
}
