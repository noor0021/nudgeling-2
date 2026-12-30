import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as r from '../../frontend/src/app/rules.ts'
import { fresh, sample, task, type State } from '../../frontend/src/app/state.ts'
import { dayOf, daysBetween, plusDays } from '../../frontend/src/app/time.ts'

const T = new Date('2026-12-29T10:00:00').getTime()
const TODAY = '2026-12-29'
const MIN = 60_000
const day = () => sample(TODAY)

test('a day turns at four in the morning', () => {
  assert.equal(dayOf(new Date('2026-12-30T03:59:00').getTime()), '2026-12-29')
  assert.equal(dayOf(new Date('2026-12-30T04:00:00').getTime()), '2026-12-30')
  assert.equal(plusDays('2026-12-31', 1), '2027-01-01')
  assert.equal(daysBetween('2026-12-29', '2027-01-03'), 5)
})

test('low shows 3 tasks, okay 5, high 8, the rest is resting', () => {
  const s = day()
  for (const [level, shown, resting] of [['low', 3, 4], ['okay', 5, 2], ['high', 7, 0]] as const) {
    const { list, resting: rest } = r.todayList(r.chooseEnergy(s, T, level), T)
    assert.equal(list.length, shown)
    assert.equal(rest.length, resting)
  }
})

test('energy is only for today', () => {
  const s = r.chooseEnergy(day(), T, 'low')
  assert.equal(r.energyToday(s, T), 'low')
  assert.equal(r.energyToday(s, T + 24 * 60 * MIN), null)
})

test('starting gives one bone for each task and day', () => {
  let s = day()
  const id = s.tasks[0].id
  s = r.begin(s, T, id, 'Open it')
  assert.equal(s.bones, 8)
  assert.equal(s.start?.bone, true)
  assert.equal(r.leftOf(s.timer, T), 2 * MIN)
  s = r.stopHere(s)
  s = r.begin(s, T + MIN, id, 'Open it')
  assert.equal(s.bones, 8, 'no second bone today')
  assert.equal(s.start?.bone, false)
  s = r.begin(r.stopHere(s), T + 24 * 60 * MIN, id, 'Open it')
  assert.equal(s.bones, 9, 'a new day, a new bone')
})

test('two minutes run out, once, and are written down', () => {
  let s = r.begin(day(), T, day().tasks[0].id, 'x')
  const s0 = day()
  s = r.begin(s0, T, s0.tasks[0].id, 'Open it')
  assert.equal(r.timeUp(s, T + MIN).ended, null)
  const { state, ended } = r.timeUp(s, T + 2 * MIN)
  assert.equal(ended?.kind, 'start')
  assert.equal(state.start?.over, true)
  assert.equal(state.days[TODAY].minutes, 2)
  assert.equal(state.days[TODAY].starts, 1)
  assert.equal(r.timeUp(state, T + 3 * MIN).ended, null)
})

test('keep going moves to the next step, without another bone', () => {
  let s = day()
  const id = s.tasks[0].id
  s = r.stepDone(r.begin(s, T, id, r.stepOf(s.tasks[0])))
  assert.equal(r.nextStep(s), 'Read just the first paragraph')
  s = r.keepGoing(s, T)
  assert.equal(s.start?.step, 'Read just the first paragraph')
  assert.equal(s.start?.over, false)
  assert.equal(s.bones, 8)
  assert.equal(r.leftOf(s.timer, T), 2 * MIN)
})

test('a step that helped someone in does not skip the real one', () => {
  let s = day()
  const id = s.tasks[0].id
  s = r.stepDone(r.begin(s, T, id, 'Sit down with it', 'big'))
  assert.equal(s.helped.big, 3)
  s = r.keepGoing(s, T)
  assert.equal(s.start?.step, 'Open your book to chapter 4')
  assert.equal(r.stopHere(r.stepDone(r.begin(day(), T, 'nope', 'x'))).start, null)
})

test('a smaller step comes before the real one, and never takes its place', () => {
  const s = day()
  const id = s.tasks[0].id
  const over = r.stepDone(r.begin(s, T, id, 'Put one hand on it'))
  assert.equal(r.nextStep(over), 'Open your book to chapter 4')
  assert.equal(r.keepGoing(over, T).start?.step, 'Open your book to chapter 4')
  assert.equal(r.findTask(r.stopHere(over), id)?.at, 0, 'another day begins with the real one')
  // After the last step there is nothing more to ask for.
  const last = r.stepDone(r.begin(r.setSteps(s, id, ['Only this']), T, id, 'Only this'))
  assert.equal(r.nextStep(last), null)
})

