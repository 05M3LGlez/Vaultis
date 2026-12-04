const CACHE_PREFIX = "orionguard-shell-";
const CACHE_NAME = `${CACHE_PREFIX}v0.7.0`;
const MANIFEST_URL = "./offline-assets.json";

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const response = await fetch(MANIFEST_URL, { cache: "no-store" });
    if (!response.ok) throw new Error("No se pudo descargar el manifiesto offline.");
    const manifest = await response.json();
    if (!Array.isArray(manifest.assets) || manifest.assets.length < 4) {
      throw new Error("El manifiesto offline no contiene los recursos de la aplicación.");
    }
    const assets = [...new Set(manifest.assets)];
    if (!assets.includes("./index.html") || !assets.includes("./sw.js")) {
      throw new Error("El manifiesto offline no contiene el shell obligatorio.");
    }
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(assets);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => (key.startsWith(CACHE_PREFIX) || key.startsWith("vaultis-shell-")) && key !== CACHE_NAME)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response.ok && response.type === "basic") await cache.put(request, response.clone());
      return response;
    } catch {
      if (request.mode === "navigate") return (await cache.match("./index.html")) || Response.error();
      return Response.error();
    }
  })());
});
