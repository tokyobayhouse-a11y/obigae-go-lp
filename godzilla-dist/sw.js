// ゴジラずかん v30 - Service Worker
// ページとコードはネット優先(更新が1回目で届く)、画像は保存優先
const CACHE = "godzilla-zukan-v44";
const IMG_CACHE = "godzilla-zukan-img-v34";
const ASSETS = [
  "./",
  "./index.html",
  "./style.css",
  "./app.js",
  "./data.js",
  "./data-stats.js",
  "./sfx.js",
  "./bgm.js",
  "./roar.js",
  "./sim.js",
  "./games.js",
  "./extras.js",
  "./janken.js",
  "./minigames.js",
  "./media.js",
  "./media-manifest.js",
  "./assets/ui/bg.jpg",
  "./assets/ui/logo.webp",
  "./manifest.json",
  "./sounds/godzilla-theme.m4a",
  "./sounds/godzilla-roar.m4a"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE && k !== IMG_CACHE).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  const isImage = url.pathname.includes("/assets/") || url.pathname.includes("/images-old/") || url.pathname.includes("/icons/");
  if (isImage) {
    // 画像は かわらないので 保存したものを さきに
    e.respondWith(
      caches.match(e.request).then(cached => cached || fetch(e.request).then(res => {
        if (res.ok) { const clone = res.clone(); caches.open(IMG_CACHE).then(c => c.put(e.request, clone)).catch(() => {}); }
        return res;
      }))
    );
    return;
  }
  // ページ・プログラムは いつも さいしんを とりにいく(つながらない時だけ 保存したもの)
  e.respondWith(
    fetch(e.request, { cache: "no-cache" }).then(res => {
      if (res.ok && res.type === "basic") {
        const clone = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, clone)).catch(() => {});
      }
      return res;
    }).catch(() => caches.match(e.request).then(c => c || caches.match("./index.html")))
  );
});
