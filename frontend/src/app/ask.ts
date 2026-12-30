import { get } from './store.ts'
import { isYoung } from './account.ts'
import { heavy } from './care.ts'
import { dayOf, now } from './time.ts'
import type { State } from './state.ts'
import type { Why } from './stuck.ts'

/**
 * Asking an AI, through the one small server function in api/biscuit.ts. Only after the person
 * turned it on, never for somebody under 18, never with heavy words, and never for long: whatever goes wrong, the phone's own
 * list takes over.
 */
/** Who answers. That depends on the key the server has. */
export type By = 'groq' | 'claude'
export type Sorted = { tasks: { title: string; step: string; note: string; due: string | null }[]; thoughts: string[]; say: string }
export type Steps = { steps: string[] }
export type WayIn = { why: Why; say: string; step: string; then: string[] }

type Answer<T> = { ok: true; value: T } | { ok: false; why: 'care' | 'busy' | 'away' }

let helper: By | null = null
let looked: Promise<By | null> | null = null
const waiting = new Set<() => void>()

async function look(): Promise<By | null> {
  const r = await fetch('/api/biscuit', { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(6000) })
  if (!r.ok) throw new Error(String(r.status))
  const a = (r.headers.get('content-type') ?? '').includes('json') ? await r.json() : {}
  return a.by === 'groq' || a.by === 'claude' ? a.by : null
}

/**
 * Who could help, if anyone. It only asks our own server whether it has a key, and tells it nothing.
 * Asked once. After a failure the next one who wants to know asks again, so it never stays away for
 * good. `again`: somebody wants to know it now, also when the last answer was "nobody".
 */
export function aiReady(again = false): Promise<By | null> {
  if (again && !helper) looked = null
  if (looked) return looked
  const mine = look()
    // A server that is just waking up, or a phone that changes its network: one more try.
    .catch((e) => (e instanceof DOMException && e.name === 'TimeoutError' ? Promise.reject(e) : new Promise((go) => setTimeout(go, 600)).then(look)))
    .catch(() => {
      if (looked === mine) looked = null
      return null
    })
    .then((by) => {
      helper = by ?? helper
      for (const f of waiting) f()
      return helper
    })
  return (looked = mine)
}
export const aiKnown = () => helper
/** Runs when it is known who could help. */
export const onAi = (f: () => void) => {
  waiting.add(f)
  return () => void waiting.delete(f)
}
/** Asked while there is still time, so that nothing on the next screen appears late. */
export const askEarly = () => {
  if (get().ai !== 'off' && !isYoung() && navigator.onLine !== false) void aiReady()
}

/** A yes for one company is no yes for another: then it is a new question. */
export const aiWish = (s: Pick<State, 'ai' | 'aiBy'>, by: By | null) => (s.ai === 'on' && s.aiBy !== by ? 'new' : s.ai)
export const mayAsk = () => !isYoung() && aiWish(get(), helper) === 'on' && navigator.onLine !== false
/** The same for someone who is very quick: the server gets a moment to say who is there. */
export async function mayAskSoon(): Promise<boolean> {
  if (isYoung() || get().ai !== 'on' || navigator.onLine === false) return false
  await Promise.race([aiReady(), new Promise((done) => setTimeout(done, 2500))])
  return mayAsk()
}

async function ask<T>(body: Record<string, unknown>, words: string, wait: number): Promise<Answer<T>> {
  if (heavy(words)) return { ok: false, why: 'care' }
  if (isYoung()) return { ok: false, why: 'away' }
  try {
    const r = await fetch('/api/biscuit', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...body, by: get().aiBy }), signal: AbortSignal.timeout(wait) })
    if (r.status === 429) return { ok: false, why: 'busy' }
    if (!r.ok) return { ok: false, why: 'away' }
    const answer = await r.json()
    if (answer.care === true) return { ok: false, why: 'care' }
    return { ok: true, value: answer as T }
  } catch {
    return { ok: false, why: 'away' }
  }
}

/** At 1 am it is still tonight here, for the AI too. Otherwise "tomorrow" would be a day off. */
export const askSort = (text: string, photo?: { type: string; data: string }) => ask<Sorted>({ ask: 'sort', text, photo, today: dayOf(now()) }, text, 25_000)
export const askSteps = (title: string, note: string, tried: string) => ask<Steps>({ ask: 'steps', text: title, note, tried }, `${title}\n${note}\n${tried}`, 15_000)
export const askStuck = (title: string, step: string, words: string) => ask<WayIn>({ ask: 'stuck', text: words, title, step }, `${words}\n${title}\n${step}`, 15_000)
