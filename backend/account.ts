import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { db, hasDatabase, type Row } from '../database/connect.ts'
import { fromHere, limit, reply, visitor } from './door.ts'

/**
 * Accounts: a name, a password, an age, and the day that comes along to every device. No email, because
 * the app never writes to anybody. The age decides one thing: under 18 there is no AI in the app. The Safe Corner is not part of a day: it stays on the device, and if
 * it ever came here by mistake it would be sent back (readDay).
 *
 * GET says whether there are accounts, and who is logged in. POST does one thing: sign up, log in,
 * save, log out, or remove everything.
 */

/* ---------- passwords ---------- */

/** What OWASP recommends for scrypt with 32 MB. Whoever changes it can still read the old ones: it is saved along. */
const COST = { N: 2 ** 15, r: 8, p: 3 }
const LONG = 32
const stretch = (password: string, salt: Buffer, { N, r, p }: typeof COST) =>
  new Promise<Buffer>((done, fail) => scrypt(password.normalize('NFKC'), salt, LONG, { N, r, p, maxmem: 160 * N * r }, (e, key) => (e ? fail(e) : done(key))))

async function lock(password: string): Promise<string> {
  const salt = randomBytes(16)
  const key = await stretch(password, salt, COST)
  return ['scrypt', COST.N, COST.r, COST.p, salt.toString('base64url'), key.toString('base64url')].join('$')
}

async function fits(password: string, locked: string): Promise<boolean> {
  const [, N, r, p, salt, key] = locked.split('$')
  const is = Buffer.from(key, 'base64url')
  return timingSafeEqual(is, await stretch(password, Buffer.from(salt, 'base64url'), { N: Number(N), r: Number(r), p: Number(p) }))
}

/** For names nobody has: it takes just as long, so the time does not tell which names there are. */
let nobody: Promise<string> | null = null

/* ---------- who is logged in ---------- */

const COOKIE = 'nudgeling'
const DAYS = 180
const print = (words: string) => createHash('sha256').update(words).digest('hex')

function cookie(request: Request, token: string | null): Record<string, string> {
  // Safari takes a "Secure" cookie only over https, also on this computer.
  const safe = (request.headers.get('x-forwarded-proto') ?? new URL(request.url, 'https://here').protocol).startsWith('https')
  return { 'set-cookie': `${COOKIE}=${token ?? ''}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=${token ? DAYS * 86_400 : 0}${safe ? '; Secure' : ''}` }
}
const tokenOf = (request: Request) => new RegExp(`(?:^|;\\s*)${COOKIE}=([\\w-]{43})(?:;|$)`).exec(request.headers.get('cookie') ?? '')?.[1] ?? null

async function letIn(account: number): Promise<string> {
  const token = randomBytes(32).toString('base64url')
  await db(`insert into sessions (token, account, until) values ($1, $2, now() + make_interval(days => $3))`, print(token), account, DAYS)
  return token
}

/** Whose cookie it is. Null: nobody's, or it is too old. */
async function inside(request: Request): Promise<Row | null> {
  const token = tokenOf(request)
  if (!token) return null
  const [row] = await db(`select a.id, a.name, a.password, a.version, a.day from sessions s join accounts a on a.id = s.account where s.token = $1 and s.until > now()`, print(token))
  return row ?? null
}

/* ---------- not too often ---------- */

/** So many tries in so many minutes. */
type Rule = [who: string, minutes: number, most: number]

/**
 * Signing up and wrong passwords are counted in the database, because there are many servers. A try
 * counts before anybody looks at the number: so a hundred at the same moment are a hundred, not one.
 * `forget` takes this one try back.
 */
async function count(...rules: Rule[]): Promise<{ often: boolean; forget: () => Promise<unknown> }> {
  const made = await db(`insert into tries (who) values ${rules.map((_, i) => `($${i + 1})`).join(', ')} returning id`, ...rules.map(([who]) => who))
  const each = rules.map((_, i) => `(select count(*) from tries where who = $${3 * i + 1} and at > now() - make_interval(mins => $${3 * i + 2}::int)) > $${3 * i + 3}::int`)
  const [row] = await db(`select ${each.join(' or ')} as often`, ...rules.flat())
  return {
    often: row.often === true,
    forget: () => db(`delete from tries where id in (${made.map((_, i) => `$${i + 1}`).join(', ')})`, ...made.map((r) => r.id)),
  }
}
const tidyUp = () => Promise.all([db(`delete from tries where at < now() - interval '1 day'`), db(`delete from sessions where until < now()`)])