test('stopping after the step begins with the next one another time', () => {
  let s = day()
  const id = s.tasks[0].id
  s = r.stopHere(r.stepDone(r.begin(s, T, id, r.stepOf(s.tasks[0]))))
  assert.equal(r.findTask(s, id)?.at, 1)
  s = r.stopHere(r.begin(s, T, id, 'x'))
  assert.equal(r.findTask(s, id)?.at, 1, 'stopping early stays')
})

test('ticking and unticking leaves no trace but the truth', () => {
  let s = day()
  const id = s.tasks[1].id
  const before = s
  s = r.tick(s, T, id)
  assert.equal(r.isDone(r.findTask(s, id)!, TODAY), true)
  assert.equal(s.days[TODAY].done, 1)
  assert.equal(r.tick(s, T, id), s)
  s = r.untick(s, T, id)
  assert.equal(s.days[TODAY].done, 0)
  assert.deepEqual(s.tasks, before.tasks)
})

test('a done task stays today and is gone tomorrow', () => {
  let s = r.chooseEnergy(day(), T, 'low')
  s = r.tick(s, T, s.tasks[0].id)
  assert.equal(r.todayList(s, T).list.length, 3)
  const later = r.chooseEnergy(r.arrive(s, T + 24 * 60 * MIN), T + 24 * 60 * MIN, 'low')
  assert.equal(r.todayList(later, T + 24 * 60 * MIN).list.some((x) => x.id === s.tasks[0].id), false)
  assert.equal(later.bones, s.bones)
})

test('coming back after three days is greeted, two days is not', () => {
  const s = day()
  assert.equal(r.arrive(s, T + 2 * 24 * 60 * MIN).back, false)
  assert.equal(r.arrive(s, T + 3 * 24 * 60 * MIN).back, true)
  assert.equal(r.arrive({ ...fresh(TODAY) }, T + 9 * 24 * 60 * MIN).back, false, 'nobody to greet before the first start')
  const back = r.arrive(s, T + 5 * 24 * 60 * MIN)
  assert.equal(back.bones, 7)
  assert.equal(back.tasks.length, 7)
})

test('undo puts back only that one thing', () => {
  const s = day()
  const { state, undo } = r.removeTask(s, s.tasks[2].id)
  const newer = r.addTasks(state, [{ title: 'New' }]).state
  const again = undo(newer)
  assert.equal(again.tasks.length, 8)
  assert.equal(again.tasks[0].title, 'New')
  assert.equal(undo(again), again, 'twice changes nothing')
  const gone = r.dropThought(s, 't1')
  assert.deepEqual(gone.undo(gone.state).thoughts, s.thoughts)
  const h = r.removeHabit(s, s.habits[1].id)
  assert.deepEqual(h.undo(h.state).habits, s.habits)
})

test('removing the task you are in the middle of ends it', () => {
  const s0 = day()
  const s = r.begin(s0, T, s0.tasks[0].id, 'x')
  const { state } = r.removeTask(s, s0.tasks[0].id)
  assert.equal(state.start, null)
  assert.equal(state.timer, null)
})

test('new words get new steps, own steps stay', () => {
  let { state: s, ids } = r.addTasks(fresh(TODAY), [{ title: 'Write essay' }])
  assert.match(s.tasks[0].steps[0], /blank page/)
  s = r.editTask(s, ids[0], { title: 'Do laundry', steps: s.tasks[0].steps })
  assert.match(s.tasks[0].steps[0], /clothing/)
  s = r.editTask(s, ids[0], { title: 'Do more laundry', steps: ['My own step'] })
  assert.deepEqual(s.tasks[0].steps, ['My own step'])
})

test('a day it is for moves a task up, and says nothing once it has passed', () => {
  let s = r.chooseEnergy(day(), T, 'low')
  s = r.editTask(s, s.tasks[6].id, { title: 'Tidy the desk', by: '2026-12-30' })
  assert.equal(r.todayList(s, T).list[0].title, 'Tidy the desk')
  s = r.editTask(s, s.tasks[6].id, { title: 'Tidy the desk', by: '2026-12-20' })
  assert.equal(r.todayList(s, T).list[0].title, 'Read 2 pages')
})

test('resting tasks wake up on their day, or when asked', () => {
  let s = r.chooseEnergy(day(), T, 'high')
  const id = s.tasks[0].id
  s = r.restUntil(s, id, '2026-12-30')
  assert.equal(r.todayList(s, T).list.some((x) => x.id === id), false)
  assert.equal(r.todayList(s, T).resting.some((x) => x.id === id), true)
  assert.equal(r.todayList(r.wake(s, id), T).list[0].id, id)
  assert.equal(r.todayList(r.chooseEnergy(s, T + 24 * 60 * MIN, 'high'), T + 24 * 60 * MIN).list[0].id, id)
})

