
const CACHE_NAME = "holoo-mobile-v1";

const SQL_LIBRARY =
  "https://cdn.jsdelivr.net/npm/sql.js@1.17.0/dist/sql-wasm-inline.js";

const APP_FILES = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon.svg",
  SQL_LIBRARY
];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);

    // Cache app files first.
    await cache.addAll(
      APP_FILES.filter(url => !url.includes("cdn.jsdelivr.net"))
    );

    // Cache SQLite library. If CDN is temporarily unavailable,
    // the worker can still install and retry on the next request.
    try {
      await cache.add(SQL_LIBRARY);
    } catch (error) {
      console.warn("SQLite library was not cached yet:", error);
    }

    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();

    await Promise.all(
      keys
        .filter(key =>
          key.startsWith("holoo-mobile-") &&
          key !== CACHE_NAME
        )
        .map(key => caches.delete(key))
    );

    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") return;

  const url = new URL(request.url);

  const isAppFile = url.origin === self.location.origin;
  const isSqlLibrary = url.href === SQL_LIBRARY;

  if (!isAppFile && !isSqlLibrary) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);

    if (cached) return cached;

    try {
      const response = await fetch(request);

      if (response.ok || response.type === "opaque") {
        await cache.put(request, response.clone());
      }

      return response;

    } catch (error) {
      if (request.mode === "navigate") {
        return (
          await cache.match("./index.html") ||
          await cache.match("./")
        );
      }

      return new Response("اتصال اینترنت وجود ندارد و فایل ذخیره نشده است.", {
        status: 503,
        headers: {
          "Content-Type": "text/plain; charset=utf-8"
        }
      });
    }
  })());
});
