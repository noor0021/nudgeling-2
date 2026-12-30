import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import type { Server } from 'node:http'
import { GET, POST } from '../../backend/account.ts'
import { hasDatabase } from '../../database/connect.ts'
import { askDatabase, standIn } from '../standin.ts'

let server: Server
const quiet = console.error
const logged: string[] = []
const AT = 'postgres://me:secret@db.test/main'

before(async () => {
  const s = await standIn()
  server = s.server
  process.env.DATABASE_HTTP = `${s.url}/sql`
  process.env.DATABASE_URL = AT
  console.error = (...x: unknown[]) => void logged.push(x.join(' '))
})
after(() => {
  server.close()
  server.closeAllConnections()
  console.error = quiet
})

let visitors = 0
type Reply = { status: number; a: any; cookie: string | null; head: string }
async function post(body: unknown, cookie: string | null = null, more: Record<string, string> = {}): Promise<Reply> {
  const headers = { origin: 'https://n.test', host: 'n.test', 'content-type': 'application/json', 'x-forwarded-proto': 'https', 'x-real-ip': `10.1.0.${++visitors}`, ...(cookie && { cookie: `other=1; ${cookie}` }), ...more }
  const r = await POST(new Request('https://n.test/api/account', { method: 'POST', headers, body: typeof body === 'string' ? body : JSON.stringify(body) }))
  const head = r.headers.get('set-cookie') ?? ''
  return { status: r.status, a: await r.json(), cookie: head.split(';')[0] || null, head }
}
const get = async (cookie: string | null = null, have?: number) => {
  const r = await GET(new Request(`https://n.test/api/account${have === undefined ? '' : `?have=${have}`}`, { headers: cookie ? { cookie } : {} }))
  return { status: r.status, a: await r.json(), head: r.headers.get('set-cookie') }
}
const sql = async (query: string, ...params: unknown[]) => ((await askDatabase({ query, params })).answer as { rows: unknown[][] }).rows
const join = (name: string, day?: string) => post({ do: 'signup', name, age: 19, password: 'long enough', day })

test('without a database there are no accounts, and nothing breaks', async () => {
  delete process.env.DATABASE_URL
  assert.deepEqual((await get('nudgeling=' + 'a'.repeat(43))).a, { ready: false, who: null })
  assert.equal((await join('Sam')).status, 503)
  // The names Vercel can give it, and an address that is none.
  for (const [name, value, is] of [['STORAGE_DATABASE_URL', AT, true], ['POSTGRES_URL', AT.replace('postgres:', 'postgresql:'), true], ['DATABASE_URL', 'paste it here', false], ['DATABASE_URL_UNPOOLED', AT, false]] as const) {
    process.env[name] = value
    assert.equal(hasDatabase(), is, name)
    delete process.env[name]
  }
  process.env.DATABASE_URL = AT
  assert.deepEqual((await get()).a, { ready: true, who: null })
})

test('a new database gets its tables by itself, also when two ask at once', async () => {
  const both = await Promise.all([join('First'), join('Second')])
  assert.deepEqual(both.map((r) => r.status), [200, 200])
})

test('sign up, come back, save, log out, log in', async () => {
  const up = await join('  Noor \u00a0 H ', '{"tasks":[]}')
  assert.deepEqual([up.status, up.a], [200, { who: 'Noor H', adult: true, version: 1, day: '{"tasks":[]}' }])
  assert.match(up.head, /^nudgeling=[\w-]{43}; Path=\/api; HttpOnly; SameSite=Strict; Max-Age=15552000; Secure$/)
  const c = up.cookie
  assert.deepEqual((await get(c)).a, { ready: true, who: 'Noor H', adult: true, version: 1, day: '{"tasks":[]}' })
  assert.equal((await get(c, 1)).a.day, null, 'this device has it already')
  assert.deepEqual((await post({ do: 'save', version: 1, day: '{"tasks":[1]}' }, c)).a, { version: 2 })
  assert.equal((await get(c, 1)).a.day, '{"tasks":[1]}')

  const out = await post({ do: 'logout' }, c)
  assert.match(out.head, /^nudgeling=; .*Max-Age=0/)
  const gone = await get(c)
  assert.deepEqual([gone.a.who, /Max-Age=0/.test(gone.head ?? '')], [null, true])
  assert.equal((await post({ do: 'save', version: 2, day: '{}' }, c)).status, 401)

  const back = await post({ do: 'login', name: 'NOOR h', password: 'long enough' })
  assert.deepEqual([back.status, back.a], [200, { who: 'Noor H', adult: true, version: 2, day: '{"tasks":[1]}' }])
  assert.notEqual(back.cookie, c)
})

