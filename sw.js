// 꽂다 서비스 워커 — 앱으로 설치(TWA · 홈 화면)하려면 있어야 하고, 인터넷이 끊겨도 첫 화면을 열 수 있게 해요.
// · 화면(HTML): 늘 네트워크 먼저 → 안 되면 저장해 둔 첫 화면
// · 같은 주소의 css · js · 이미지: ?v= 가 붙은 파일은 저장해 둔 게 있으면 그대로 써요(다시 받지 않아요 · 바뀌면 ?v= 가 바뀌어요).
//   ?v= 가 없는 파일(아이콘 등)은 저장해 둔 것을 바로 쓰고 뒤에서 새로 받아요
// · 다른 서버(Supabase · 결제 · 책 검색 · 지도)는 손대지 않아요
const CACHE = 'kkotda-v2';
const SHELL = ['/', '/index.html', '/manifest.webmanifest', '/img/icon.svg', '/img/icon-192.png', '/img/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => {}));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (req.mode === 'navigate'){
    e.respondWith(fetch(req).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put('/index.html', c)).catch(() => {}); return r; })
      .catch(() => caches.match('/index.html').then(r => r || caches.match('/'))));
    return;
  }
  if (/\.(css|js|png|jpg|jpeg|svg|webp|webmanifest|woff2?)$/.test(url.pathname) && !url.pathname.startsWith('/supabase/')){
    e.respondWith(caches.open(CACHE).then(async c => {
      const hit = await c.match(req);
      if (hit && url.search) return hit;   // 버전이 붙은 파일은 바뀌지 않아요: 데이터를 아껴요
      const net = fetch(req).then(r => {
        if (r.ok){ c.put(req, r.clone()).catch(() => {});
          if (url.search) c.keys().then(ks => ks.forEach(k => { const u = new URL(k.url); if (u.pathname === url.pathname && u.search !== url.search) c.delete(k); })); }   // 옛 버전은 지워요
        return r; }).catch(() => hit);
      return hit || net;
    }));
  }
});
