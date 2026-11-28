const VERSION = 'wumiao-v1'
const SHELL = `${VERSION}-shell`
const RUNTIME = `${VERSION}-runtime`
const AUDIO = `${VERSION}-audio`
const PRECACHE = ['/', '/manifest.webmanifest', '/icon.svg', '/icons/icon-192.png', '/icons/icon-512.png']

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api/')) return

  if (url.pathname.startsWith('/audio/')) {
    event.respondWith(caches.open(AUDIO).then(async (cache) => {
      const hit = await cache.match(req)
      if (hit) return hit
      const res = await fetch(req)
      if (res.ok) cache.put(req, res.clone())
      return res
    }))
    return
  }

  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).then((res) => {
      const copy = res.clone()
      caches.open(SHELL).then((c) => c.put('/', copy))
      return res
    }).catch(() => caches.match('/')))
    return
  }

  event.respondWith(caches.match(req).then((hit) => {
    const fetched = fetch(req).then((res) => {
      if (res.ok) caches.open(RUNTIME).then((c) => c.put(req, res.clone()))
      return res
    }).catch(() => hit)
    return hit || fetched
  }))
})
