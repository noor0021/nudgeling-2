import { isGift } from './gifts.ts'
import { ROUNDS, isRound } from './state.ts'

/**
 * Starting together, without a server. Two phones only have to agree on one thing: the moment
 * the clock ends. So the link itself holds that moment. Whoever opens it, early or late, sees
 * the same time left, to the second.
 *
 * It comes after a #, a part of the address that browsers keep to themselves: not even the
 * place that hosts Nudgeling gets to see it.
 */
/** Quick choices. Any other number of minutes works as well. */
export const LENGTHS = [2, ...ROUNDS]

export type Seat = {
  /** real clock time, in whole seconds, so every phone shows the same number */
  endsAt: number
  minutes: number
  /** what the friend's Biscuit is wearing */
  hat: string | null
}

export const MARK = '#with='

export const wholeSecond = (ms: number) => Math.ceil(ms / 1000) * 1000

export const toCode = ({ endsAt, minutes, hat }: Seat) => `${Math.round(endsAt / 1000).toString(36)}-${minutes}${hat ? `-${hat}` : ''}`

/** Links come from outside: anything that is not exactly a clock is nothing. */
export function fromCode(code: string, now = Date.now()): Seat | null {
  const m = /^([0-9a-z]{6,7})-(\d{1,3})(?:-([a-z]{1,12}))?$/.exec(code)
  if (!m) return null
  const endsAt = parseInt(m[1], 36) * 1000
  const minutes = Number(m[2])
  if (!isRound(minutes)) return null
  // Clocks of phones differ a little. More than that, and the time in the link is made up.
  if (endsAt - now > (minutes + 5) * 60_000) return null
  return { endsAt, minutes, hat: isGift(m[3]) ? m[3] : null }
}

export const linkTo = (seat: Seat, app: string) => `${app}${MARK}${toCode(seat)}`

/** The code in an address, or null when there is none. */
export const codeIn = (hash: string): string | null => (hash.startsWith(MARK) ? hash.slice(MARK.length, MARK.length + 24) : null)
