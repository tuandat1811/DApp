/*
 * DApp's service worker: lets the app open without a connection once it has been opened online.
 * Pages: network first, so a new version shows up as soon as there is a connection.
 * Bundles under /_expo/static and /assets have their hash in the name: cache first.
 * Everything else from this site: from the cache at once, refreshed in the background.
 * Other sites (Supabase, recipe sites) are not touched.
 */
const CACHE = 'dapp-v1';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(['/', '/manifest.json'])));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

function store(request, response) {
  if (response.ok && response.type === 'basic') {
    const copy = response.clone();
    caches.open(CACHE).then((cache) => cache.put(request, copy));
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => store(request, response))
        .catch(async () => (await caches.match(request)) ?? (await caches.match('/')) ?? Response.error()),
    );
    return;
  }

  if (url.pathname.startsWith('/_expo/static/') || url.pathname.startsWith('/assets/')) {
    event.respondWith(
      caches.match(request).then((hit) => hit ?? fetch(request).then((response) => store(request, response))),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((hit) => {
      const fresh = fetch(request)
        .then((response) => store(request, response))
        .catch(() => hit ?? Response.error());
      return hit ?? fresh;
    }),
  );
});

/*
 * Reminders and timers, sent by the server when they are due (src/app/api/push+api.ts).
 * Always shows a notification: iPhones take the permission away from apps that do not.
 */
self.addEventListener('push', (event) => {
  let message = {};
  try {
    message = event.data.json();
  } catch {
    // Not readable: still show something.
  }
  event.waitUntil(
    self.registration.showNotification(message.title || 'DApp', {
      body: message.body || '',
      tag: message.tag,
      icon: '/icon-192.png',
    }),
  );
});

/** Tapping one opens the app, or brings it back to the front if it is open. */
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const open = windows[0];
      return open ? open.focus() : self.clients.openWindow('/');
    }),
  );
});
