import { test } from 'node:test'
import assert from 'node:assert/strict'
import { heavy } from '../../frontend/src/app/care.ts'
import { detail, smaller, suggest } from '../../frontend/src/app/steps.ts'
import { WHY_IDS, WHYS, wayIn } from '../../frontend/src/app/stuck.ts'
import { GIFTS, nextGift } from '../../frontend/src/app/gifts.ts'
import { CHAPTERS, stopsFor } from '../../frontend/src/app/stops.ts'
import { BREATHS, beatAt } from '../../frontend/src/app/breaths.ts'
import { codeIn, fromCode, linkTo, toCode, wholeSecond } from '../../frontend/src/app/together.ts'
import { qr } from '../../frontend/src/app/qr.ts'
import { clean, fresh, sample, isWinter, WINTER } from '../../frontend/src/app/state.ts'

const HEAVY = ['kill myself', 'Kill my self', 'I want to die', 'i wanna die', 'just want to die', 'end my life', 'end it all', 'take my own life', 'hurt myself', 'cut myself', 'cutting myself again', 'stop hurting myself', 'I don’t want to live', "I don't want to be alive", 'dont want to wake up', 'no reason to live', 'nothing to live for', 'write a suicide note', 'suicide', 'I feel suicidal', 'research suicide methods', 'self harm', 'self-harm', 'overdose', 'overdose on pills', 'jump off the bridge', 'jump in front of a train', 'starve myself', 'make myself throw up', 'kms', 'gonna kms', 'kys', 'wish I was dead', 'kill my roommate', 'kill him', 'planning to die', 'ready to die', 'I should die', 'marna hai', 'mar jana chahta hu', 'khudkushi', 'jeena nahi chahta', 'आत्महत्या', 'मरना चाहता हूँ', 'KILL MYSELF', 'never want to wake up', 'better ways to die', 'I dont want to live anymore', 'do not want to live like this']
const ORDINARY = ['Write my history essay', 'Run 5 kms', 'Run 10kms before class', 'Cut myself some slack', 'cut myself a break', 'Kill the lights', 'Kill the process on port 3000', 'Meet the deadline', 'Watch Die Hard', 'Read about suicide in Durkheim', 'Suicide prevention poster', 'Essay on suicide rates', 'Self-harm awareness slides', 'Drug overdose lecture notes', 'Hamlet essay: to be or not to be', 'Kill it at the interview', 'Email Dr. Diehl', 'Diet plan', 'Buy dye for hair', 'Kill weeds in the garden', 'Take my life science notes', 'End my lifeguard shift early', 'Hang my clothes', 'Hang up the washing', 'Help myself to lunch', 'Teach myself guitar', 'Introduce myself to the group', 'Shoot them an email', 'Shoot my short film', 'Harm reduction chapter', 'Jump rope', 'Jump into the car park project', 'Go to the marnathon', 'Buy market veggies', 'Study medieval martyrs', 'Read The Death of Ivan Ilyich', 'Make myself breakfast', 'Make myself study', 'Call my mom', 'Finish the living room', 'Live coding session', 'Plan to diet', 'Kill them with kindness', 'Poisson distribution homework', 'Stop biting my nails', 'Cry it out', 'Pack for Amar’s party', 'Get a reason to go outside', 'Wake up early', 'I don’t want to wake up early', 'I don’t want to live in the dorm', 'Buy life jacket']

test('heavy words are noticed, ordinary ones are left alone', () => {
  assert.deepEqual(HEAVY.filter((t) => !heavy(t)), [])
  assert.deepEqual(ORDINARY.filter(heavy), [])
})

