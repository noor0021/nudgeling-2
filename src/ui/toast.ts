import { useSyncExternalStore } from 'react'
import { set } from '../app/store.ts'
import type { State } from '../app/state.ts'

/** A short word at the edge of the screen, with a way back if something was taken away. */
type Toast = { id: number; text: string; undo?: () => void }

let toast: Toast | null = null
let timer = 0
const listeners = new Set<() => void>()
const tell = () => listeners.forEach((f) => f())

export const useToast = () => useSyncExternalStore((f) => (listeners.add(f), () => void listeners.delete(f)), () => toast)

export function say(text: string, undo?: () => void) {
  clearTimeout(timer)
  toast = { id: Date.now() + Math.random(), text, undo }
  timer = window.setTimeout(hush, undo ? 7000 : 3200)
  tell()
}

export function hush() {
  clearTimeout(timer)
  if (!toast) return
  toast = null
  tell()
}

/** Stays while someone is reaching for it. */
export const hold = () => clearTimeout(timer)
export const release = () => {
  clearTimeout(timer)
  if (toast) timer = window.setTimeout(hush, 2500)
}

/** Something was removed: `putBack` returns only that one thing, so newer changes survive. */
export function offerUndo(text: string, putBack: (s: State) => State) {
  say(text, () => {
    set(putBack)
    hush()
  })
}
