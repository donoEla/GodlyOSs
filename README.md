# GodlyOS 2.0 — a liquid-glass, Linux-styled desktop in your browser

Multi-file, no build step. Serve the folder and it boots.

```
index.html     markup + liquid-glass SVG filter + integration hooks
luminos.css    all styling, driven by live --u-* custom properties
luminos.js     kernel, window manager, apps, games, weather, settings
sw.js          real same-origin service worker (offline cache + proxy hook)
```

## What's new in 2.0
- **Liquid glass / acrylic** everywhere — translucent frosted panels, specular sheen, an animated SVG refraction filter (`#lg-refract`), chromatic edges.
- **Full Personalize panel** (Settings → ✨ Personalize) — live sliders for **blur, glass opacity, saturation, refraction, edge glow, animation speed, bounciness, corner radius**, plus selectable **minimize animations** (Genie / Suck / Vacuum / Pop / Slide) and **open animations** (Pop / Fade / Flip / Genie). Saved to localStorage.
- **Genie-lamp minimize** — windows get sucked into their dock icon with bouncy, overshooting easing you control.
- **Real device battery** — the top-bar % tracks your actual battery via the Battery Status API (live charge + charging bolt), with a graceful fallback where the API is unavailable (Firefox/Safari).
- **Weather app** — acrylic, animated (sun orb / falling rain), **live forecasts from open-meteo**. Location resolves in order: precise geolocation (if allowed) → **IP-based location** (no prompt, so it shows the *right* city even when geolocation is denied) → city search → styled offline-demo fallback.

## Performance
Smoothness was tuned deliberately — all motion is transform/opacity and GPU-composited:
- The expensive animated **SVG backdrop refraction is off by default** (toggle it on in Personalize → *Liquid refraction* if you want the richest look and don't mind the GPU cost).
- The **ambient glass sheen** is also an opt-in toggle; by default surfaces use static specular + hover shimmer (no continuous repaint).
- **Backdrop-blur is dropped while a window is being dragged** (swapped for a solid fill), so dragging stays buttery instead of re-blurring every frame.
- Nested backdrop-filters were removed from inner cards (weather tiles, etc.).
If it ever feels heavy on a weak GPU: lower **Blur**, turn **Liquid refraction** and **Ambient sheen** off, and drop **Glass opacity**.
- **Smoothness** — all window/motion animation is transform/opacity only and GPU-composited, so it runs **uncapped at your display's native refresh** (120 / 144 / 240 Hz). You can't force a Hz in a browser, but nothing here is throttled.
- Everything from 1.0: window manager (drag/resize/snap/max), Files, Terminal, Editor, Nova browser, Calculator, Software, 6 distro themes, Activities launcher.

Terminal extras: `set blur|bounce|speed|glass <0-100>`, `theme <name>`, `battery`, `weather`.

## Game libraries
Game Library has three tabs:
1. **⚡ Built-in** — 5 hand-built canvas games (Snake, 2048, Breakout, Pong, Memory). Always work.
2. **🌟 LuminSDK · 1k+** — loads `cdn.jsdelivr.net/gh/luminsdk/script@latest/lumin.min.js` and calls `Lumin.init({container, theme})`. Renders the 1,000+ game catalog live.
3. **🕹️ Zen GS · 1.7k+** — see activation below.

> **Heads-up on the two SDKs in a sandbox:** inside the Claude artifact *preview*, external game scripts are often blocked by CSP, so those two tabs may show a setup note there. They load for real on your own jsDelivr / GitHub Pages / Netlify deployment, where there's no such restriction.

### Activating Zen GS (one paste)
Zen GS (`zengs.lol`) is a self-building obfuscated tag — there's no stable `src` URL to import; the tag *is* the product. I didn't hard-code a specific 8 KB vendor blob into the shipped build (can't verify opaque code I publish on your behalf). To turn it on:

1. Go to **zengs.lol → "Copy tag"**.
2. In `index.html`, uncomment the hooks block and set it before `luminos.js`:
   ```html
   <script>
     window.ZEN_GS_TAG = `PASTE_THE_COPIED_TAG_HERE`;   // 1,700+ games
     // window.LUMIN_PROXY = "wss://your-wisp-host/";    // optional: frame-free external browser
   </script>
   ```
3. Open Game Library → Zen GS. The wall builds right in the window. Style it with `.zg-grid / .zg-card / .zg-cover / .zg-title` (as the vendor documents).

## Host it on cdn.jsdelivr.net
jsDelivr serves **all four files** from a public GitHub repo — multi-file is fine, it resolves each path.

1. Public repo, e.g. `yourname/luminos`, add all four files at the root.
2. Tag a release: `git tag v2.0 && git push --tags`.
3. URLs:
   ```
   https://cdn.jsdelivr.net/gh/yourname/luminos@v2.0/index.html
   https://cdn.jsdelivr.net/gh/yourname/luminos@v2.0/luminos.css
   https://cdn.jsdelivr.net/gh/yourname/luminos@v2.0/luminos.js
   https://cdn.jsdelivr.net/gh/yourname/luminos@v2.0/sw.js
   ```
   The relative `<link>`/`<script src>` and `sw.js` path all resolve correctly because they share that base path.

**Caveat:** a service worker only controls the scope it's served under, and jsDelivr serves everyone from `cdn.jsdelivr.net` — so the **proxy** features of `sw.js` need the app on a domain you control (GitHub Pages / Netlify / Cloudflare Pages, all free). Use jsDelivr for the raw CDN delivery; use Pages when you want the real frame-free proxy. Bump the tag (`@v2.1`) or purge via `purge.jsdelivr.net/gh/...` after changes.

## The frame-free browser (unchanged honesty)
Nova renders without `<iframe>` and its `godly://` pages work offline. Proxying **arbitrary external sites** still needs a **Wisp / bare-server** backend (Ultraviolet or Scramjet) — CORS makes client-only impossible. Deploy Wisp, set `window.LUMIN_PROXY`, and drop the UV/Scramjet handler into the marked spot in `sw.js`. Details in-app at `godly://proxy`.