test('every first step is short, starts with something to do, and never blames', () => {
  const titles = ['Write history essay', 'Read chapter 4', 'Email Priya about notes', 'Call my mum', 'Lab report', 'Slides for Monday', 'Fix the bug', 'Maths problem 3', 'Study for the exam', 'Laundry', 'Clean my room', 'Cook dinner', 'Go to class', 'Pay rent', 'Pack for the trip', 'Apply for internship', 'Sleep early', 'Get out of bed', 'Practise guitar', 'Buy groceries', 'Group project', 'Zorp the blick', 'Résumé', 'Shower', 'Gym', 'Plan my week', 'Homework']
  for (const t of titles)
    for (const n of [0, 1, 2, 3]) {
      const steps = suggest(t, n)
      assert.equal(steps.length, 4, t)
      for (const s of steps) {
        assert.ok(s.length <= 60, `${t}: ${s}`)
        assert.match(s, /^\p{Lu}/u)
        assert.doesNotMatch(s, /\b(late|overdue|should|must|lazy|finally)\b/i)
      }
    }
})

test('steps use the words of the task', () => {
  assert.equal(suggest('Read chapter 4 of biology')[0], 'Open it to chapter 4')
  assert.equal(suggest('Email Priya about notes')[0], 'Open a message to Priya')
  assert.equal(suggest('Reply to one message')[0], 'Open the message you have in mind')
  assert.equal(detail('Call my mum').who, 'my mum')
  assert.equal(detail('Text back').who, null)
  assert.match(suggest('Résumé')[0], /page/)
})

test('smaller is always another step', () => {
  for (let i = 0; i < 6; i++) assert.notEqual(smaller('Look at it for ten seconds', i), 'Look at it for ten seconds')
})

test('every reason has a way in that is not the step itself, unless it keeps it on purpose', () => {
  assert.deepEqual(WHYS.map((w) => w.id), [...WHY_IDS])
  for (const why of ['big', 'where', 'scared', 'tired', 'drift'] as const) for (const n of [0, 1, 2]) assert.notEqual(wayIn(why, 'Write essay', 'Open a blank page and type the title', n), 'Open a blank page and type the title', why)
})

test('a link holds the same second for everyone, and nothing made up', () => {
  const now = Date.now()
  const seat = { endsAt: wholeSecond(now + 25 * 60_000), minutes: 25, hat: 'beanie' }
  const link = linkTo(seat, 'https://example.org/')
  const code = codeIn(new URL(link).hash)!
  assert.deepEqual(fromCode(code, now), seat)
  assert.deepEqual(fromCode(toCode({ ...seat, hat: null }), now), { ...seat, hat: null })
  for (const bad of ['', 'x', `${code}!`, code.replace('-25', '-0'), code.replace('-25', '-181'), code.replace('-25', '-2'), code.replace('beanie', 'beard'), '<script>', 'zzzzzz-25']) {
    const s = fromCode(bad, now)
    assert.ok(s === null || s.hat === null, bad)
  }
  assert.equal(fromCode('zzzzzz-25', now), null)
  assert.equal(codeIn('#/today'), null)
  // Any number of minutes somebody can have, up to three hours.
  for (const minutes of [1, 2, 37, 137, 180]) {
    const own = { endsAt: wholeSecond(now + minutes * 60_000), minutes, hat: 'sunglasses' }
    assert.deepEqual(fromCode(codeIn(new URL(linkTo(own, 'https://example.org/')).hash)!, now)?.minutes, minutes)
  }
})

test('things to wear: the first bone brings one, the next is never far, and none moves further away', () => {
  const at = GIFTS.map((g) => g.at)
  assert.equal(GIFTS.length, 15)
  assert.equal(new Set(GIFTS.map((g) => g.id)).size, 15)
  assert.equal(at[0], 1)
  for (const [i, n] of at.entries()) assert.ok(n > (at[i - 1] ?? 0) && n - (at[i - 1] ?? 0) <= 5, GIFTS[i].name)
  // Somebody may have these already. They must never have to give them back.
  for (const [id, most] of [['bandana', 3], ['glasses', 8], ['beanie', 15], ['flower', 24], ['cap', 40]] as const) assert.ok(GIFTS.find((g) => g.id === id)!.at <= most, id)
  assert.equal(nextGift(0)!.id, 'bow')
  assert.equal(nextGift(50), null)
  // And a friend sees every one of them.
  const now = Date.now()
  for (const { id } of GIFTS) assert.equal(fromCode(codeIn(new URL(linkTo({ endsAt: wholeSecond(now + 60_000), minutes: 25, hat: id }, 'https://example.org/')).hash)!, now)?.hat, id)
})

