# Session Backup — Shreyash & Vaishnavi Wedding Invitation

> **Purpose:** A full handoff record of the Claude Code working session(s) that customized and
> deployed this wedding-invitation site. Read this first to pick up the work later.
>
> **Last updated:** 2026-12-20
> **Branch:** `feature/shreyas-wedding`
> **Live site:** https://shreyashwedsvaishnavi.netlify.app/
> **Repo:** `don44112000/wedding-invite`

---

## 1. What this project is

A **static wedding-invitation website** (vanilla HTML/CSS/JS — no framework, no build step)
customized for a **Maharashtrian / Marathi wedding** of **Shreyash & Vaishnavi**.

- **English only** — no Devanagari.
- **CRITICAL CONSTRAINT (do not violate):** *Keep the original visual design.* The PDF the user
  supplied was used **only for data** (names, dates, venues, events). Do **not** redesign the layout,
  colours, or typography from scratch — only adjust/polish what was already there.
- Original template was a "Mehek & Rohan" invitation (still on `main` as commit `e96809b`); the
  Shreyash & Vaishnavi version lives **only** on `feature/shreyas-wedding`.

### Confirmed event data
- **Couple:** Shreyash & Vaishnavi
- **Haldi:** Sunday, 3 January **2027** · 10 AM onwards
- **Vivah (wedding):** Monday, 4 January **2027** · 12:30 PM
- Year **2027 is confirmed correct** (saved to memory).

---

## 2. Repository layout

```
invite/                     (git root)
├─ recovered/               ← the actual website (this is the deploy output dir)
│  ├─ index.html            ← single-page site
│  ├─ css/style.css
│  ├─ js/main.js
│  └─ assets/
│     ├─ og-image.jpg       (1200×630, ~180 KB — WhatsApp/social share preview)
│     ├─ favicon.svg        ("S&V")
│     ├─ cursor-flower.png  (custom flower cursor)
│     ├─ scene-hero.webp
│     └─ *.ics              (calendar file: Haldi + Vivah)
├─ build-og.mjs             ← deploy-time OG URL injector (rewrites og:image etc. to absolute URLs)
├─ netlify.toml             ← Netlify config
├─ vercel.json              ← Vercel config (buildCommand node build-og.mjs, outputDirectory recovered)
├─ tools/                   ← QA + asset-regeneration tooling (for a future AI agent to take over)
│  ├─ README.md             ← documents everything in tools/
│  ├─ _cdp.mjs              ← headless-Chrome-over-CDP helper (no npm deps, Node v24 built-ins)
│  ├─ render-og.mjs         ← regenerates assets/og-image.jpg from tools/og.html
│  ├─ render-cursor.mjs     ← regenerates the flower cursor PNG
│  ├─ og.html              ← source template for the OG image
│  └─ qa.mjs                ← live-site QA: screenshots each section + fullpage, reports console errors + HTTP≥400
└─ docs/
   └─ SESSION-BACKUP.md     ← this file
```

---

## 3. How to run / resume

### Local preview
```bash
cd "recovered"
python3 -m http.server 5000
# open http://localhost:5000
```

### Regenerate the OG share image (after changing og.html)
```bash
node tools/render-og.mjs      # writes recovered/assets/og-image.jpg
```

### Run QA against the live (or local) site
```bash
node tools/qa.mjs [width] [baseURL] [outDir]
# e.g. node tools/qa.mjs 1200 https://shreyashwedsvaishnavi.netlify.app/
```
See `tools/README.md` for the full tooling guide.

### Push (special credential setup — see §6)
```bash
git -c credential.helper= \
    -c credential.helper='!f() { echo username=don44112000; echo "password=$(gh auth token --user don44112000)"; }; f' \
    push origin feature/shreyas-wedding
```

---

## 4. Deployment

### Current: Netlify (live)
- URL: **https://shreyashwedsvaishnavi.netlify.app/**
- Deploys the `recovered/` directory; build command runs `build-og.mjs` to inject absolute OG URLs.
- Free tier injects an invisible promo HTML comment (harmless). The visible **"Powered by Netlify"
  HUD badge was removed** by the user. (A badge-free setup otherwise requires a paid plan.)
- **To update the live site:** push `feature/shreyas-wedding` → Netlify auto-rebuilds.

### OG / WhatsApp link preview — how it works
- The `og-image.jpg` is a **share preview only**. It is **NOT shown anywhere on the page itself** —
  it appears when the link is pasted into WhatsApp, iMessage, Slack, Twitter/X, etc.
- `build-og.mjs` runs at deploy time and rewrites the relative `assets/og-image.jpg` references in
  `<head>` to **absolute HTTPS URLs** (WhatsApp requires absolute). Resolver order of env vars:
  `SITE_URL` → `URL` → `DEPLOY_PRIME_URL` → `CF_PAGES_URL` → `VERCEL_PROJECT_PRODUCTION_URL` → `VERCEL_URL`.
  It is idempotent and also rewrites `og:url`, `og:image:secure_url`, `twitter:image`, and the canonical link.

### Vercel notes (if switching)
- `vercel.json` is ready: `buildCommand: "node build-og.mjs"`, `outputDirectory: "recovered"`,
  `cleanUrls: true`, `trailingSlash: false`.
- **Static sites do NOT "switch off after 15 minutes"** — that concern applies to serverless
  functions, not static hosting. This site is fully static, so it stays up.
- Framework preset: **"Other"** is correct (no framework).
- **Root directory:** repo root (`./`) — because the build command and `vercel.json` live at root
  and the output is `recovered/`.
- Vercel imports `main` by default. To deploy the feature branch: deploy
  `feature/shreyas-wedding` and set it as the **Production Branch** in project settings, or merge
  the branch into `main`.

