import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dayIn, sortHere } from '../../frontend/src/app/sort.ts'
import { helpNear } from '../../frontend/src/app/helplines.ts'
import { spotifyPlayer } from '../../frontend/src/app/spotify.ts'

const TODAY = '2026-12-29' // a Tuesday

test('a messy pile is cut into things and thoughts on the phone', () => {
  const p = sortHere("ugh i need to finish my history essay by friday, call mum and then clean my room. I feel behind on everything. also don't forget to email Priya tomorrow", TODAY)
  assert.deepEqual(p.tasks.map((x) => x.title), ['Finish my history essay', 'Call mum', 'Clean my room', 'Email Priya'])
  assert.deepEqual(p.tasks.map((x) => x.due), ['2027-01-01', null, null, '2026-12-30'])
  assert.deepEqual(p.thoughts, ['I feel behind on everything'])
  assert.equal(p.tasks[3].step, 'Open a message to Priya')
  assert.ok(p.tasks.every((x) => x.step.length <= 90 && x.title.length <= 80))
})

test('worries stay thoughts, and things left undone become things to do', () => {
  const p = sortHere('history essay due friday, call mum, room is a mess, I never answered Sam, am I even good at this', TODAY)
  assert.deepEqual(p.tasks.map((x) => x.title), ['History essay', 'Call mum', 'Room is a mess', 'Answer Sam'])
  assert.deepEqual(p.thoughts, ['Am I even good at this'])
  assert.equal(p.tasks[1].step, 'Find mum’s number')
  assert.equal(p.tasks[3].step, 'Open a message to Sam')
  const q = sortHere("I still haven't replied to Priya yet\nI didn't pay the rent\nI never sleep\nI haven't started\nwill I ever finish\nis it too late", TODAY)
  assert.deepEqual(q.tasks.map((x) => x.title), ['Reply to Priya', 'Pay the rent'])
  assert.deepEqual(q.thoughts, ['I never sleep', "I haven't started", 'Will I ever finish', 'Is it too late'])
})

test('lists, doubles and nothing at all are fine', () => {
  assert.deepEqual(sortHere('- laundry\n- laundry\n2. pay rent\n\n   ', TODAY).tasks.map((x) => x.title), ['Laundry', 'Pay rent'])
  assert.deepEqual(sortHere('   ...  ', TODAY).tasks, [])
  assert.equal(sortHere("why is everything so hard?", TODAY).thoughts.length, 1)
  const many = sortHere(Array.from({ length: 30 }, (_, i) => `thing number ${i}`).join('\n'), TODAY)
  assert.equal(many.tasks.length, 8)
  assert.ok(many.thoughts.length <= 12)
})

test('days are the next ones, never one that has passed', () => {
  assert.equal(dayIn('for tuesday', TODAY), '2027-01-05')
  assert.equal(dayIn('tonight', TODAY), TODAY)
  assert.equal(dayIn('wednesday morning', TODAY), '2026-12-30')
  assert.equal(dayIn('some day', TODAY), null)
})

test('helplines fit the country, and everyone gets a way to one', () => {
  assert.match(helpNear('Asia/Kolkata').lines[0].href, /14416/)
  assert.match(helpNear('Asia/Calcutta').urgent, /112/)
  assert.equal(helpNear('America/New_York').lines[0].href, 'tel:988')
  assert.equal(helpNear('America/Toronto').lines[0].href, 'tel:988')
  assert.equal(helpNear('Europe/London').lines[0].href, 'tel:116123')
  assert.equal(helpNear('Australia/Sydney').lines[0].href, 'tel:131114')
  assert.equal(helpNear('Pacific/Auckland').lines[0].href, 'tel:1737')
  for (const zone of ['America/Sao_Paulo', 'America/Mexico_City', 'Europe/Berlin', 'Africa/Lagos', 'UTC']) assert.deepEqual(helpNear(zone).lines, [])
})

test('only real Spotify links become a player', () => {
  assert.equal(spotifyPlayer('https://open.spotify.com/playlist/37i9dQZF1DWZqd5JICZI0u?si=abc'), 'https://open.spotify.com/embed/playlist/37i9dQZF1DWZqd5JICZI0u')
  assert.equal(spotifyPlayer(' https://open.spotify.com/intl-de/track/4cOdK2wGLETKBW3PvgPWqT '), 'https://open.spotify.com/embed/track/4cOdK2wGLETKBW3PvgPWqT')
  assert.equal(spotifyPlayer('spotify:album:1DFixLWuPkv3KT3TnV35m3'), 'https://open.spotify.com/embed/album/1DFixLWuPkv3KT3TnV35m3')
  for (const no of ['', 'hello', 'javascript:alert(1)', 'https://evil.example/playlist/37i9dQZF1DWZqd5JICZI0u', 'https://open.spotify.com.evil.example/playlist/37i9dQZF1DWZqd5JICZI0u', 'https://open.spotify.com/user/someone', 'https://open.spotify.com/playlist/x"onload=1']) assert.equal(spotifyPlayer(no), null, no)
})