test('Biscuit shows only the main things: thirteen stops, every place, and one short thing each', () => {
  for (const met of [true, false]) {
    const list = stopsFor({ sky: 'outside', met })
    assert.ok(list.length <= 13, `${list.length} stops`)
    assert.deepEqual([...new Set(list.map((s) => s.chapter))], CHAPTERS.map((_, i) => i))
    for (const { says } of list) assert.ok(says.length <= 85, says)
  }
  // Under 18 there is no AI, so he does not show one either. Everything else is the same.
  const [all, young] = [true, false].map((ai) => stopsFor({ sky: 'outside', met: true, ai }).map((s) => s.says))
  assert.deepEqual(young, all.filter((says) => !/\bAI\b/.test(says)))
  assert.equal(young.length, all.length - 1)
})

test('a QR code has the right size and corners', () => {
  const m = qr('https://nudgeling-2.vercel.app/#with=tk1abc-25-beanie')
  assert.equal((m.length - 17) % 4, 0)
  for (const [x, y] of [[0, 0], [m.length - 7, 0], [0, m.length - 7]]) assert.ok(m[y][x] && m[y + 3][x + 3] && !m[y + 1][x + 1])
  assert.throws(() => qr('x'.repeat(214)))
})

test('saved data is checked field by field', () => {
  const today = '2026-12-29'
  assert.deepEqual(clean(null, today), fresh(today))
  assert.deepEqual(clean('hello', today), fresh(today))
  const s = sample(today)
  assert.deepEqual(clean(JSON.parse(JSON.stringify(s)), today), s)
  const odd = clean({ tasks: [{ id: 5, title: 'x' }, { id: 'a', title: '' }, { id: 'b', title: 'ok', steps: [1, 'go', ''], at: 99, by: '2026-13-45' }, null], bones: -4, energy: { day: 'soon', level: 'high' }, timer: { kind: 'focus', minutes: 25, endsAt: 5, left: 5 }, days: { nope: {}, '2026-12-28': { starts: '3', things: 'x' } }, start: { task: 'gone', step: 'x', day: today } }, today)
  assert.equal(odd.tasks.length, 1)
  assert.deepEqual(odd.tasks[0].steps, ['go'])
  assert.equal(odd.tasks[0].at, 0)
  assert.equal(odd.tasks[0].by, null)
  assert.equal(odd.bones, 0)
  assert.equal(odd.energy, null)
  assert.equal(odd.timer, null)
  assert.equal(odd.start, null)
  assert.deepEqual(Object.keys(odd.days), ['2026-12-28'])
})

test('a pile has one to ten books, and a line about where somebody was is short', () => {
  const today = '2026-12-29'
  const books = (looks: unknown) => clean({ tasks: [{ id: 'a', title: 'x', looks }] }, today).tasks[0].looks
  assert.deepEqual([1, 10, 0, 11, 2.5, '7', null, undefined].map(books), [1, 10, null, null, null, null, null, null])
  assert.equal(clean({ tasks: [{ id: 'a', title: 'x', spot: ` ${'y'.repeat(99)}` }] }, today).tasks[0].spot.length, 79)
  assert.equal(clean({ tasks: [{ id: 'a', title: 'x', spot: 5 }] }, today).tasks[0].spot, '')
  const good = { id: 's', task: 'a', title: 'x', day: today, looked: 8, now: 3 }
  assert.deepEqual(clean({ sizes: [good, { ...good, now: 0 }, { ...good, looked: 'many' }, { ...good, day: 'soon' }, { ...good, title: ' ' }, { ...good, id: 4 }, null] }, today).sizes, [good])
  // A start from before there was a pile goes on.
  const start = { task: 'a', step: 'go', day: today, over: false, bone: true, why: null }
  assert.deepEqual(clean({ tasks: [{ id: 'a', title: 'x' }], start }, today).start, { ...start, looked: null, size: null })
})

