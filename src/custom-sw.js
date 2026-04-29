/* ============================================================
   Food Loop — Service Worker v1.0
   Estrategia: Cache First para assets, Network First para API
   ============================================================ */

const CACHE_NAME = 'foodloop-v1.0.0';
const API_CACHE = 'foodloop-api-v1.0.0';
const OFFLINE_URL = '/offline.html';

const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/offline.html',
  '/manifest.json',
  '/src/main.jsx',
  '/icons/icon-192.svg',
  '/icons/icon-512.svg',
];

// ── Install ──────────────────────────────────────────────────
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      console.log('[SW] Pre-caching static assets');
      return cache.addAll(STATIC_ASSETS).catch(err => {
        // Si falla algún asset no crítico, continuar
        console.warn('[SW] Some assets failed to pre-cache:', err);
      });
    }).then(() => self.skipWaiting())
  );
});

// ── Activate ─────────────────────────────────────────────────
self.addEventListener('activate', event => {
  event.waitUntil(
    Promise.all([
      // Limpiar cachés viejos
      caches.keys().then(keys =>
        Promise.all(
          keys.filter(k => k !== CACHE_NAME && k !== API_CACHE)
              .map(k => { console.log('[SW] Deleting old cache:', k); return caches.delete(k); })
        )
      ),
      self.clients.claim()
    ])
  );
});

// ── Fetch Strategy ───────────────────────────────────────────
self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);

  // Solo manejar HTTP/HTTPS
  if (!url.protocol.startsWith('http')) return;

  // API calls externas (backend en otro puerto) → Network only
  if (url.hostname === '127.0.0.1' && url.port === '4000') {
    event.respondWith(fetch(request));
    return;
  }

  // API calls → Network First con fallback a caché
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/v1/')) {
    event.respondWith(networkFirstStrategy(request));
    return;
  }

  // Assets estáticos → Cache First
  if (request.destination === 'image' ||
      request.destination === 'script' ||
      request.destination === 'style' ||
      request.destination === 'font') {
    event.respondWith(cacheFirstStrategy(request));
    return;
  }

  // Navegación → Network First con offline fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => caches.match(OFFLINE_URL))
    );
    return;
  }

  // Default → Cache First (solo GET)
  event.respondWith(cacheFirstStrategy(request));
});

async function networkFirstStrategy(request) {
  const cache = await caches.open(API_CACHE);
  try {
    const response = await fetch(request.clone());
    if (response.ok) {
      // Cachear respuestas GET de API por 5 min
      if (request.method === 'GET') {
        const responseToCache = response.clone();
        cache.put(request, responseToCache);
      }
    }
    return response;
  } catch (err) {
    const cached = await cache.match(request);
    if (cached) return cached;
    return new Response(
      JSON.stringify({ error: 'Sin conexión', offline: true }),
      { status: 503, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

async function cacheFirstStrategy(request) {
  // No cachear requests que no sean GET
  if (request.method !== 'GET') {
    return fetch(request);
  }

  const cached = await caches.match(request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(CACHE_NAME);
      cache.put(request, response.clone());
    }
    return response;
  } catch (err) {
    return new Response('Asset no disponible offline', { status: 503 });
  }
}

// ── Background Sync ──────────────────────────────────────────
self.addEventListener('sync', event => {
  if (event.tag === 'sync-orders') {
    event.waitUntil(syncPendingOrders());
  }
  if (event.tag === 'sync-inventory') {
    event.waitUntil(syncInventoryUpdates());
  }
});

async function syncPendingOrders() {
  // Recuperar pedidos pendientes del IndexedDB y enviarlos
  console.log('[SW] Syncing pending orders...');
  // Implementación real accedería a IndexedDB
}

async function syncInventoryUpdates() {
  console.log('[SW] Syncing inventory updates...');
}

// ── Push Notifications ───────────────────────────────────────
self.addEventListener('push', event => {
  if (!event.data) return;
  const data = event.data.json();
  const options = {
    body: data.body || 'Nueva notificación de Food Loop',
    icon: '/icons/icon-192.png',
    badge: '/icons/badge-72.png',
    tag: data.tag || 'foodloop-notification',
    data: { url: data.url || '/' },
    actions: data.actions || [],
    vibrate: [100, 50, 100],
    requireInteraction: data.requireInteraction || false,
  };
  event.waitUntil(
    self.registration.showNotification(data.title || 'Food Loop', options)
  );
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = event.notification.data?.url || '/';
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clientList => {
      for (const client of clientList) {
        if (client.url === url && 'focus' in client) return client.focus();
      }
      if (clients.openWindow) return clients.openWindow(url);
    })
  );
});
