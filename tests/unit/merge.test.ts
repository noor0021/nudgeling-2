import assert from 'node:assert/strict'
import { test } from 'node:test'
import { join, merge, share, type Shared } from '../../frontend/src/app/merge.ts'
import { clean, fresh, habit, sample, task, type State } from '../../frontend/src/app/state.ts'
import * as r from '../../frontend/src/app/rules.ts'

const TODAY = '2026-12-30'
const start = (): Shared => share(sample(TODAY))
const change = (s: Shared, by: Partial<Shared>): Shared => ({ ...s, ...by })
const titles = (s: Shared) => s.tasks.map((x) => x.title)

test('the Safe Corner and what is going on right here never leave the device', () => {
  const s: State = { ...sample(TODAY), note: 'nobody reads this', tells: true, ahead: 5, back: true, timer: { kind: 'focus', minutes: 25, endsAt: 1, left: null }, seat: { endsAt: 1, minutes: 25, hat: null } }
  for (const k of ['note', 'timer', 'start', 'seat', 'tells', 'ahead', 'back']) assert.ok(k in s && !(k in share(s)), k)
  assert.ok(!JSON.stringify(share(s)).includes('nobody reads this'))
  // Everything else goes along: a new field has to be decided about in merge.ts.
  assert.deepEqual(Object.keys(share(s)).sort(), Object.keys(merge(null, share(s), share(fresh(TODAY)))).sort())
  assert.equal(Object.keys(s).length - Object.keys(share(s)).length, 7)
})

test('only one side changed: then it is exactly as there', () => {
  const base = start()
  const other = change(base, { bones: 9, tasks: [...base.tasks].reverse(), sky: 'night', tips: ['today'], days: {}, helped: {}, sizes: [], energy: null, away: ['pick'], wears: 'scarf' })
  assert.deepEqual(merge(base, other, base), other)
  assert.deepEqual(merge(base, base, other), other)
  assert.deepEqual(merge(base, other, other), other)
})

test('a task that was deleted on one device does not come back from the other', () => {
  const base = start()
  const [a, b, c, ...rest] = base.tasks
  const phone = change(base, { tasks: [a, c, ...rest] })
  const laptop = change(base, { tasks: [a, { ...b, at: 1 }, c, ...rest, task('New on the laptop')] })
  for (const m of [merge(base, phone, laptop), merge(base, laptop, phone)]) {
    assert.ok(!titles(m).includes(b.title))
    assert.equal(titles(m).at(-1), 'New on the laptop')
    assert.equal(m.tasks.length, base.tasks.length)
  }
})

test('one task, changed on both: every change counts', () => {
  const base = start()
  const [a, ...rest] = base.tasks
  const m = merge(base, change(base, { tasks: [{ ...a, done: TODAY }, ...rest] }), change(base, { tasks: [{ ...a, title: 'Read 3 pages', at: 2 }, ...rest] }))
  assert.deepEqual([m.tasks[0].done, m.tasks[0].title, m.tasks[0].at], [TODAY, 'Read 3 pages', 2])
})

test('how big things looked comes along from both, the newest first', () => {
  const base = start()
  const size = (id: string) => ({ id, task: '', title: id, day: TODAY, looked: 8, now: 3 })
  const m = merge(base, change(base, { sizes: [size('phone'), ...base.sizes] }), change(base, { sizes: [size('laptop'), ...base.sizes] }))
  assert.deepEqual(m.sizes.map((x) => x.title).slice(0, 3).sort(), ['Read 2 pages', 'laptop', 'phone'])
  assert.equal(m.sizes.length, base.sizes.length + 2)
  // The line about where they were belongs to the task, so it comes along with it.
  const [a, ...rest] = base.tasks
  assert.equal(merge(base, change(base, { tasks: [{ ...a, spot: 'page 3' }, ...rest] }), change(base, { tasks: [{ ...a, looks: 7 }, ...rest] })).tasks[0].spot, 'page 3')
})

