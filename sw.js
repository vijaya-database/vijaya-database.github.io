/* VIJAYA DATABASE · sw.js — penyimpan tampilan supaya cepat dibuka & bisa dipasang.
   Data (Supabase) TIDAK PERNAH disimpan di sini: selalu langsung ke server.
   Tampilan: selalu tanya versi terbaru ke GitHub dulu (jadi revisi cukup ganti file yang berubah),
   pakai simpanan hanya kalau internet putus. File menu ikut tersimpan setelah pernah dibuka. */
const VERSI = 'vijaya-v2';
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
