/**
 * Time for the whole app. A day turns at 4 in the morning, not at midnight: for a student,
 * 1 am still belongs to tonight.
 */
let ahead = 0

export const now = () => Date.now() + ahead

/** The demo can jump to another day. Real use never moves the clock. */
export const setAhead = (ms: number) => {
  ahead = ms
}

const DAY = 86_400_000
const two = (n: number) => String(n).padStart(2, '0')
const key = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`

/** The day a moment belongs to, like "2026-12-29". */
export function dayOf(t: number): string {
  const d = new Date(t)
  d.setHours(d.getHours() - 4)
  return key(d)
}

/** Noon, so that summer time can never push a day over the edge. */
const noon = (day: string) => new Date(`${day}T12:00:00`)

export function plusDays(day: string, n: number): string {
  const d = noon(day)
  d.setDate(d.getDate() + n)
  return key(d)
}

export const daysBetween = (from: string, to: string) => Math.round((noon(to).getTime() - noon(from).getTime()) / DAY)

export const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(noon(v).getTime()) && key(noon(v)) === v

export const weekday = (day: string) => noon(day).toLocaleDateString('en', { weekday: 'long' })

/** "2:05" */
export function clockFace(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${two(s % 60)}`
}
