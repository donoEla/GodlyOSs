/* GodlyOS — Ultraviolet config (based on rhenryw/UV-Static-2.0).
   Same-origin file. The Ultraviolet bundle (which defines the global
   `Ultraviolet` and its codecs) is loaded from jsDelivr before this runs.
   Ultraviolet © Titanium Network · transport © Mercury Workshop. */
self.__uv$config = {
  prefix: "/uv/service/",
  encodeUrl: Ultraviolet.codec.xor.encode,
  decodeUrl: Ultraviolet.codec.xor.decode,
  handler: "https://cdn.jsdelivr.net/npm/@titaniumnetwork-dev/ultraviolet@3.2.10/dist/uv.handler.js",
  client:  "https://cdn.jsdelivr.net/npm/@titaniumnetwork-dev/ultraviolet@3.2.10/dist/uv.client.js",
  bundle:  "https://cdn.jsdelivr.net/npm/@titaniumnetwork-dev/ultraviolet@3.2.10/dist/uv.bundle.js",
  config:  "/uv/uv.config.js",
  sw:      "/uv/sw.js",
};