test('two devices never write over each other', async () => {
  const phone = (await join('Two', '{"a":1}')).cookie
  const laptop = (await post({ do: 'login', name: 'two', password: 'long enough' })).cookie
  assert.equal((await post({ do: 'save', version: 1, day: '{"a":2}' }, phone)).a.version, 2)
  const late = await post({ do: 'save', version: 1, day: '{"b":1}' }, laptop)
  assert.deepEqual([late.status, late.a], [409, { error: 'older', version: 2, day: '{"a":2}' }])
  assert.equal((await post({ do: 'save', version: 2, day: '{"a":2,"b":1}' }, laptop)).a.version, 3)
  // At the very same moment: one is first, and the other hears about it.
  const race = await Promise.all([phone, laptop].map((c) => post({ do: 'save', version: 3, day: '{}' }, c)))
  assert.deepEqual(race.map((r) => r.status).sort(), [200, 409])
})

test('names and passwords: what is fine, and what is not', async () => {
  for (const name of ['', 'x', ' y ', 'a'.repeat(41), 'no/slash', '<b>hi</b>', 'line\u0000', '🐶🐶', 7, null]) assert.deepEqual([(await join(name as string)).a.error], ['name'], String(name))
  for (const name of ['José', 'नूर', '李雷', 'sam@uni.test', "O'Neil", 'Anna-Lena 2']) assert.equal((await join(name)).status, 200, name)
  for (const password of ['short', '', '       ', 'a'.repeat(201), 12345678, undefined]) assert.equal((await post({ do: 'signup', name: 'Pass', age: 19, password })).a.error, 'password')
  assert.equal((await post({ do: 'signup', name: 'Biscuit the dog', age: 19, password: 'biscuit the dog' })).a.error, 'password', 'the name is no secret')
  assert.equal((await join('jOSÉ')).a.error, 'taken')
  assert.equal((await join('Jose\u0301')).a.error, 'taken', 'the same letters, written in another way')
  assert.equal((await post({ do: 'signup', name: 'Emoji', age: 19, password: 'क्षमा🐾 passt' })).status, 200)
  assert.equal((await post({ do: 'login', name: 'emoji', password: 'क्षमा🐾 passt' })).status, 200)
})

test('a wrong password says the same as a name that nobody has, and takes as long', async () => {
  await join('Real')
  const time = async (name: string) => {
    const t = performance.now()
    const r = await post({ do: 'login', name, password: 'not this one' })
    assert.deepEqual([r.status, r.a, r.head], [401, { error: 'wrong' }, ''])
    return performance.now() - t
  }
  await time('nobody')
  const [real, nobody] = [await time('real'), await time('nobody')]
  assert.ok(nobody > real * 0.5 && nobody < real * 2, `${real} and ${nobody} ms`)
  for (const password of [undefined, null, 7, {}, ['long enough']]) assert.equal((await post({ do: 'login', name: 'real', password })).status, 401)
})

test('nobody can guess for long, and nobody can lock somebody else out', async () => {
  await join('Target')
  const guess = (password: string, ip: string) => post({ do: 'login', name: 'target', password }, null, { 'x-real-ip': ip }).then((r) => r.status)
  for (let i = 0; i < 8; i++) assert.equal(await guess(`guess ${i}`, '10.9.9.9'), 401)
  assert.equal(await guess('guess 9', '10.9.9.9'), 429)
  assert.equal(await guess('long enough', '10.9.9.9'), 429, 'not even with the right one')
  assert.equal(await guess('long enough', '10.9.9.8'), 200, 'from her own place she comes in')
  await sql(`update tries set at = at - interval '16 minutes'`)
  for (let i = 0; i < 12; i++) assert.equal(await guess('long enough', '10.9.9.9'), 200, 'the right one never counts')
  // Thirty at the same moment are thirty, not one.
  const many = await Promise.all(Array.from({ length: 30 }, (_, i) => guess(`many ${i}`, '10.9.9.7')))
  const looked = many.filter((s) => s === 401).length
  assert.ok(looked <= 8 && many.every((s) => s === 401 || s === 429), `${looked} of 30 got an answer`)
})

