/* Lưu sẵn các file của trang để mở được cả khi mạng chập chờn.
   Mỗi lần sửa code, tăng số phiên bản dưới đây để máy người dùng lấy bản mới. */
const VERSION = 'ntc-v1';
const FILES = ['./', 'index.html', 'hop.html', 'css/app.css', 'js/common.js', 'js/app.js', 'js/docx.js',
  'js/meeting-core.js', 'js/pcm-worklet.js', 'js/hop.js', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/favicon-32.png'];

self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
/* Ưu tiên bản mới trên mạng, mất mạng thì dùng bản đã lưu. Chỉ áp dụng cho file của chính trang. */
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(VERSION).then(x => x.put(e.request, c)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
