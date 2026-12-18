/* ==================================================================
   GodlyOS service worker — sw.js
   Real same-origin service worker (required for a true frame-free
   proxy; a blob SW cannot control navigations).

   Out of the box it provides offline caching of the shell.
   To turn Nova into a real frame-free web proxy, drop an Ultraviolet
   or Scramjet handler into the fetch listener below and point it at
   your Wisp / bare-server backend (window.LUMIN_PROXY).
   ================================================================== */

const CACHE = "godlyos-v9";
const SHELL = ["./", "index.html", "luminos.css", "luminos.js", "lumin-design.js","lumin-extras.js","lumin-files.js","lumin-sources.js","lumin-shell.js","py-worker.js","js-worker.js"];

self.addEventListener("install", e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL).catch(() => {})));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);

  // ---- PROXY HOOK -------------------------------------------------
  // Ultraviolet / Scramjet register their own prefix here, e.g. "/service/".
  // if (url.pathname.startsWith("/service/")) {
  //   e.respondWith(uv.fetch(e));   // <- your proxy's handler
  //   return;
  // }
  // -----------------------------------------------------------------

  // the proxy folders have their own service workers (uv/sw.js, scram/sw.js)
  if (/\/(uv|scram)\//.test(url.pathname.slice(new URL(".", self.location.href).pathname.length - 1))) return;

  // same-origin shell: network-first (so updates land immediately), cache as offline fallback
  if (url.origin === location.origin && e.request.method === "GET") {
    e.respondWith(
      fetch(e.request).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
        return res;
      }).catch(() => caches.match(e.request))
    );
  }
  // cross-origin (CDN scripts, open-meteo, etc.): straight to network
});