test('new things from both keep their place', () => {
  const base = change(start(), { tasks: ['A', 'B', 'C'].map((x) => task(x, { id: x })) })
  const [A, B, C] = base.tasks
  const [X, Y, Z] = ['X', 'Y', 'Z'].map((x) => task(x, { id: x }))
  assert.deepEqual(titles(merge(base, change(base, { tasks: [A, X, B, C] }), change(base, { tasks: [Y, A, B, C, Z] }))), ['Y', 'A', 'X', 'B', 'C', 'Z'])
  // Put in another order here, and something new there.
  assert.deepEqual(titles(merge(base, change(base, { tasks: [C, A, B] }), change(base, { tasks: [A, B, Y, C] }))), ['C', 'A', 'B', 'Y'])
})

test('bones from both devices count, and the same start counts once', () => {
  const base = change(start(), { bones: 7, boned: { day: TODAY, ids: ['a'] } })
  const phone = change(base, { bones: 9, boned: { day: TODAY, ids: ['a', 'b', 'c'] } })
  const laptop = change(base, { bones: 9, boned: { day: TODAY, ids: ['a', 'c', 'd'] } })
  const m = merge(base, phone, laptop)
  assert.equal(m.bones, 10, 'b, c and d')
  assert.deepEqual([...m.boned.ids].sort(), ['a', 'b', 'c', 'd'])
})

test('two devices that never met: everything of both stays, with the settings of the account', () => {
  const mine = change(share(fresh(TODAY)), { met: true, bones: 2, tasks: [task('From the phone')], sky: 'night', large: true, thoughts: [{ id: 'x', text: 'mine' }], days: { [TODAY]: { starts: 1, done: 1, minutes: 2, things: ['From the phone'] } } })
  const account = start()
  const m = merge(null, mine, account)
  assert.equal(m.bones, 9)
  assert.equal(m.tasks.length, 8)
  assert.equal(m.thoughts.length, 3)
  assert.equal(Object.keys(m.days).length, 4)
  assert.deepEqual([m.sky, m.large, m.met], ['outside', false, true])
  // A device with nothing on it changes nothing.
  assert.deepEqual(merge(null, share(fresh(TODAY)), account), account)
})

test('days are put together, and starting over empties both', () => {
  const base = start()
  const log = (starts: number, things: string[]) => ({ starts, done: 0, minutes: starts * 2, things })
  const b = change(base, { days: { [TODAY]: log(1, ['A']) } })
  const m = merge(b, change(b, { days: { [TODAY]: log(2, ['A', 'B']) } }), change(b, { days: { [TODAY]: log(3, ['A', 'C', 'C']) } }))
  assert.deepEqual(m.days[TODAY], { starts: 4, done: 0, minutes: 8, things: ['A', 'C', 'C', 'B'] })
  const empty = share(fresh(TODAY))
  const over = merge(base, empty, change(base, { bones: 8, sounds: false }))
  assert.deepEqual([over.tasks, over.habits, over.days, over.bones, over.met], [[], [], {}, 1, false])
})

test('a yes to an AI and whom it was for stay together', () => {
  const base = start()
  const m = merge(base, change(base, { ai: 'on', aiBy: 'groq' }), change(base, { ai: 'off', aiBy: null, sky: 'day' }))
  assert.deepEqual([m.ai, m.aiBy, m.sky], ['on', 'groq', 'day'])
  assert.deepEqual([merge(null, change(base, { ai: 'on', aiBy: 'groq' }), base).ai, merge(null, base, change(base, { ai: 'off' })).ai], ['on', 'off'])
})

