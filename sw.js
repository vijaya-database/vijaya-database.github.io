/* VIJAYA DATABASE · sw.js — penyimpan tampilan supaya cepat dibuka & bisa dipasang.
   Data (Supabase) TIDAK PERNAH disimpan di sini: selalu langsung ke server.
   Tampilan: selalu tanya versi terbaru ke GitHub dulu (jadi revisi cukup ganti file yang berubah),
   pakai simpanan hanya kalau internet putus. File menu ikut tersimpan setelah pernah dibuka. */
const VERSI = 'vijaya-v3';
const TAMPILAN = ['./', './index.html', './manifest.json', './ikon-192.png', './ikon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSI).then(c => c.addAll(TAMPILAN)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== VERSI).map(x => caches.delete(x)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // Supabase, font, aset luar: langsung
  e.respondWith(fetch(new Request(e.request.url, { cache: 'no-cache', credentials: 'same-origin' })).then(r => {
    if (r.ok) { const c = r.clone(); caches.open(VERSI).then(x => x.put(e.request, c)); }
    return r;
  }).catch(() => caches.match(e.request).then(r => r || (e.request.mode === 'navigate' ? caches.match('./index.html') : Response.error()))));
});

// Notifikasi HP (web push) dari fungsi server kirim-push
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Vijaya Database', {
    body: d.body || '', icon: './ikon-192.png', badge: './ikon-192.png', tag: 'vd-' + Date.now(), data: { url: d.url || './' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const tuju = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    const menu = new URL(tuju).searchParams.get('menu');
    for (const w of ws) if (w.url.startsWith(self.registration.scope) && 'focus' in w) { w.postMessage({ vdMenu: menu }); return w.focus(); }
    return self.clients.openWindow(tuju);
  }));
});
