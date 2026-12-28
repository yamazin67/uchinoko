/* ホーム画面に置いたアプリの裏方。お知らせを出すことと、電波がなくてもひらけるようにすること */
const BOX = 'uchinoko-1'; // アイコンなどを変えたら、番号をふやす

// 画面と、画面が使うファイルを端末にしまう。全部そろってから入れかえるので、途中で切れても前のものでひらける
async function keep(page) {
  const box = await caches.open(BOX);
  const r = page || (await fetch('/', { cache: 'no-store' }));
  if (!r.ok) return;
  const text = await r.clone().text();
  const need = [...text.matchAll(/(?:src|href)="(\/[^"]+)"/g)].map((m) => m[1]);
  if (!need.some((u) => u.startsWith('/_expo/'))) return;
  for (const u of need) {
    if (await box.match(u)) continue;
    const f = await fetch(u);
    if (!f.ok) return;
    await box.put(u, f);
  }
  await box.put('/', r);
  for (const k of await box.keys()) {
    const p = new URL(k.url).pathname;
    if (p !== '/' && !need.includes(p)) await box.delete(k);
  }
}
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(keep().catch(() => {})); });
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== BOX) await caches.delete(k);
  await self.clients.claim();
})()));

const wait = (ms) => new Promise((_, no) => setTimeout(() => no(new Error('time')), ms));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin) return;
  if (e.request.mode === 'navigate' && u.pathname === '/') {
    e.respondWith((async () => {
      const old = await caches.match('/', { cacheName: BOX });
      const net = fetch(e.request);
      try {
        const r = await (old ? Promise.race([net, wait(3000)]) : net);
        if (r.ok) e.waitUntil(keep(r.clone()).catch(() => {}));
        return r.ok || !old ? r : old;
      } catch (x) {
        if (old) return old;
        throw x;
      }
    })());
  } else if (u.pathname.startsWith('/_expo/static/') || /^\/[\w-]+\.(png|webmanifest)$/.test(u.pathname)) {
    e.respondWith(caches.match(u.pathname, { cacheName: BOX }).then((r) => r || fetch(e.request)));
  }
});

self.addEventListener('push', (e) => {
  let x = {};
  try { x = e.data.json(); } catch { /* 題だけ出す */ }
  e.waitUntil(self.registration.showNotification(x.t || 'うちの子ノート', { body: x.b || '', icon: '/icon-192.png', tag: x.g || undefined, renotify: x.g ? true : undefined, data: { d: x.d || '' } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const d = /^\d{4}-\d\d-\d\d$/.test(e.notification.data?.d) ? e.notification.data.d : '';
  e.waitUntil((async () => {
    const [w] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (!w) return self.clients.openWindow('/' + (d ? '?d=' + d : ''));
    await w.focus();
    if (d) w.postMessage({ d });
  })());
});
