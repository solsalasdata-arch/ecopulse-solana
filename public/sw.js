const CACHE = "ecopulse-v6";
const OPTIONAL_SHELL = ["/", "/manifest.json", "/icons/icon-192.png", "/icons/icon-512.png", "/icons/icon-maskable-512.png", "/icons/apple-touch-icon.png", "/seed/fire.svg", "/seed/frost.svg", "/seed/drought.svg", "/seed/flood.svg"];

const isNextAsset = (url) => url.origin === self.location.origin && url.pathname.startsWith("/_next/static/");

async function installShell() {
  const cache = await caches.open(CACHE);
  const app = await fetch("/app", { cache: "reload" });
  if (!app.ok) throw new Error("Could not precache /app");
  const html = await app.clone().text();
  const assets = [...new Set([...html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g)].map((entry) => entry[1]))];
  await cache.addAll(assets.map((path) => new URL(path, self.location.origin).href));
  await cache.put("/app", app);
  await Promise.allSettled(OPTIONAL_SHELL.map((path) => cache.add(path)));
  await self.skipWaiting();
}

self.addEventListener("install", (e) => e.waitUntil(installShell()));

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith("ecopulse-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (e) => {
  if (e.data?.type !== "cache-next-assets" || !Array.isArray(e.data.urls)) return;
  e.waitUntil(caches.open(CACHE).then((cache) => Promise.allSettled(e.data.urls.map(async (path) => {
    const url = new URL(path, self.location.origin);
    if (isNextAsset(url) && !await cache.match(url.href)) await cache.add(url.href);
  }))));
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  // Static assets: cache-first. Pages: network-first with offline fallback.
  if (isNextAsset(url) || url.pathname.startsWith("/icons/") || url.pathname.startsWith("/seed/")) {
    e.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then(async (res) => {
            if (res.ok) await caches.open(CACHE).then((c) => c.put(req, res.clone())).catch(() => undefined);
            return res;
          }),
      ),
    );
    return;
  }
  if (url.origin === self.location.origin && req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then(async (res) => {
          if (res.ok) await caches.open(CACHE).then((c) => c.put(url.pathname, res.clone())).catch(() => undefined);
          return res;
        })
        .catch(() => caches.match(url.pathname).then((hit) => hit || caches.match("/app"))),
    );
  }
});
