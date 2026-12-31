import { useEffect, useSyncExternalStore } from 'react'
import { aiKnown, aiReady, aiWish, mayAsk, onAi, type By } from '../app/ask.ts'
import { isYoung, useAccount } from '../app/account.ts'
import { get, set, useApp } from '../app/store.ts'
import { Button, Sheet } from '../ui/kit.tsx'

/**
 * Nothing is sent to an AI before someone was told what happens and said yes. Saying no costs
 * nothing: everything works on the phone too. Whoever said at the sign-up that they are under 18 is
 * never asked and never sees it.
 */
let asking: ((yes: boolean) => void) | null = null
/** Each question is a window of its own, so that one that is just closing never takes the next one along. */
let nth = 0
const listeners = new Set<() => void>()
const tell = () => listeners.forEach((f) => f())
const question = () =>
  new Promise<boolean>((done) => {
    asking = done
    nth++
    tell()
  })

const CAN = 'It can sort a messy pile, find smaller steps, and understand what is in the way.'
/** What people are told. It has to be true for whoever answers. */
const WHO: Record<By, { ask: string; what: string; sent: string; name: string; by: string }> = {
  groq: {
    ask: 'Shall an AI help?',
    what: `It is an open model that runs at Groq, a company in the USA. ${CAN}`,
    sent: 'Groq. They don’t train on it. They may store it for up to 30 days, to find errors and misuse.',
    name: 'An AI',
    by: 'an AI at Groq',
  },
  claude: {
    ask: 'Shall Claude help?',
    what: `Claude is an AI made by Anthropic. ${CAN}`,
    sent: 'Anthropic. They don’t train on it and delete it within 30 days, unless a safety rule or the law needs it longer.',
    name: 'Claude',
    by: 'Claude, an AI',
  },
}
export const helper = () => WHO[aiKnown() ?? 'claude']

/** Answers whether the AI may be asked now, after asking the person if that was never settled. */
export async function allowed(): Promise<boolean> {
  if (isYoung() || get().ai === 'off') return false
  const by = await aiReady()
  if (!by) return false
  if (aiWish(get(), by) === 'on') return mayAsk()
  return question()
}

/** The same question for a switch, also after a no. It comes over the page that is there. */
export function openConsent(): Promise<boolean> {
  return isYoung() ? Promise.resolve(false) : question()
}

export function AskFirst() {
  const open = useSyncExternalStore((f) => (listeners.add(f), () => void listeners.delete(f)), () => asking)
  const { adult } = useAccount()
  if (!open || adult === false) return null
  const answer = (ai: 'on' | 'off' | null) => {
    if (ai) set((s) => ({ ...s, ai, aiBy: aiKnown(), aiTried: s.aiTried || ai === 'on' }))
    if (asking === open) asking = null
    tell()
    open(ai === 'on')
  }
  const { ask, what, sent } = helper()
  return (
    <Sheet key={nth} title={ask} onClose={() => answer(null)}>
      <p>{what}</p>
      <ul className="facts">
        <li>What you type for it, or the one task you ask about, is sent to {sent}</li>
        <li>Your Safe Corner, your habits and the rest of your list are never sent.</li>
        <li>It can be wrong. You always have the last word.</li>
        <li>Please leave out full names, addresses and secrets.</li>
      </ul>
      <Button className="gap-m" onClick={() => answer('on')}>
        {adult ? 'Turn it on' : 'I’m 18 or older, turn it on'}
      </Button>
      <Button look="line" className="gap-s" onClick={() => answer('off')}>
        Keep it on my phone
      </Button>
      <p className="note center gap-s">You can change this in Settings. Everything works without it too.</p>
    </Sheet>
  )
}

/**
 * For small print: who does the thinking on this screen. After a no nobody is looked for, except in
 * the settings (`always`): there it has to be possible to say yes again. "none": nobody can be reached.
 * "never": this person is under 18, so no screen says a word about it.
 */
export function useAi(always = false): 'on' | 'new' | 'off' | 'none' | 'never' {
  const young = useAccount().adult === false
  const by = useSyncExternalStore(onAi, aiKnown)
  const wish = useApp((s) => aiWish(s, by))
  useEffect(() => {
    if (!young && (always || wish !== 'off')) void aiReady()
  }, [wish, always, young])
  // Where it can be switched on, it is looked for until it is there.
  useEffect(() => {
    if (!always || by || young) return
    const look = () => !document.hidden && void aiReady(true)
    const t = setInterval(look, 10_000)
    addEventListener('online', look)
    return () => {
      clearInterval(t)
      removeEventListener('online', look)
    }
  }, [always, by, young])
  return young ? 'never' : by ? wish : 'none'
}
