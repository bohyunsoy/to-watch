const CACHE = 'to-watch-shell-v1'
async function saveShell() {
  const cache = await caches.open(CACHE)
  const shell = await fetch('/', { cache: 'reload' })
  if (!shell.ok) throw Error('Shell unavailable')
  const html = await shell.clone().text()
  const assets = [
    ...new Set(
      [...html.matchAll(/["'](\/_next\/static\/[^"'\s\\]+?\.(?:js|css))[^"']*["']/g)].map(
        (match) => match[1],
      ),
    ),
  ]
  await cache.addAll([
    '/manifest.webmanifest',
    '/icon-192.png',
    '/icon-512.png',
    '/posters/76.jpg',
    '/posters/666277.jpg',
    '/posters/976893.jpg',
    '/posters/194.jpg',
    '/posters/37165.jpg',
    '/posters/152601.jpg',
    ...(html.includes('src="/app.js"') ? ['/app.js', '/app.css'] : []),
    ...assets,
  ])
  await cache.put('/', shell)
}
self.addEventListener('install', (event) =>
  event.waitUntil(saveShell().then(() => self.skipWaiting())),
)
self.addEventListener('activate', (event) =>
  event.waitUntil(
    Promise.all([
      caches
        .keys()
        .then((keys) =>
          Promise.all(
            keys
              .filter((key) => key.startsWith('to-watch-shell-') && key !== CACHE)
              .map((key) => caches.delete(key)),
          ),
        ),
      self.clients.claim(),
    ]),
  ),
)
self.addEventListener('fetch', (event) => {
  const request = event.request,
    url = new URL(request.url)
  if (request.method !== 'GET' || url.pathname.startsWith('/api/')) return
  if (request.mode === 'navigate' && url.origin === location.origin) {
    event.respondWith(
      fetch(request)
        .then(async (response) => {
          if (response.ok && url.pathname === '/')
            await (await caches.open(CACHE)).put('/', response.clone())
          return response
        })
        .catch(async () => (await caches.match('/')) || Response.error()),
    )
    return
  }
  if (
    (url.origin === location.origin &&
      (url.pathname === '/app.js' || url.pathname === '/app.css' ||
        url.pathname.startsWith('/_next/static/') ||
        url.pathname.startsWith('/posters/') ||
        url.pathname.startsWith('/icon-'))) ||
    url.hostname === 'image.tmdb.org'
  ) {
    event.respondWith(
      caches.match(request).then(async (cached) => {
        if (cached) return cached
        const response = await fetch(request)
        if (response.ok || response.type === 'opaque')
          await (await caches.open(CACHE)).put(request, response.clone())
        return response
      }),
    )
  }
})
self.addEventListener('push', (event) => {
  if (!event.data) return
  const data = event.data.json()
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      tag: data.tag,
      icon: '/icon-192.png',
    }),
  )
})
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const current = windows.find((client) => client.url === new URL('/', location.origin).href)
      if (current) await current.focus()
      else await self.clients.openWindow('/')
    })(),
  )
})
