import { neon, neonConfig } from '@neondatabase/serverless'
import { TABLES } from './tables.ts'

/**
 * The way to the database: Postgres at Neon, which Vercel connects with a few clicks. Its address is
 * among the environment variables. Without one there are no accounts, and everything else works.
 */
export type Row = Record<string, any>
type Value = string | number | null

/** DATABASE_URL, or whatever Vercel made of it: a name can be put in front. The shortest one is the plain one. */
function address(): string | null {
  const names = Object.keys(process.env).filter((n) => /(^|_)(DATABASE|POSTGRES)_URL$/.test(n) && /^postgres(ql)?:\/\//.test(process.env[n] ?? ''))
  names.sort((a, b) => a.length - b.length || a.localeCompare(b))
  return names.length ? process.env[names[0]]! : null
}
export const hasDatabase = () => address() !== null

const PATIENCE = 8_000
const code = (e: unknown) => String((e as { code?: unknown } | null)?.code ?? '')

/** Asks the database. Values never go into the words of the question, only next to them ($1, $2). */
export async function db(question: string, ...values: Value[]): Promise<Row[]> {
  const at = address()
  if (!at) throw new Error('no database')
  // The tests have a database of their own on this computer.
  if (process.env.DATABASE_HTTP) neonConfig.fetchEndpoint = process.env.DATABASE_HTTP
  const sql = neon(at)
  const ask = () => sql.query(question, values, { fetchOptions: { signal: AbortSignal.timeout(PATIENCE) } }) as Promise<Row[]>
  try {
    return await ask()
  } catch (e) {
    // 42P01: there is no such table, so this is a new database. 42703: no such column, so it is an older one.
    if (code(e) !== '42P01' && code(e) !== '42703') throw e
    // Two servers may find that out at the same moment. One waits for the other.
    await sql.transaction([sql.query('select pg_advisory_xact_lock(20261230)'), ...TABLES.map((t) => sql.query(t))])
    return ask()
  }
}
