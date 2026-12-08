
"use strict";

const CACHE_NAME = "refah-tools-secure-v3";
const SQL_LIBRARY = "https://cdn.jsdelivr.net/npm/sql.js@1.17.0/dist/sql-wasm-inline.js";
const APP_FILES = ["./", "./index.html", "./manifest.webmanifest", "./icon.svg"];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(APP_FILES);

    // Best effort: cache the pinned SQLite library for offline use.
    try {
      const request = new Request(SQL_LIBRARY, {
        mode: "cors",
        credentials: "omit"
      });

      const response = await fetch(request);

      if (response.ok && response.type !== "opaque") {
        await cache.put(request, response.clone());
      }
    } catch (error) {
      // First online visit can retry this request via the fetch handler.
      console.warn(
        "SQLite library will be cached on first successful request.",
        error
      );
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
          key.startsWith("refah-tools-") &&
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
  const sameOrigin = url.origin === self.location.origin;
  const isSqlLibrary = url.href === SQL_LIBRARY;

  if (!sameOrigin && !isSqlLibrary) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);

    if (cached) return cached;

    try {
      const response = await fetch(request);

      if (response && response.ok && response.type !== "opaque") {
        await cache.put(request, response.clone());
      }

      return response;

    } catch (error) {
      if (request.mode === "navigate") {
        return (
          await cache.match("./index.html")
        ) || new Response("صفحه آفلاین در دسترس نیست.", {
          status: 503
        });
      }

      return new Response(
        "این فایل هنوز برای استفاده آفلاین ذخیره نشده است.",
        {
          status: 503,
          headers: {
            "Content-Type": "text/plain; charset=utf-8"
          }
        }
      );
    }
  })());
});
