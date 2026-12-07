// Appli La Bôve : notifications et ouverture hors connexion de l'appli (pas du site public).
const CACHE = 'bove-appli-v1';
const COQUILLE = ['/appli', '/appli.css', '/appli.js', '/config.js', '/supabase-2.118.0.js', '/appli-img/facade-or.webp', '/appli-img/icone-192.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(COQUILLE)).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
// toujours la dernière version en ligne ; la copie ne sert que sans réseau
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !COQUILLE.includes(u.pathname)) return;
  e.respondWith(fetch(e.request).then((r) => { const c = r.clone(); if (r.ok) caches.open(CACHE).then((x) => x.put(e.request, c)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (_) { d = { texte: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.titre || 'La Bôve', {
    body: d.texte || '', tag: d.tag || undefined, data: { url: d.url || '/appli' },
    icon: '/appli-img/icone-192.png', badge: '/appli-img/badge.png', lang: 'fr' }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/appli', location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((L) => {
    const w = L.find((c) => new URL(c.url).pathname.startsWith('/appli'));
    if (w) { w.focus(); return w.navigate ? w.navigate(url) : w.postMessage({ aller: url }); }
    return self.clients.openWindow(url);
  }));
});
