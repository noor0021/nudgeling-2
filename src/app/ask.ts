import { get } from './store.ts'
import { heavy } from './care.ts'
import { dayOf, now, weekday } from './time.ts'
import type { Why } from './stuck.ts'

/**
 * Asking Claude, through the one small server function in api/biscuit.ts. Only after the person
 * turned it on, never with heavy words, and never for long: whatever goes wrong, the phone's own
 * list takes over.
 */
export type Sorted = { tasks: { title: string; step: string; note: string; due: string | null }[]; thoughts: string[]; say: string }
export type Steps = { steps: string[] }
export type WayIn = { why: Why; say: string; step: string; then: string[] }

type Answer<T> = { ok: true; value: T } | { ok: false; why: 'care' | 'busy' | 'away' }

let ready: boolean | null = null
let looked: Promise<boolean> | null = null

/** Whether the server has a key. Asked once, and not before it matters. */
export function aiReady(): Promise<boolean> {
  looked ??= fetch('/api/biscuit', { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(6000) })
    .then(async (r) => (ready = r.ok && (r.headers.get('content-type') ?? '').includes('json') && (await r.json()).ready === true))
    .catch(() => {
      looked = null
      return (ready = false)
    })
  return looked
}
export const aiKnown = () => ready

export const mayAsk = () => get().ai === 'on' && navigator.onLine !== false

async function ask<T>(body: Record<string, unknown>, words: string, wait: number): Promise<Answer<T>> {
  if (heavy(words)) return { ok: false, why: 'care' }
  try {
    const r = await fetch('/api/biscuit', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(wait) })
    if (r.status === 429) return { ok: false, why: 'busy' }
    if (!r.ok) return { ok: false, why: 'away' }
    const answer = await r.json()
    if (answer.care === true) return { ok: false, why: 'care' }
    return { ok: true, value: answer as T }
  } catch {
    return { ok: false, why: 'away' }
  }
}

/** At 1 am it is still tonight here, for Claude too. Otherwise "tomorrow" would be a day off. */
const when = () => ({ today: dayOf(now()), weekday: weekday(dayOf(now())) })

export const askSort = (text: string, photo?: { type: string; data: string }) => ask<Sorted>({ ask: 'sort', text, photo, ...when() }, text, 25_000)
export const askSteps = (title: string, note: string, tried: string) => ask<Steps>({ ask: 'steps', text: title, note, tried }, `${title}\n${note}\n${tried}`, 15_000)
export const askStuck = (title: string, step: string, words: string) => ask<WayIn>({ ask: 'stuck', text: words, title, step }, `${words}\n${title}\n${step}`, 15_000)