test('nobody can make accounts all day from one place', async () => {
  const up = (name: string, ip: string) => post({ do: 'signup', name, age: 19, password: 'long enough' }, null, { 'x-real-ip': ip }).then((r) => r.status)
  assert.equal(await up('One of many', '10.8.8.8'), 200)
  await sql(`insert into tries (who) select who from tries, generate_series(1, 58) where id = (select max(id) from tries where who like 'up %')`)
  assert.equal(await up('Number sixty', '10.8.8.8'), 200)
  assert.equal(await up('One too many', '10.8.8.8'), 429)
  assert.equal(await up('One too many', '10.8.8.7'), 200)
  await sql(`update tries set at = at - interval '61 minutes'`)
  assert.equal(await up('An hour later', '10.8.8.8'), 200)
})

test('only our own page may ask, and only for things that exist', async () => {
  assert.equal((await post({ do: 'logout' }, null, { origin: 'https://evil.test' })).status, 403)
  assert.equal((await POST(new Request('https://n.test/api/account', { method: 'POST', body: '{}' }))).status, 403)
  for (const body of ['', 'null', '[]', '7', '{', { do: 'drop' }, { do: '__proto__' }, { do: 'constructor' }, {}]) assert.equal((await post(body)).status, 400, JSON.stringify(body))
})

test('a day is a day: nothing from the Safe Corner, not too long, and nothing else', async () => {
  const { cookie } = await join('Days', '{}')
  for (const day of ['{"note":"secret"}', '[]', 'null', '"x"', '{', JSON.stringify({ x: 'a'.repeat(900_000) }), 7, null, undefined]) assert.equal((await post({ do: 'save', version: 1, day }, cookie)).status, 400, String(day).slice(0, 30))
  for (const version of ['1', 1.5, -(2 ** 40), 2 ** 40, null]) assert.equal((await post({ do: 'save', version, day: '{}' }, cookie)).status, 400)
  assert.equal((await post({ do: 'signup', name: 'Note', age: 19, password: 'long enough', day: '{"note":""}' })).status, 400)
  const words = `{"tasks":["it's; drop table accounts; -- \\"quoted\\" $1 \\\\ 🐾 नमस्ते"]}`
  assert.equal((await post({ do: 'save', version: 1, day: words }, cookie)).status, 200)
  assert.equal((await get(cookie)).a.day, words)
  assert.equal((await get(cookie, 'x' as unknown as number)).a.day, words)
})

test('the database holds no password, no secret of a cookie, and no address of a visitor', async () => {
  const { cookie } = await post({ do: 'signup', name: 'Leak', age: 19, password: 'open sesame 1' }, null, { 'x-real-ip': '203.0.113.77' })
  await post({ do: 'login', name: 'leak', password: 'wrong wrong' }, null, { 'x-real-ip': '203.0.113.77' })
  const all = JSON.stringify([await sql('select * from accounts'), await sql('select * from sessions'), await sql('select * from tries')])
  for (const secret of ['open sesame', cookie!.split('=')[1], '203.0.113.77', 'wrong wrong']) assert.ok(!all.includes(secret), secret)
  const [[a], [b]] = [await sql(`select password from accounts where name = 'leak'`), await sql(`select password from accounts where name = 'real'`)] as string[][][]
  assert.match(a[0], /^scrypt\$32768\$8\$3\$[\w-]{22}\$[\w-]{43}$/)
  assert.notEqual(a[0], b[0])
  assert.ok(!logged.join('\n').match(/sesame|Leak|203\.0/i))
})

