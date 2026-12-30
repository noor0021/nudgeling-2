/** What every door of the server does: it answers in one form, and opens only for our own page. */
const HEAD = { 'content-type': 'application/json', 'cache-control': 'no-store' }
export const reply = (status: number, body: unknown, more: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers: { ...HEAD, ...more } })

/** Only our own page may ask. */
export function fromHere(request: Request): boolean {
  const origin = request.headers.get('origin')
  if (!origin) return false
  try {
    return new URL(origin).host === (request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? new URL(request.url).host)
  } catch {
    return false
  }
}

export const visitor = (request: Request) => (request.headers.get('x-real-ip') ?? request.headers.get('x-forwarded-for') ?? 'someone').split(',')[0].trim()

/** A soft limit for each visitor. It lives in memory, so it is per server and forgets by itself. */
export function limit(perMinute: number, perHour: number) {
  const seen = new Map<string, number[]>()
  return (who: string, t = Date.now()): boolean => {
    const times = (seen.get(who) ?? []).filter((x) => t - x < 3_600_000)
    if (times.length >= perHour || times.filter((x) => t - x < 60_000).length >= perMinute) return true
    if (seen.size > 5000) seen.clear()
    seen.set(who, [...times, t])
    return false
  }
}