test('that the AI was on once is known on every device, also after it was turned off', () => {
  const base = start()
  const tried = change(base, { ai: 'off', aiTried: true })
  assert.deepEqual([merge(base, tried, base), merge(base, base, tried), merge(null, tried, base), merge(null, base, tried)].map((s) => s.aiTried), [true, true, true, true])
  // Somebody had it on before this was remembered.
  assert.deepEqual([{ ai: 'on' }, { ai: 'off' }, { ai: 'off', aiTried: true }, { aiTried: 'yes' }].map((s) => clean(s, TODAY).aiTried), [true, false, true, false])
})

test('back in the app: a start whose task is gone ends, and nobody is greeted twice', () => {
  const base = start()
  const here: State = { ...sample(TODAY), ...base, back: true, note: 'mine', start: { task: base.tasks[0].id, step: 'x', day: TODAY, over: false, bone: true, why: null, looked: null, size: null }, timer: { kind: 'start', minutes: 2, endsAt: 1, left: null } }
  const without = change(base, { tasks: base.tasks.slice(1), seen: '2026-12-29' })
  const s = join(here, without, without, TODAY)
  assert.deepEqual([s.start, s.timer, s.back, s.note], [null, null, false, 'mine'])
  const long = change(base, { seen: '2026-12-20' })
  const still = join(here, long, long, TODAY)
  assert.deepEqual([still.start, still.timer, still.back], [here.start, here.timer, true])
})

test('whatever two devices do, in the end both have the same, and it is a good day', () => {
  let seed = 7
  const dice = (n: number) => ((seed = (seed * 1103515245 + 12345) % 2147483648), Math.floor((seed / 2147483648) * n))
  const act = (s: Shared): Shared => {
    const full = { ...fresh(TODAY), ...s }
    const some = s.tasks[dice(Math.max(1, s.tasks.length))]
    switch (dice(11)) {
      case 0: return change(s, { tasks: [...s.tasks, task(`T${dice(1000)}`)] })
      case 1: return change(s, { tasks: s.tasks.filter((x) => x !== some) })
      case 2: return change(s, { tasks: s.tasks.map((x) => (x === some ? { ...x, done: x.done ? null : TODAY } : x)) })
      case 3: return change(s, { bones: s.bones + 1, boned: { day: TODAY, ids: [...new Set([...s.boned.ids, some?.id ?? 'x'])] } })
      case 4: return change(s, { habits: [...s.habits, habit(`H${dice(1000)}`)] })
      case 5: return change(s, { away: s.away.includes('pick') ? [] : ['pick'], sky: (['day', 'night', 'outside'] as const)[dice(3)] })
      case 6: return change(s, { tasks: [...s.tasks].sort(() => dice(3) - 1) })
      case 7: return share(r.park(full, [`P${dice(1000)}`]))
      case 8: return share(r.looksNow(r.begin(r.looksLike(full, some?.id ?? 'x', dice(10) + 1), 0, some?.id ?? 'x', 'y'), dice(10) + 1))
      case 9: return share(r.keepPlace(full, some?.id ?? 'x', `page ${dice(100)}`))
      default: return change(s, { thoughts: s.thoughts.slice(1), helped: { ...s.helped, big: (s.helped.big ?? 0) + 1 } })
    }
  }
  for (let round = 0; round < 400; round++) {
    // The account, and two devices that change something and then save, in turns, the way account.ts does it.
    let there = start()
    const devices = [0, 1].map(() => ({ day: there, base: there }))
    for (let k = 0; k < 6; k++) {
      const d = devices[dice(2)]
      for (let i = dice(4); i >= 0; i--) d.day = act(d.day)
      if (dice(3)) {
        const m = merge(d.base, d.day, there)
        d.day = d.base = there = m
      }
    }
    for (const d of [...devices, ...devices]) d.day = d.base = there = merge(d.base, d.day, there)
    assert.deepEqual(devices[0].day, devices[1].day)
    assert.deepEqual(share(clean(there, TODAY)), there)
    assert.equal(new Set(there.tasks.map((x) => x.id)).size, there.tasks.length)
  }
})
