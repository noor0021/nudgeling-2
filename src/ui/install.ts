import { useSyncExternalStore } from 'react'

/**
 * Nudgeling on the home screen. Chrome says when it can be installed and then asks for us. On an
 * iPhone people do it themselves, so there we only say how. It is worth it: Safari forgets a page
 * after a week without a visit, but never an app on the home screen.
 */
type Offer = Event & { prompt: () => Promise<unknown> }

const phone = navigator as Navigator & { standalone?: boolean }
const watching = new Set<() => void>()
let offer: Offer | null = null
let inside = matchMedia('(display-mode: standalone)').matches || phone.standalone === true

const change = () => watching.forEach((f) => f())

addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  offer = e as Offer
  change()
})
addEventListener('appinstalled', () => {
  offer = null
  inside = true
  change()
})

const how = () => (inside ? 'inside' : offer ? 'ask' : phone.standalone === false ? 'show' : 'none')

/** inside: it is an app already. ask: `install` opens the question. show: only words can help. */
export const useInstall = () =>
  useSyncExternalStore((f) => {
    watching.add(f)
    return () => watching.delete(f)
  }, how)

export function install() {
  void offer?.prompt()
  offer = null
  change()
}

/** Everything the app needs moves in with it, so it opens without a connection from now on. */
export function moveIn() {
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    addEventListener('load', () => void navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => {}))
  }
  if (inside) void navigator.storage?.persist?.().catch(() => {})
}
