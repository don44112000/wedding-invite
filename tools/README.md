# Wedding invitation — tooling

Helper scripts for the **Shreyash & Vaishnavi** wedding invitation. They regenerate the baked-in
images (Open Graph card, scratch-card cursor), screenshot the live site for QA, and inject the
absolute Open Graph URLs needed for WhatsApp/social link previews at deploy time.

Everything here runs on **Node 22+** (uses the built-in `fetch` + `WebSocket`, no `npm install`)
and drives **headless Google Chrome** over the DevTools Protocol. No build step, no dependencies.

> Chrome is found at the usual macOS/Linux paths, or set `CHROME_PATH=/path/to/chrome`.

## Layout

```
recovered/              the actual website (this is what gets published)
  index.html            single page; opens behind a JS "envelope" gate
  css/style.css
  js/main.js            countdown, scratch-to-reveal, scroll animation, envelope
  assets/               illustrations (webp), og-image.jpg, favicon.svg, cursor-flower.{svg,png}
  Shreyash-Vaishnavi-Wedding-Events.ics
tools/                  <-- you are here
build-og.mjs            deploy-time OG URL injector (repo root)
netlify.toml            deploy config (uses build-og.mjs)   -- repo root
vercel.json             deploy config (uses build-og.mjs)   -- repo root
```

The site content comes **only** from the invitation PDF (names, dates, venues, events). English
only, Maharashtrian style, no Devanagari. The year **2027** was inferred (the PDF omits it):
3 Jan 2027 = Sunday (Haldi), 4 Jan 2027 = Monday (Vivah). Confirm the year before printing.

## Run the site locally

```sh
cd recovered && python3 -m http.server 5000
# open http://localhost:5000/
```

## Regenerate the baked-in images

Both images have text/art baked in, so they are rendered from a source file rather than hand-drawn.

- **Open Graph card** (`recovered/assets/og-image.jpg`, 1200×630 JPEG) — the preview shown when the
  link is shared. Edit the template `tools/og.html`, then:
  ```sh
  node tools/render-og.mjs
  ```
  Keep it under ~300 KB (WhatsApp skips larger images). The template pulls the couple illustration
  and pattern from `recovered/assets/` via relative paths.

- **Scratch-card cursor** (`recovered/assets/cursor-flower.png`, 48×48 transparent) — the marigold
  that replaces the mouse pointer over the scratch card. Edit `recovered/assets/cursor-flower.svg`,
  then:
  ```sh
  node tools/render-cursor.mjs
  ```

- **Favicon** (`recovered/assets/favicon.svg`) is a hand-written SVG — edit it directly, no render step.

## QA the live site

`qa.mjs` loads the running site, dismisses the envelope gate, **freezes animations** (so a capture
can't hang on the ticking countdown), and writes per-section + full-page screenshots, then reports
console/runtime errors and any HTTP ≥400 on the site's host.

```sh
# start the server first (see above), then:
node tools/qa.mjs                 # desktop (1280) -> $TMPDIR/wedding-qa/
node tools/qa.mjs 390             # mobile width
node tools/qa.mjs 1280 http://localhost:5000/ ./shots   # width, base URL, output dir
```

Note: Google Maps iframes render **blank in headless Chrome** (no GPU/WebGL) — they work in a real
browser. That's the only expected gap in the screenshots.

## OG / WhatsApp link previews (the deploy-time bit)

A link preview needs an **absolute HTTPS** `og:image` URL on a **publicly reachable** host —
`localhost` and relative paths don't preview. `index.html` ships with relative/placeholder OG URLs;
`build-og.mjs` rewrites them to absolute URLs at deploy time from the host's env vars.

```sh
# what the deploy does automatically:
node build-og.mjs                 # no env -> leaves relative URLs (fine for local)
SITE_URL=https://your-site.example node build-og.mjs   # inject absolute URLs manually
```

It resolves the base URL from, in order: `SITE_URL`, `URL`, `DEPLOY_PRIME_URL`, `CF_PAGES_URL`,
`VERCEL_PROJECT_PRODUCTION_URL`, `VERCEL_URL`. It rewrites `og:image`, `og:url`,
`og:image:secure_url`, `twitter:image`, and the canonical link. It is **idempotent**.

- **Netlify**: `netlify.toml` runs `node build-og.mjs` and publishes `recovered/`. `URL` is set
  automatically.
- **Cloudflare Pages**: set Build command `node build-og.mjs`, Build output directory `recovered`.
  `CF_PAGES_URL` is set automatically. (Lets you pick the production branch during setup.)
- **Vercel**: `vercel.json` runs `node build-og.mjs` and serves `recovered/`. `VERCEL_URL` /
  `VERCEL_PROJECT_PRODUCTION_URL` are set automatically.

After deploying, test the preview with the WhatsApp/Facebook sharing debugger or by pasting the link
into a chat. If the image is stale, WhatsApp caches previews — change the image filename or append a
`?v=2` query to bust it.

## Internals

`_cdp.mjs` is a tiny shared headless-Chrome driver (launch, attach, `send`/`evalJS`/`waitLoad`/
`onEvent`/`close`). The render and QA scripts all build on it.
