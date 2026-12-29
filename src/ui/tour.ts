import { useSyncExternalStore } from 'react'
import type { Route } from './route.ts'

/**
 * What the app shows while Biscuit leads somebody through it (screens/Tour.tsx). The address stays
 * the same all the time, so the Back button of the browser leaves the whole tour.
 */
export type View = { on: Route; arg: string | null; side: boolean; tabs: boolean }

let view: View | null = null
const watching = new Set<() => void>()

export const getView = () => view
export function setView(next: View | null) {
  view = next
  for (const f of watching) f()
}
export const useView = () => useSyncExternalStore((f) => (watching.add(f), () => void watching.delete(f)), getView)
