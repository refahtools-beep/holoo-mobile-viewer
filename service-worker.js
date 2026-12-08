"use strict";

const CACHE_NAME = "refah-tools-secure-v5";
const SQL_LIBRARY = "https://cdn.jsdelivr.net/npm/sql.js@1.17.0/dist/sql-wasm-inline.js";
const APP_FILES = ["./", "./index.html", "./manifest.webmanifest", "./icon.svg"];

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(APP_FILES);

    try {
      const req = new Request(SQL_LIBRARY, {
        mode: "cors",
        credentials: "omit"
      });

      const res = await fetch(req);

      if (res.ok && res.type !== "opaque") {
        await cache.put(req, res.clone());
      }
    } catch (e) {
      console.warn(
        "SQLite library will be cached after first successful load.",
        e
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
        .filter(k => k.startsWith("refah-tools-") && k !== CACHE_NAME)
        .map(k => caches.delete(k))
    );

    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const req = event.request;

  if (req.method !== "GET") return;

  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  const isSql = url.href === SQL_LIBRARY;

  if (!sameOrigin && !isSql) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(req);

    if (cached) return cached;

    try {
      const res = await fetch(req);

      if (res && res.ok && res.type !== "opaque") {
        await cache.put(req, res.clone());
      }

      return res;
    } catch (e) {
      if (req.mode === "navigate") {
        return (
          (await cache.match("./index.html")) ||
          new Response("صفحه آفلاین در دسترس نیست.", {
            status: 503
          })
        );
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