/** Saving happens by itself after every change, so it may be often. */
const tooMany = limit(90, 2000)

/* ---------- what comes in ---------- */

/** Hundreds of tasks and a whole year of looking back. */
const MOST_DAY = 900_000
const NAME = /^[\p{L}\p{M}\p{N} ._'’@+-]+$/u

const tidyName = (v: unknown) => (typeof v === 'string' ? v.normalize('NFKC').replace(/\s+/g, ' ').trim() : '')
const goodName = (name: string) => [...name].length >= 2 && name.length <= 40 && NAME.test(name)
const goodPassword = (v: unknown): v is string => typeof v === 'string' && [...v].length >= 8 && v.length <= 200

/** In whole years. Below that it is a slip of the finger. */
const goodAge = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 5 && (v as number) <= 120
const GROWN = 18
/**
 * Counted from the age at the sign-up: a birthday may be noticed up to a year late, but never too early.
 * Null: the account is older than this question. The app only gets this answer, never the age itself.
 */
const ADULT = `a.age + extract(year from age(now(), a.made_at)) >= ${GROWN} as adult`

/** The day as the app wrote it, unchanged. Undefined: it is not one. */
function readDay(v: unknown): string | undefined {
  if (typeof v !== 'string' || v.length > MOST_DAY) return undefined
  try {
    const day = JSON.parse(v)
    return typeof day === 'object' && day !== null && !Array.isArray(day) && !('note' in day) ? v : undefined
  } catch {
    return undefined
  }
}

/* ---------- the doors ---------- */

const trouble = (e: unknown) => {
  // The kind of trouble, never who or what.
  console.error('account:', (e as { code?: string } | null)?.code ?? (e instanceof Error ? e.name : 'unknown'))
  return reply(503, { error: 'away' })
}

/** `have`: the version this device knows. Then the day is sent only if there is a newer one. */
export async function GET(request: Request): Promise<Response> {
  if (!hasDatabase()) return reply(200, { ready: false, who: null })
  const token = tokenOf(request)
  if (!token) return reply(200, { ready: true, who: null })
  try {
    const have = Number(new URL(request.url, 'https://here').searchParams.get('have') ?? -1)
    const [row] = await db(
      `select a.shown, a.version, case when a.version = $2 then null else a.day end as day, ${ADULT}, s.until < now() + interval '150 days' as aging
       from sessions s join accounts a on a.id = s.account where s.token = $1 and s.until > now()`,
      print(token), Number.isInteger(have) && Math.abs(have) < 2 ** 31 ? have : -1,
    )
    if (!row) return reply(200, { ready: true, who: null }, cookie(request, null))
    // Whoever comes back now and then never has to log in again.
    if (row.aging) await db(`update sessions set until = now() + make_interval(days => $2) where token = $1`, print(token), DAYS)
    return reply(200, { ready: true, who: row.shown, adult: row.adult, version: row.version, day: row.day }, row.aging ? cookie(request, token) : {})
  } catch (e) {
    return trouble(e)
  }
}

export async function POST(request: Request): Promise<Response> {
  if (!hasDatabase()) return reply(503, { error: 'off' })
  if (!fromHere(request)) return reply(403, { error: 'origin' })
  if (Number(request.headers.get('content-length') ?? 0) > MOST_DAY * 4) return reply(413, { error: 'big' })
  let body: Record<string, unknown>
  try {
    const words: unknown = await request.json()
    if (typeof words !== 'object' || words === null) throw new Error('no object')
    body = words as Record<string, unknown>
  } catch {
    return reply(400, { error: 'words' })
  }
  const act = ACTS[body.do as keyof typeof ACTS]
  if (!Object.hasOwn(ACTS, String(body.do)) || !act) return reply(400, { error: 'words' })
  try {
    return await act(request, body)
  } catch (e) {
    return trouble(e)
  }
}

type Act = (request: Request, body: Record<string, unknown>) => Promise<Response>
const ACTS = { signup: signUp, login: logIn, save, logout: logOut, remove } satisfies Record<string, Act>

async function signUp(request: Request, body: Record<string, unknown>): Promise<Response> {
  const shown = tidyName(body.name)
  if (!goodName(shown)) return reply(400, { error: 'name' })
  if (!goodPassword(body.password) || body.password.toLowerCase() === shown.toLowerCase()) return reply(400, { error: 'password' })
  if (!goodAge(body.age)) return reply(400, { error: 'age' })
  const day = body.day === undefined ? null : readDay(body.day)
  if (day === undefined) return reply(400, { error: 'words' })
  // A whole class can sit behind one address.
  const tries = await count([`up ${print(visitor(request))}`, 60, 60])
  if (tries.often) {
    await tries.forget()
    return reply(429, { error: 'busy' })
  }
  const [made] = await db(`insert into accounts (name, shown, password, day, age, version, saved_at) values ($1, $2, $3, $4, $5, 1, now()) on conflict (name) do nothing returning id`, shown.toLowerCase(), shown, await lock(body.password), day, body.age)
  if (!made) return reply(409, { error: 'taken' })
  await tidyUp()
  return reply(200, { who: shown, adult: body.age >= GROWN, version: 1, day }, cookie(request, await letIn(made.id)))
}

/**
 * Guessing stops soon, and only for the one who guesses: from another place the owner still comes in.
 * Only if one name is guessed from very many places at once, it rests for everybody for a while.
 */
async function guarded(request: Request, name: string, password: unknown, locked: string | null): Promise<Response | null> {
  const from = print(visitor(request))
  const tries = await count([`in ${from} ${print(name)}`, 15, 8], [`in ${from}`, 15, 60], [`in ${print(name)}`, 60, 200])
  if (tries.often) {
    await tries.forget()
    return reply(429, { error: 'busy' })
  }
  nobody ??= lock('nobody has this')
  const right = await fits(typeof password === 'string' ? password.slice(0, 200) : '', locked ?? (await nobody))
  if (!locked || !right) return reply(401, { error: 'wrong' })
  await tries.forget()
  return null
}

async function logIn(request: Request, body: Record<string, unknown>): Promise<Response> {
  const name = tidyName(body.name).toLowerCase().slice(0, 100)
  const [row] = await db(`select a.id, a.shown, a.password, a.version, a.day, ${ADULT} from accounts a where a.name = $1`, name)
  const no = await guarded(request, name, body.password, row?.password ?? null)
  if (no) return no
  await tidyUp()
  return reply(200, { who: row.shown, adult: row.adult, version: row.version, day: row.day }, cookie(request, await letIn(row.id)))
}

/** Only on top of the version this device knows. Otherwise it gets the newer one, and puts both together itself. */
async function save(request: Request, body: Record<string, unknown>): Promise<Response> {
  const token = tokenOf(request)
  if (!token) return reply(401, { error: 'out' })
  const day = readDay(body.day)
  if (day === undefined || !Number.isInteger(body.version) || Math.abs(body.version as number) >= 2 ** 31) return reply(400, { error: 'words' })
  if (tooMany(print(token))) return reply(429, { error: 'busy' })
  const [saved] = await db(
    `update accounts a set day = $3, version = a.version + 1, saved_at = now() from sessions s
     where s.token = $1 and s.until > now() and a.id = s.account and a.version = $2 returning a.version`,
    print(token), body.version as number, day,
  )
  if (saved) return reply(200, { version: saved.version })
  const now = await inside(request)
  return now ? reply(409, { error: 'older', version: now.version, day: now.day }) : reply(401, { error: 'out' }, cookie(request, null))
}

async function logOut(request: Request): Promise<Response> {
  const token = tokenOf(request)
  if (token) await db(`delete from sessions where token = $1`, print(token))
  return reply(200, {}, cookie(request, null))
}

/** Everything goes, from every device that is logged in. The password once more, because there is no way back. */
async function remove(request: Request, body: Record<string, unknown>): Promise<Response> {
  const row = await inside(request)
  if (!row) return reply(401, { error: 'out' }, cookie(request, null))
  const no = await guarded(request, row.name, body.password, row.password)
  if (no) return no
  await db(`delete from accounts where id = $1`, row.id)
  return reply(200, {}, cookie(request, null))
}
