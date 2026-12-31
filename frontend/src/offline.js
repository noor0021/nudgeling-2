// Keeps all of Nudgeling on the device, so that it opens on a train, in a cellar, or on a bad day
// for the wifi. The build fills in the two names below (vite.config.ts).
const NAME = 'VERSION'
const FILES = ['FILES']

/** Servers mark files as different for each asker. Ours never are: their names change when they do. */
const here = (what) => caches.match(what, { ignoreVary: true })

self.addEventListener('install', (e) => {
  const fresh = FILES.map((f) => new Request(f, { cache: 'reload' }))
  e.waitUntil(caches.open(NAME).then((c) => c.addAll(fresh)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (e) => {
  const old = caches.keys().then((names) => Promise.all(names.filter((n) => n.startsWith('biscuit-') && n !== NAME).map((n) => caches.delete(n))))
  e.waitUntil(old.then(() => self.clients.claim()))
})

self.addEventListener('fetch', (e) => {
  const { request } = e
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/') || url.pathname.endsWith('.pdf')) return
  e.respondWith(request.mode === 'navigate' ? page(request) : here(request).then((kept) => kept ?? fetch(request)))
})

/** A note that the time is up was tapped: back to the page it came from. */
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const open = self.clients.matchAll({ type: 'window', includeUncontrolled: true })
  e.waitUntil(open.then(([page]) => (page ? page.focus() : self.clients.openWindow('/#/today'))))
})

/** The newest page if the network brings it in three seconds, else the one that is already here. */
async function page(request) {
  const kept = await here('/')
  if (!kept) return fetch(request)
  try {
    const fresh = await Promise.race([fetch(request), new Promise((_, no) => setTimeout(no, 3000))])
    return fresh.ok ? fresh : kept
  } catch {
    return kept
  }
}
