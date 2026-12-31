import { useSyncExternalStore } from 'react'

/**
 * Nudgeling on the home screen. Chrome says when it can be installed and then asks for us. On an
 * iPhone people do it themselves, so there we only say how. It is worth it: Safari forgets a page
 * after a week without a visit, but never an app on the home screen.
 */
type Offer = Event & { prompt: () => Promise<{ outcome: 'accepted' | 'dismissed' } | undefined> }

const phone = navigator as Navigator & { standalone?: boolean }
const watching = new Set<() => void>()
let offer: Offer | null = null
let inside = matchMedia('(display-mode: standalone)').matches || phone.standalone === true
/** An iPhone or an iPad. Safari on a Mac knows the word `standalone` as well, but nobody can touch a Mac. */
const apple = phone.standalone !== undefined && navigator.maxTouchPoints !== 0
/** A mouse, and not an iPad with one: then the phone is somewhere else, and has to scan a code. */
export const onComputer = matchMedia('(hover: hover) and (pointer: fine)').matches && !apple

const change = () => watching.forEach((f) => f())

addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  offer = e as Offer
  change()
})
const movedIn = () => {
  offer = null
  inside = true
  change()
}
addEventListener('appinstalled', movedIn)

const how = () => (inside ? 'inside' : offer ? 'ask' : apple ? 'show' : 'none')

/**
 * inside: it is an app already. ask: `install` opens the question. show: an iPhone, only words can help.
 * none: Chrome has not said anything yet, which can take half a minute on a first visit, or never will.
 */
export const useInstall = () =>
  useSyncExternalStore((f) => {
    watching.add(f)
    return () => watching.delete(f)
  }, how)

export function install() {
  const asks = offer
  offer = null
  change()
  void asks?.prompt().then((a) => a?.outcome === 'accepted' && movedIn())
}

/** Everything the app needs moves in with it, so it opens without a connection from now on. */
export function moveIn() {
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    addEventListener('load', () => void navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => {}))
  }
  if (inside) void navigator.storage?.persist?.().catch(() => {})
}
