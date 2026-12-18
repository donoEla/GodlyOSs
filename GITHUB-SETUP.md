# Putting GodlyOS on GitHub + GitHub Pages

I did **not** take a GitHub token from you, on purpose — a token pasted into chat gets stored in
the conversation transcript, which is exactly the kind of secret-leak you asked me to avoid. `git`
and `gh` also aren't installed on this machine, so there was no safe way for me to push for you.
Here are the two clean ways to do it yourself. Your token never passes through me either way.

The proxy (Ultraviolet) needs a **real deploy with HTTPS and a service worker** — GitHub Pages is
perfect. It will **not** work from the Claude preview pane (that sandbox blocks service workers),
which is why the in-OS browser falls back to a link card there.

---

## Option A — Web upload (no token, no tools, about 5 minutes)

GodlyOS is 115 files, and GitHub's web uploader takes **at most 100 files per upload**, so it goes
in two rounds. Use Chrome or Edge, which let you drag whole folders in.

0. **Unzip** `godlyos.zip` first (right-click → Extract All). Upload the extracted files, not the zip.
1. Go to <https://github.com/new>, name the repo e.g. `godlyos`, keep it **Public**, click
   **Create repository**.
2. On the new repo page click **uploading an existing file**.
3. **Round 1 — everything except `gm`** (18 files). Select these in the extracted folder and drag
   them onto the page together:
   ```
   index.html  luminos.css  luminos.js  lumin-design.js  lumin-extras.js  lumin-files.js
   lumin-sources.js  lumin-shell.js  py-worker.js  js-worker.js  sw.js
   README.md  GITHUB-SETUP.md
   uv/      (the whole folder: uv.config.js, sw.js, baremux-worker.js)
   scram/   (the whole folder: sw.js, baremux-worker.js)
   ```
   Drag `uv` and `scram` **as folders**, so the paths stay `uv/...` and `scram/...`.
   Wait until every file shows in the list, then click **Commit changes**.
4. **Round 2 — the `gm` folder** (97 files: `catalog.json`, the full GameMonetize catalog, plus 96
   cover pictures). Back on the repo page choose **Add file → Upload files**, drag the whole `gm`
   folder in, wait for all 97 to appear, **Commit changes**.
5. Check the repo's main page: you should see `index.html` at the top level next to the `gm`,
   `scram` and `uv` folders. If everything landed inside one extra folder (e.g. `godlyos/`), you
   dragged the parent folder; delete it and upload the *contents* instead.
6. **Settings → Pages → Build and deployment → Source: Deploy from a branch → `main` / `/ (root)` →
   Save.** Wait 1–2 minutes; your desktop is live at `https://<your-user>.github.io/godlyos/`.

**Updating later:** Add file → Upload files, drag in just the changed files (same names), Commit.
GitHub replaces them, and Pages republishes in a minute or two. GodlyOS caches itself for offline
use, so reload twice to see a new version.

## Option B — Git + your token (if you want a real repo workflow)

Run this **on your own machine** (install Git first if needed), in the unzipped folder. Your token
stays on your computer:

```powershell
git init
git add .
git commit -m "GodlyOS web desktop"
# Create an empty repo named godlyos on github.com first, then:
git remote add origin https://github.com/<your-user>/godlyos.git
git branch -M main
git push -u origin main
```
Git will prompt for username + password — paste your **Personal Access Token** as the password.
Create a token at **GitHub → Settings → Developer settings → Fine-grained tokens**, scoped to just
this one repo with **Contents: Read and write**. Then enable Pages as in Option A step 6.
Git has no 100-file limit, so this pushes everything in one go. GitHub Desktop
(<https://desktop.github.com>) does the same with buttons instead of commands.

## Why GitHub Pages and not a jsDelivr link
jsDelivr is a CDN for library files: it sends `.html` as plain text on purpose, so it can't host a
website, and every file it serves shares one origin (`cdn.jsdelivr.net`). GodlyOS keeps accounts and
files in browser storage tied to its origin, so on a shared origin any other page served from
jsDelivr could read or alter them. GitHub Pages gives GodlyOS its own origin and serves it properly.

---

## Turning the proxy ON after deploy
Open **Nova Browser → the `godly://proxy` page** inside GodlyOS and pick an engine:
- **Ultraviolet** (`uv/`) or **Scramjet** (`scram/`) — both are vendored and both need a Wisp backend. The default is
  `wss://anura.pro/`; paste another relay on that page (or change `LUMIN_PROXY_DEFAULT` near the
  top of `index.html`). Public relays come and go; if pages stop loading, try another one.
- Both engines work at a site root or in a subfolder like `https://<you>.github.io/godlyos/`.
- **None** — opens sites in a normal link card (works everywhere, no backend).

The UV runtime itself is loaded from jsDelivr; the small same-origin glue (`uv/uv.config.js`,
`uv/sw.js`, `uv/baremux-worker.js`) is what makes the service worker legal on your own origin.