test('timers pause, go on and survive a refresh', () => {
  let s = r.startTimer(day(), T, 'focus', 25)
  s = r.pauseTimer(s, T + 5 * MIN)
  assert.equal(r.leftOf(s.timer, T + 60 * MIN), 20 * MIN)
  s = r.resumeTimer(s, T + 60 * MIN)
  assert.equal(r.leftOf(s.timer, T + 70 * MIN), 10 * MIN)
  const { state, ended } = r.timeUp(s, T + 80 * MIN)
  assert.equal(ended?.minutes, 25)
  assert.equal(state.days[TODAY].minutes, 25)
  assert.equal(r.timeUp(r.startTimer(day(), T, 'break', 5), T + 5 * MIN).state.days[TODAY], undefined, 'a break is not work')
})

test('sitting down late logs only your own minutes', () => {
  const s = r.sitDown(day(), T, { endsAt: T + 7 * MIN, minutes: 25, hat: null })
  assert.equal(s.timer?.minutes, 7)
  assert.equal(r.timeUp(s, T + 7 * MIN).state.days[TODAY].minutes, 7)
  const late = r.sitDown(day(), T, { endsAt: T - 1, minutes: 25, hat: null })
  assert.equal(late.timer, null)
})

test('looking back shows only what happened', () => {
  const w = r.week(day(), T)
  assert.equal(w.starts, 7)
  assert.equal(w.days.length, 3)
  assert.equal(r.week(fresh(TODAY), T).days.length, 0)
  const old: State = { ...fresh(TODAY), days: { '2026-12-01': { starts: 3, done: 1, minutes: 9, things: [] } }, tasks: [task('x')] }
  assert.equal(r.week(old, T).days.length, 0)
})

test('a tool can be put away with everything in it, and come back', () => {
  let s = sample('2026-12-29')
  s = r.putAway(r.putAway(s, 'dump'), 'habits')
  assert.deepEqual(s.away, ['dump', 'habits'])
  assert.equal(r.putAway(s, 'dump'), s)
  assert.equal(r.has(s, 'dump'), false)
  assert.equal(s.thoughts.length, 2)
  assert.equal(s.habits.length, 4)
  assert.deepEqual(r.takeOut(s, 'habits').away, ['dump'])
  // A new thought needs a place where it can be seen. No thought, no change.
  assert.deepEqual(r.park(s, ['Buy ink']).away, ['habits'])
  assert.equal(r.park(s, ['  ']), s)
})

test('only a clock that nobody could see any more stops', () => {
  const t = Date.UTC(2026, 11, 29, 12)
  const at = r.startTimer(sample('2026-12-29'), t, 'focus', 25)
  assert.equal(r.putAway(at, 'focus').timer, null)
  assert.equal(r.putAway(at, 'buddy').timer?.kind, 'focus')
  const desk = r.sitDown(r.putAway(sample('2026-12-29'), 'buddy'), t, { endsAt: t + 600_000, minutes: 10, hat: null })
  assert.deepEqual(desk.away, [])
  assert.equal(r.putAway(desk, 'buddy').seat, null)
  assert.equal(r.putAway(desk, 'buddy').timer, null)
})

test('without the welcome nobody is greeted, not even later', () => {
  const day = 86_400_000
  const t = new Date(2026, 11, 20, 12).getTime()
  const s = r.putAway({ ...fresh('2026-12-20'), met: true }, 'welcome')
  const later = r.arrive(s, t + 6 * day)
  assert.equal(later.back, false)
  assert.equal(r.takeOut(later, 'welcome').back, false)
  assert.equal(r.putAway({ ...s, away: [], back: true }, 'welcome').back, false)
})

test('without the question about energy there are five tasks, today too', () => {
  const t = new Date(2026, 11, 29, 12).getTime()
  const low = r.chooseEnergy(sample('2026-12-29'), t, 'low')
  assert.equal(r.todayList(low, t).list.length, 3)
  const off = r.askEnergy(low, false)
  assert.equal(r.todayList(off, t).list.length, 5)
  assert.equal(r.askEnergy(off, true).energy, null)
})

test('a long round earns a longer break', () => {
  assert.deepEqual([1, 15, 25, 50, 75, 90, 180].map(r.restAfter), [5, 5, 5, 10, 10, 15, 15])
})

test('minutes of my own go in fives, small ones in single minutes, and never too far', () => {
  assert.deepEqual([180, 175, 27, 25, 10, 6, 5, 2, 1].map(r.lessTime), [175, 170, 25, 20, 5, 5, 4, 1, 1])
  assert.deepEqual([1, 4, 5, 6, 25, 27, 175, 178, 180].map(r.moreTime), [2, 5, 10, 10, 30, 30, 180, 180, 180])
  // From one end to the other and back, every number on the way is a round somebody can have.
  let n = 1
  for (let i = 0; i < 60; i++) n = r.moreTime(n)
  assert.equal(n, 180)
  for (let i = 0; i < 60; i++) n = r.lessTime(n)
  assert.equal(n, 1)
})
