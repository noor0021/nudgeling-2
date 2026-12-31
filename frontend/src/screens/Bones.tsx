import { useRef, useState } from 'react'
import { isWinter } from '../app/state.ts'
import { set, useApp } from '../app/store.ts'
import { KENNEL, plural } from '../app/rules.ts'
import { GIFTS, nextGift, type Gift } from '../app/gifts.ts'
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
    <Page scene="bones" cards title="Biscuit’s collection" sub="Every bone is a time you started.">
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

/** Things to wear come with the bones and are never taken away. What is still to come can be tried on in the mirror. */
function Wardrobe({ onClose }: { onClose: () => void }) {
  const bones = useApp((s) => s.bones)
  const wears = useApp((s) => s.wears)
  const [tries, setTries] = useState<Gift | null>(null)
  /** he hops for everything somebody picks for him */
  const [glad, setGlad] = useState({ hops: 0, now: false })
  const calm = useRef(0)
  /** only what is still to come is just tried on */
  const trying = GIFTS.find((g) => g.id === tries && bones < g.at)
  const next = nextGift(bones)
  const pick = (id: Gift, mine: boolean) => {
    if (mine) set((s) => ({ ...s, wears: s.wears === id && !trying ? null : id }))
    setTries(mine || tries === id ? null : id)
    setGlad((x) => ({ hops: x.hops + 1, now: true }))
    clearTimeout(calm.current)
    calm.current = window.setTimeout(() => setGlad((x) => ({ ...x, now: false })), 1200)
  }
  const winter = useApp(isWinter)
  return (
    <Sheet title="Biscuit’s wardrobe" onClose={onClose}>
      <div className="mirror-top">
        <div className="mirror">
          <Biscuit key={glad.hops} className={glad.now ? 'hops' : ''} size={158} wears={trying?.id ?? wears} mood={glad.now ? 'joy' : 'happy'} />
        </div>
      </div>
      <p className="note center" role="status">
        {trying ? `Just trying it on. Yours in ${plural(trying.at - bones, 'more bone')}.` : next ? `${plural(next.at - bones, 'more bone')} until the ${next.name.toLowerCase()}.` : 'He has everything a puppy could wish for.'}
      </p>
      {winter && <p className="note center">Out in the snow he wears his warm cap and his muffler.</p>}
      <ul className="wear">
        {GIFTS.map((g) => {
          const mine = bones >= g.at
          const on = (trying?.id ?? wears) === g.id
          return (
            <li key={g.id}>
              <button type="button" className="card pressable" data-later={!mine || undefined} aria-pressed={on} onClick={() => pick(g.id, mine)}>
                <Biscuit size={76} wears={g.id} mood={mine ? 'happy' : 'calm'} />
                <b>{g.name}</b>
                <span className="note">{!mine ? `At ${plural(g.at, 'bone')}` : on ? 'Wearing it' : 'Put it on'}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </Sheet>
  )
}
