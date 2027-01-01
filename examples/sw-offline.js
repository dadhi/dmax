// Zero-build offline-first Service Worker for dmax examples (cache-first immutable /ipfs/ + shell fallback)
const CACHE = 'dmax-offline-v1'
const SHELL = ['./ipfs-local-first.html', './theme.css', './nav.js', '../dmax.js']

self.addEventListener('install', (ev) => {
  ev.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(SHELL).catch(() => {})).then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (ev) => {
  ev.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (ev) => {
  const req = ev.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return

  // Immutable content-addressed /ipfs/<cid> responses: cache-first forever
  if (url.pathname.startsWith('/ipfs/')) {
    ev.respondWith(
      caches.open(CACHE).then((cache) =>
        cache.match(req).then((hit) => hit || fetch(req).then((res) => {
          if (res.ok) cache.put(req, res.clone())
          return res
        }))
      )
    )
    return
  }

  // Shell assets: network-first with cached offline fallback
  ev.respondWith(
    fetch(req).then((res) => {
      if (res.ok) {
        const copy = res.clone()
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {})
      }
      return res
    }).catch(() => caches.match(req))
  )
})

self.addEventListener('message', (ev) => {
  if (ev.data?.type === 'dmax-sw-ping') ev.source?.postMessage?.({ type: 'dmax-sw-pong', cache: CACHE })
})
