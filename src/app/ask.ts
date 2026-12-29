import { get } from './store.ts'
import { heavy } from './care.ts'
import { dayOf, now, weekday } from './time.ts'
import type { State } from './state.ts'
import type { Why } from './stuck.ts'

/**
 * Asking an AI, through the one small server function in api/biscuit.ts. Only after the person
 * turned it on, never with heavy words, and never for long: whatever goes wrong, the phone's own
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

/** Who could help, if anyone. Asked once. It only asks our own server whether it has a key, and tells it nothing. */
export function aiReady(): Promise<By | null> {
  looked ??= fetch('/api/biscuit', { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(6000) })
    .then(async (r) => {
      const a = r.ok && (r.headers.get('content-type') ?? '').includes('json') ? await r.json() : {}
      return (helper = a.by === 'groq' || a.by === 'claude' ? a.by : null)
    })
    .catch(() => {
      looked = null
      return (helper = null)
    })
  return looked
}
export const aiKnown = () => helper
/** Asked while there is still time, so that nothing on the next screen appears late. */
export const askEarly = () => {
  if (get().ai !== 'off' && navigator.onLine !== false) void aiReady()
}

/** A yes for one company is no yes for another: then it is a new question. */
export const aiWish = (s: Pick<State, 'ai' | 'aiBy'>, by: By | null) => (s.ai === 'on' && s.aiBy !== by ? 'new' : s.ai)
export const mayAsk = () => aiWish(get(), helper) === 'on' && navigator.onLine !== false
/** The same for someone who is very quick: the server gets a moment to say who is there. */
export async function mayAskSoon(): Promise<boolean> {
  if (get().ai !== 'on' || navigator.onLine === false) return false
  await Promise.race([aiReady(), new Promise((done) => setTimeout(done, 2500))])
  return mayAsk()
}

async function ask<T>(body: Record<string, unknown>, words: string, wait: number): Promise<Answer<T>> {
  if (heavy(words)) return { ok: false, why: 'care' }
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
const when = () => ({ today: dayOf(now()), weekday: weekday(dayOf(now())) })

export const askSort = (text: string, photo?: { type: string; data: string }) => ask<Sorted>({ ask: 'sort', text, photo, ...when() }, text, 25_000)
export const askSteps = (title: string, note: string, tried: string) => ask<Steps>({ ask: 'steps', text: title, note, tried }, `${title}\n${note}\n${tried}`, 15_000)
export const askStuck = (title: string, step: string, words: string) => ask<WayIn>({ ask: 'stuck', text: words, title, step }, `${words}\n${title}\n${step}`, 15_000)
