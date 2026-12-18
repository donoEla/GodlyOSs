/* GodlyOS — Ultraviolet config (based on rhenryw/UV-Static-2.0).
   Same-origin file. The Ultraviolet bundle (which defines the global
   `Ultraviolet` and its codecs) is loaded from jsDelivr before this runs.
   Ultraviolet © Titanium Network · transport © Mercury Workshop. */
/* This file's own folder, e.g. "/uv/" at a site root or "/godlyos/uv/" on GitHub Pages.
   In the page it is read from this <script>'s src; in the service worker, from uv/sw.js's location. */
var __uvDir = new URL(".", (self.document && document.currentScript && document.currentScript.src) || self.location.href).pathname;
self.__uv$config = {
  prefix: __uvDir + "service/",
  encodeUrl: Ultraviolet.codec.xor.encode,
  decodeUrl: Ultraviolet.codec.xor.decode,
  handler: "https://cdn.jsdelivr.net/npm/@titaniumnetwork-dev/ultraviolet@3.2.10/dist/uv.handler.js",
  client:  "https://cdn.jsdelivr.net/npm/@titaniumnetwork-dev/ultraviolet@3.2.10/dist/uv.client.js",
  bundle:  "https://cdn.jsdelivr.net/npm/@titaniumnetwork-dev/ultraviolet@3.2.10/dist/uv.bundle.js",
  config:  __uvDir + "uv.config.js",
  sw:      __uvDir + "sw.js",
};
