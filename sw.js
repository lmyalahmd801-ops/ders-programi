/* Service worker: çevrimdışı kullanım + hızlı açılış.
   - Sayfa gezinmeleri: ağ (3.5 sn zaman aşımı), yoksa önbellekteki uygulama.
   - Diğer istekler: stale-while-revalidate (önce önbellek, arkada güncelle). */
const CACHE = "ders-v2";
const ASSETS = [
  "./",
  "./index.html",
  "./css/styles.css",
  "./js/app.js",
  "./js/store.js",
  "./js/seed.js",
  "./js/sync.js",
  "./js/pdfdb.js",
  "./js/ksdt.js",
  "./js/books.js",
  "./js/book-pages.js",
  "./js/i18n.js",
  "./js/practice-data.js",
  "./js/flashcards-data.js",
  "./js/content.js",
  "./manifest.webmanifest",
  "./icons/favicon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
      .catch((err) => console.warn("Önbelleğe alma başarısız:", err))
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function handleNavigate(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await Promise.race([
      fetch(req),
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 3500)),
    ]);
    if (res && res.ok) cache.put("./index.html", res.clone()).catch(() => {});
    return res;
  } catch {
    const cached = await cache.match("./index.html");
    return cached || Response.error();
  }
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  const isFont = url.hostname.endsWith("fonts.googleapis.com") || url.hostname.endsWith("fonts.gstatic.com");
  if (!sameOrigin && !isFont) return;

  if (req.mode === "navigate") {
    event.respondWith(handleNavigate(req));
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(req);
    const network = fetch(req)
      .then((res) => {
        if (res && (res.ok || res.type === "opaque")) cache.put(req, res.clone()).catch(() => {});
        return res;
      })
      .catch(() => null);
    return cached || (await network) || Response.error();
  })());
});