test('who comes back stays logged in, and who stays away for half a year does not', async () => {
  const { cookie } = await join('Stay', '{}')
  assert.equal((await get(cookie)).head, null, 'nothing to renew yet')
  await sql(`update sessions set until = now() + interval '100 days' where account = (select id from accounts where name = 'stay')`)
  assert.match((await get(cookie)).head!, /Max-Age=15552000/)
  const [[days]] = await sql(`select extract(day from until - now())::int from sessions where account = (select id from accounts where name = 'stay')`)
  assert.ok(Number(days) >= 179)
  await sql(`update sessions set until = now() - interval '1 minute' where account = (select id from accounts where name = 'stay')`)
  assert.equal((await get(cookie)).a.who, null)
  await post({ do: 'login', name: 'stay', password: 'long enough' })
  assert.equal((await sql(`select 1 from sessions where until < now()`)).length, 0, 'old ones are swept away')
})

test('removing an account needs the password, and takes everything with it', async () => {
  const { cookie } = await join('Bye', '{"a":1}')
  const other = (await post({ do: 'login', name: 'bye', password: 'long enough' })).cookie
  assert.equal((await post({ do: 'remove', password: 'wrong' }, cookie)).status, 401)
  assert.equal((await post({ do: 'remove', password: 'long enough' })).status, 401, 'nobody is logged in here')
  assert.equal((await get(cookie)).a.who, 'Bye')
  assert.equal((await post({ do: 'remove', password: 'long enough' }, cookie)).status, 200)
  for (const c of [cookie, other]) assert.equal((await get(c)).a.who, null)
  assert.equal((await sql(`select 1 from accounts where name = 'bye'`)).length, 0)
  assert.equal((await join('Bye')).status, 200, 'the name is free again')
})

test('a database that is away is no catastrophe', async () => {
  const { cookie } = await join('Away', '{}')
  const at = process.env.DATABASE_HTTP
  process.env.DATABASE_HTTP = 'http://127.0.0.1:1/sql'
  assert.deepEqual([(await get(cookie)).status, (await get()).a.ready], [503, true])
  for (const body of [{ do: 'save', version: 1, day: '{}' }, { do: 'login', name: 'away', password: 'long enough' }, { do: 'signup', name: 'Late', age: 19, password: 'long enough' }]) assert.deepEqual((await post(body, cookie)).a, { error: 'away' })
  process.env.DATABASE_HTTP = at
  assert.equal((await get(cookie)).a.who, 'Away')
})

test('an age is asked, and it decides only whether there is an AI', async () => {
  const up = (name: string, age: unknown) => post({ do: 'signup', name, age, password: 'long enough' })
  for (const age of [undefined, null, '19', 0, 4, 121, 17.5, -20]) assert.deepEqual((await up('No Age', age)).a, { error: 'age' })
  assert.equal((await up('Eighteen', 18)).a.adult, true)
  const young = await up('Seventeen', 17)
  assert.equal(young.a.adult, false)
  assert.equal((await get(young.cookie)).a.adult, false)
  assert.equal((await post({ do: 'login', name: 'seventeen', password: 'long enough' })).a.adult, false)
  // The number itself never comes back.
  assert.ok(!JSON.stringify((await get(young.cookie)).a).includes('17'))
  // Too early is never, and a year later it is time.
  await sql(`update accounts set made_at = now() - interval '364 days' where name = 'seventeen'`)
  assert.equal((await get(young.cookie)).a.adult, false)
  await sql(`update accounts set made_at = now() - interval '367 days' where name = 'seventeen'`)
  assert.equal((await get(young.cookie)).a.adult, true)
})

test('a database from before the age gets the new column by itself, and old accounts still open', async () => {
  const old = await post({ do: 'signup', name: 'Before', age: 30, password: 'long enough' })
  await sql('alter table accounts drop column age')
  assert.deepEqual([(await get(old.cookie)).a.who, (await get(old.cookie)).a.adult], ['Before', null])
  assert.equal((await post({ do: 'login', name: 'before', password: 'long enough' })).status, 200)
  assert.equal((await post({ do: 'signup', name: 'After', age: 12, password: 'long enough' })).a.adult, false)
})
