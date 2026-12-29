import { useEffect, useState, useSyncExternalStore } from 'react'
import { aiKnown, aiReady, mayAsk } from '../app/ask.ts'
import { get, set, useApp } from '../app/store.ts'
import { Button, Sheet } from '../ui/kit.tsx'

/**
 * Nothing is sent to an AI before someone was told what happens and said yes. Saying no costs
 * nothing: everything works on the phone too.
 */
let asking: ((yes: boolean) => void) | null = null
const listeners = new Set<() => void>()
const tell = () => listeners.forEach((f) => f())

/** Answers whether Claude may be asked now, after asking the person if that was never settled. */
export async function allowed(): Promise<boolean> {
  if (get().ai === 'off' || !(await aiReady())) return false
  if (get().ai === 'on') return mayAsk()
  return new Promise((done) => {
    asking = done
    tell()
  })
}

export function openConsent(): Promise<boolean> {
  return new Promise((done) => {
    asking = done
    tell()
  })
}

export function AskFirst() {
  const open = useSyncExternalStore((f) => (listeners.add(f), () => void listeners.delete(f)), () => asking)
  if (!open) return null
  const answer = (ai: 'on' | 'off' | null) => {
    if (ai) set((s) => ({ ...s, ai }))
    asking = null
    tell()
    open(ai === 'on')
  }
  return (
    <Sheet title="Shall Claude help?" onClose={() => answer(null)}>
      <p>Claude is an AI made by Anthropic. It can sort a messy pile, find smaller steps, and understand what is in the way.</p>
      <ul className="facts">
        <li>What you type for it, or the one task you ask about, is sent to Anthropic. They don’t train on it and delete it within 30 days, unless a safety rule or the law needs it longer.</li>
        <li>Your Safe Corner, your habits and the rest of your list are never sent.</li>
        <li>It can be wrong. You always have the last word.</li>
        <li>Please leave out full names, addresses and secrets.</li>
      </ul>
      <Button className="gap-m" onClick={() => answer('on')}>
        I’m 18 or older, turn it on
      </Button>
      <Button look="line" className="gap-s" onClick={() => answer('off')}>
        Keep it on my phone
      </Button>
      <p className="note center gap-s">You can change this in Settings. Everything works without it too.</p>
    </Sheet>
  )
}

/** For small print: who does the thinking on this screen. */
export function useAi(): 'on' | 'new' | 'off' | 'none' {
  const wish = useApp((s) => s.ai)
  const [ready, setReady] = useState(aiKnown())
  useEffect(() => {
    if (wish !== 'off') void aiReady().then(setReady)
  }, [wish])
  return ready ? wish : 'none'
}
