/* GodlyOS — Ultraviolet service worker (same-origin; required for frame-free proxying).
   Imports the UV bundle + SW helper from jsDelivr (CORS-enabled) and this app's
   same-origin uv.config.js. Must be served over HTTPS or on localhost to register. */
importScripts("https://cdn.jsdelivr.net/npm/@titaniumnetwork-dev/ultraviolet@3.2.10/dist/uv.bundle.js");
importScripts("uv.config.js");   // relative to this file, so it works in a subfolder too
importScripts("https://cdn.jsdelivr.net/npm/@titaniumnetwork-dev/ultraviolet@3.2.10/dist/uv.sw.js");

const sw = new UVServiceWorker();

self.addEventListener("fetch", (event) => {
  event.respondWith(
    (async () => {
      try {
        if (event.request.url.startsWith(location.origin + __uv$config.prefix)) {
          return await sw.fetch(event);
        }
      } catch (e) {}
      return await fetch(event.request);
    })()
  );
});

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
