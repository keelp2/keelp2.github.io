/* Offline support: app shell cached, data network-first with cached fallback, map tiles cached as viewed. */
const VERSION = "wf-v13";
const SHELL = ["./", "index.html", "app.css", "app.js", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-180.png",
  "vendor/leaflet/leaflet.css", "vendor/leaflet/leaflet.js"];
const DATA = ["data/app/conditions.json", "data/app/lake.json", "data/app/structure.geojson", "data/app/ramps.geojson", "data/app/contours.geojson", "data/app/depth_grid.json", "data/app/depth_meta.json", "data/app/depth.png", "data/app/regulations.json", "data/app/vegetation.png", "data/app/vegetation_meta.json", "data/app/vegetation_beds.geojson"];
const TILE_CACHE = "wf-tiles-2";  // v1 cached failed (opaque 404) tiles
const MAX_TILES = 1500;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL.concat(DATA)).catch(() => c.addAll(SHELL))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== TILE_CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function networkFirst(req) {
  const cache = await caches.open(VERSION);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch (e) {
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    throw e;
  }
}
async function cacheFirst(req, name) {
  const cache = await caches.open(name);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) {
    cache.put(req, res.clone());
    if (name === TILE_CACHE) trim(cache);
  }
  return res;
}
async function trim(cache) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - MAX_TILES; i++) await cache.delete(keys[i]);
}

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  if (url.hostname === "basemap.nationalmap.gov") return e.respondWith(cacheFirst(e.request, TILE_CACHE));
  if (url.pathname.includes("/data/app/")) return e.respondWith(networkFirst(e.request));
  if (url.origin === location.origin) {
    // shell: serve cached copy fast, refresh in background
    return e.respondWith(caches.open(VERSION).then(async (c) => {
      const hit = await c.match(e.request, { ignoreSearch: true });
      const net = fetch(e.request).then((res) => { if (res.ok) c.put(e.request, res.clone()); return res; }).catch(() => hit);
      return hit || net;
    }));
  }
});
