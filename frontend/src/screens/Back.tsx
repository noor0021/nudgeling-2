import type { CSSProperties } from 'react'
import { useApp } from '../app/store.ts'
import * as r from '../app/rules.ts'
import { reason, type Why } from '../app/stuck.ts'
import { dayOf, daysBetween, now, weekday } from '../app/time.ts'
import { Button, Page, Stage } from '../ui/kit.tsx'
import { go } from '../ui/route.ts'
import { BLUE, GREEN, LILAC, ROSE, SUN } from '../world/Pile.tsx'

const SPINES = [LILAC, ROSE, BLUE, GREEN, SUN]
const sum = (all: number[]) => all.reduce((n, x) => n + x, 0)

/** The last seven days, only what happened. A quiet day is simply not mentioned. */
export function Back() {
  const s = useApp((x) => x)
  const t = now()
  const today = dayOf(t)
  const w = r.week(s, t)
  const sizes = r.lately(s, t)
  const best = (Object.entries(s.helped) as [Why, number][]).sort((a, b) => b[1] - a[1])[0]
  const name = (d: string) => {
    const n = daysBetween(d, today)
    return n === 0 ? 'Today' : n === 1 ? 'Yesterday' : weekday(d)
  }
  return (
    <Page scene="bones" cards title="Looking back" sub="Only what happened. No gaps, no grades.">
      {w.days.length === 0 ? (
        <section className="which card">
          <h2>A fresh page</h2>
          <p>Your first start will show up here.</p>
        </section>
      ) : (
        <>
          <section className="week card">
            <p>
              <b className="fraunces">{w.starts}</b> {w.starts === 1 ? 'start' : 'starts'}
              {w.done > 0 && `, ${r.plural(w.done, 'thing')} finished`}
              {w.minutes > 0 && `, ${r.plural(w.minutes, 'minute')} with Biscuit`}
            </p>
            {best && <p className="week-best">What helped most when you were stuck: {reason(best[0])?.helped}.</p>}
          </section>
          {sizes.length > 0 && (
            <section className="sizes card">
              <h2>{sum(sizes.map((x) => x.now)) < sum(sizes.map((x) => x.looked)) ? 'It looked bigger than it was' : 'How big it looked'}</h2>
              <ul>
                {sizes.map((x) => (
                  <li key={x.id}>
                    <b>{x.title}</b>
                    <span className="sizes-row" role="img" aria-label={`It looked like ${r.plural(x.looked, 'book')}. After starting it was ${x.now}.`}>
                      {Array.from({ length: Math.max(x.looked, x.now) }, (_, i) => (
                        <i key={i} data-air={i >= x.now || undefined} style={{ '--c': SPINES[i % SPINES.length] } as CSSProperties} />
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
              {sizes.some((x) => x.now < x.looked) && <p className="note">The dashed books were gone once you had started.</p>}
            </section>
          )}
          <ul className="days">
            {w.days.map((d) => (
              <li key={d.day}>
                <b>{name(d.day)}</b>
                <span>{d.log.things.length ? d.log.things.join(', ') : `${r.plural(d.log.minutes, 'minute')} of focus`}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {w.days.length === 0 && (
        <Button className="gap-12" onClick={() => go('today')}>
          Find something tiny
        </Button>
      )}
      <Stage at="under">
        <i className="grass" />
      </Stage>
    </Page>
  )
}