### Cloudflare Pages (alternative, no "Powered by" badge)
- Supported via `CF_PAGES_URL` in `build-og.mjs`. Set build command `node build-og.mjs`, output dir
  `recovered`, and pick the `feature/shreyas-wedding` branch.

---

## 5. What was done, in order (change log of the session)

1. **Initial customization** (`2345658`) — Rebuilt the invitation for Shreyash & Vaishnavi from the
   PDF data (names, dates, venues, events); added asset + deploy tooling (`tools/`, `netlify.toml`,
   `vercel.json`, `.gitignore`).
2. **Confirmed year 2027** — saved to memory.
3. **OG image text centering** (`b21e695`) — Re-centered the OG right-column text to match the prior
   layout. Measured glyph ink via canvas `measureText`; re-rendered `og-image.jpg` (centered, ~180 KB).
4. **Favicon shrink** (`b21e695`) — Reduced the "S&V" text so it no longer touches the corners.
5. **Flower cursor on all pointers** (`b21e695`) — The scratch-pad flower now follows **mouse and
   touch on all screens** (was web/mouse only). Implemented as a `position:fixed` follower `<div>`
   that shows on pointer down/move/over and hides on finger lift / leave / reveal.
6. **Mandala centering** (`b21e695`) — The spinning mandala "wheel" under the scratch pad was
   off-center (left-biased). Fixed the over-constrained CSS (`inset:0; margin:auto; height:124%;
   aspect-ratio:1`). Verified both centers at cx=640.
7. **Countdown digit alignment** (`b21e695`) — Digits were gappy in the serif face; switched the
   countdown numbers to the sans font (Nunito, tabular-nums) for clean, even digits.
8. **Hero "&" centering** (`8801c58`) — The script ampersand between the names was colliding with
   "Shreyash" and sitting too high. Measured ink offset (~9.3px) and applied `transform:
   translateY(.2em)`; re-measured offset = 0, visually centered between the two names.
9. **Full text audit** — Extracted all visible text; no typos; names/dates/venues consistent. Two
   minor consistency items flagged (venue order vs timeline order; "10 AM" vs "10:00 AM") — user
   said **"it's fine, no issues."**
10. **Deploy help** — Walked through Vercel/Netlify/Cloudflare questions (see §4). Pushed the branch.
    Removed the Netlify HUD badge.
11. **Live-site inspection** — https://shreyashwedsvaishnavi.netlify.app/ returns HTTP 200, correct
    content, all assets 200, OG/canonical/twitter all absolute, no console errors, no 404s.
12. **Calendar card reworded + IST removed** (`47df394`) — Final change:
    - Calendar card: "Never miss a celebration / Download one calendar file… All times are IST"
      → **"Save Our Dates"** / *"We would be honoured to have you at both the Haldi and the Vivah.
      Add them to your calendar and celebrate this new beginning with us."*
    - **Removed every "IST" / "Indian Standard Time"** label site-wide (countdown note + aria-label,
      functions intro, Haldi/Vivah times) and the one JS comment.
    - Pushed to origin → live.

---

## 6. Important technical notes & gotchas (so you don't re-learn them)

### Git / push credentials
- The repo-local committer is the **personal** account `don44112000` / `don44.112000@gmail.com`.
- The `gh` CLI has **two accounts** logged in; the *active* one is a **work** account, but the repo
  owner is `don44112000`. So a normal `git push` uses the wrong identity.
- The working push uses an **inline credential helper** that fetches the personal token at runtime
  without switching the active `gh` account (see command in §3). The token is fetched at runtime via
  `gh auth token --user don44112000` — **no token is stored in any file or in git history.**
- **Rule:** never push unless the user explicitly asks. Commit and leave the push to the user.

### Headless-Chrome QA tooling (`tools/`)
- Uses Chrome DevTools Protocol over Node's built-in `fetch` + `WebSocket` (Node v24) — **no npm deps.**
- **Screenshot gotcha:** `captureBeyondViewport:true` waits for an animation-free frame, so it
  **hangs on continuously-animating pages** (the ticking countdown). Fix: freeze animations first
  (clear all intervals/timeouts + inject `*{animation:none!important;transition:none!important}`),
  then capture. A 20s `Promise.race` timeout guard is in place.
- `Runtime.evaluate` needs `awaitPromise:true` to await an async in-page function (the `_cdp.mjs`
  `evalJS` helper does **not** set it — call `cdp.send('Runtime.evaluate', {expression,
  returnByValue:true, awaitPromise:true})` directly for promises).

### CSS centering lesson
- Over-constrained absolute positioning (`inset:-12%` + `width/height:124%`) does **not** center —
  left wins, right is ignored. Use `inset:0; margin:auto` (negative auto-margins center even when
  the element is larger than its container).

### Font ink-centering lesson
- To visually center a glyph (not its layout box), measure with canvas `measureText`
  (`actualBoundingBoxAscent/Descent`) and nudge with `transform:translateY()`.

---

## 7. Current state (as of this backup)

- **Branch `feature/shreyas-wedding` is pushed and up to date** with origin at `47df394`.
- Working tree is **clean** (this backup file is the only new/uncommitted item at write time).
- Live Netlify site reflects all changes above.
- **`main` still has the old Mehek & Rohan site** (`e96809b`) — the new site is only on the feature
  branch. Decide later whether to merge to `main`.

---

## 8. Open / possible next steps

- [ ] (Optional) Merge `feature/shreyas-wedding` → `main` if you want `main` to be the live source.
- [ ] (Optional) Move hosting to Cloudflare Pages if you want no "Powered by" trace at all.
- [ ] Nothing else outstanding — the site is customized, polished, QA'd, and deployed.

---

*This document is a handoff summary written from the working session. It is safe to edit and extend
as work continues.*