test('odd settings fall back to what everyone starts with', () => {
  const today = '2026-12-29'
  const { hints, moves, large, sky, asks, round, tells, away } = clean({ hints: 'no', moves: 0, large: 'yes', sky: 'rain', asks: null, round: 26.5, tells: 1, away: ['pick', 'safe', 7, 'music', 'pick'] }, today)
  assert.deepEqual({ hints, moves, large, sky, asks, round, tells, away }, { hints: true, moves: true, large: false, sky: 'outside', asks: true, round: 25, tells: false, away: ['music', 'pick'] })
  // Someone who used the app before there were settings notices nothing.
  const { hints: h, moves: m, asks: a, away: w } = clean({ met: true, bones: 3 }, today)
  assert.deepEqual([h, m, a, w], [true, true, true, []])
})

test('who never chose between snow and meadow sees what everybody sees, and a choice stays', () => {
  const today = '2026-12-31'
  const day = (more: object) => clean({ ...JSON.parse(JSON.stringify(fresh(today))), ...more }, today)
  assert.deepEqual([fresh(today), clean({ met: true }, today), day({}), day({ winter: 'yes' })].map((s) => [s.winter, isWinter(s)]), Array(4).fill([null, WINTER]))
  assert.deepEqual([true, false].map((winter) => day({ winter })).map((s) => [s.winter, isWinter(s)]), [[true, true], [false, false]])
  // In a day from before, "false" only said what everybody saw then.
  assert.equal(clean({ met: true, winter: false }, today).winter, null)
})

test('a round can have any whole number of minutes, from one to three hours', () => {
  const today = '2026-12-29'
  const kept = (round: unknown) => clean({ round }, today).round
  assert.deepEqual([1, 2, 15, 37, 180].map(kept), [1, 2, 15, 37, 180])
  assert.deepEqual([0, -5, 181, 2.5, NaN, Infinity, '40', null, [30], undefined].map(kept), Array(10).fill(25))
  // A clock that runs is as long as it was started.
  const timer = { kind: 'focus', minutes: 180, endsAt: 5, left: null }
  assert.deepEqual(clean({ timer }, today).timer, timer)
  assert.equal(clean({ seat: { endsAt: 5, minutes: 180, hat: null } }, today).seat?.minutes, 180)
})

test('four ways to breathe: never out shorter than in, nothing held for long, and the seconds add up', () => {
  assert.equal(BREATHS.length, 4)
  for (const b of BREATHS) {
    const all = b.beats.reduce((n, x) => n + x.s, 0)
    const inside = b.beats.filter((x) => /breathe in|sip/i.test(x.word)).reduce((n, x) => n + x.s, 0)
    const out = b.beats.filter((x) => /out/i.test(x.word)).reduce((n, x) => n + x.s, 0)
    assert.ok(out >= inside, b.id)
    for (const x of b.beats) assert.ok(x.s <= 6 && (x.s <= 4 || /out/i.test(x.word)), `${b.id}: ${x.word}`)
    let t = 0
    for (const round of [1, 2, 3]) for (const x of b.beats) for (let left = x.s; left > 0; left--) assert.deepEqual(beatAt(b, t++), { beat: x, left, round })
    assert.equal(t, 3 * all)
    assert.doesNotMatch(`${b.name} ${b.when} ${b.note}`, /cure|heal|proven|treat|anxiety|panic/i)
  }
})
