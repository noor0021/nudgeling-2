/**
 * A note from the browser when a clock runs out and nobody is looking at this page. It is off until
 * somebody switches it on, and only then the browser asks. Without a server it needs the page to be
 * open somewhere, and the settings say so.
 */
export type Leave = 'none' | 'ask' | 'yes' | 'no'

/** none: this browser has no such notes, as on an iPhone outside of an installed app. */
export const mayNotify = (): Leave => (!('Notification' in window) ? 'none' : Notification.permission === 'granted' ? 'yes' : Notification.permission === 'denied' ? 'no' : 'ask')

export async function askNotify(): Promise<Leave> {
  if (mayNotify() === 'ask') await Notification.requestPermission().catch(() => {})
  return mayNotify()
}

export async function notify(text: string, silent: boolean) {
  if (mayNotify() !== 'yes') return
  const how = { body: text, icon: '/icon-192.png', tag: 'time', silent }
  try {
    // Phones only take it from the worker, which also brings the page back (offline.js).
    const worker = await navigator.serviceWorker?.getRegistration()
    if (worker) return await worker.showNotification('Nudgeling', how)
    const note = new Notification('Nudgeling', how)
    note.onclick = () => {
      window.focus()
      note.close()
    }
  } catch {
    // Not possible right now. The words on the page are there anyway.
  }
}
