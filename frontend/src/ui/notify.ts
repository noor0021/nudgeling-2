/**
 * A note from the browser when a clock runs out and nobody is looking at this page. It is off until
 * somebody switches it on, and only then the browser asks. Without a server it needs the page to be
 * open in some tab, and the settings say so. Phones stop pages in the background, so the note would
 * come late or never: there it is not offered at all.
 */
export type Leave = 'none' | 'ask' | 'yes' | 'no'

const computer = matchMedia('(any-hover: hover) and (any-pointer: fine)')
const PERMISSION = { granted: 'yes', denied: 'no', default: 'ask' } as const

export const mayNotify = (): Leave => (computer.matches && 'Notification' in window ? PERMISSION[Notification.permission] : 'none')

export async function askNotify(): Promise<Leave> {
  if (mayNotify() === 'ask') await Notification.requestPermission().catch(() => {})
  return mayNotify()
}

export async function notify(text: string, silent: boolean) {
  if (mayNotify() !== 'yes') return
  const how = { body: text, icon: '/icon-192.png', tag: 'time', silent }
  try {
    // From the worker it also works when a browser does not take it from a page (offline.js).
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
