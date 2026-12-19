#!/usr/bin/env node
/*
 * build-og.mjs — make social-share (Open Graph / Twitter) tags absolute at deploy time.
 *
 * WhatsApp, Facebook, iMessage, etc. only render a link preview when og:image is an
 * ABSOLUTE https URL on a PUBLIC host. This script rewrites the relative tags in
 * recovered/index.html to absolute URLs, using the deploy's own URL from the hosting
 * platform's environment — so you never hardcode a domain.
 *
 * Base URL resolution (first match wins):
 *   1. SITE_URL              — manual override / custom domain (e.g. https://shreyash-vaishnavi.com)
 *   2. URL                   — Netlify production URL
 *   3. DEPLOY_PRIME_URL      — Netlify branch/preview URL
 *   4. CF_PAGES_URL          — Cloudflare Pages deploy URL
 *   5. VERCEL_PROJECT_PRODUCTION_URL — Vercel stable production domain
 *   6. VERCEL_URL            — Vercel per-deploy URL
 * If none are set (e.g. local dev), the tags are left relative and nothing breaks.
 * Works on Netlify, Cloudflare Pages and Vercel with no config.
 *
 * Usage:
 *   node build-og.mjs                         # auto (the host sets env during build)
 *   SITE_URL=https://your-domain.com node build-og.mjs   # manual, before a drag-and-drop deploy
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const root = dirname(fileURLToPath(import.meta.url));
// Optional first arg: path to the index.html to process (defaults to the site's).
const indexPath = process.argv[2] ? resolve(process.argv[2]) : join(root, 'recovered', 'index.html');

function resolveBase() {
  let u = process.env.SITE_URL || process.env.URL || process.env.DEPLOY_PRIME_URL || process.env.CF_PAGES_URL;
  if (!u && process.env.VERCEL_PROJECT_PRODUCTION_URL) u = 'https://' + process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (!u && process.env.VERCEL_URL) u = 'https://' + process.env.VERCEL_URL;
  if (!u) return null;
  if (!/^https?:\/\//.test(u)) u = 'https://' + u;
  return u.replace(/\/+$/, '');
}

const BASE = resolveBase();
if (!BASE) {
  console.log('[build-og] No deploy URL in env; leaving OG tags relative (fine for local dev).');
  process.exit(0);
}

let html = readFileSync(indexPath, 'utf8');
const before = html;

// 1) make og:image + twitter:image absolute
html = html.replaceAll('content="assets/og-image.jpg"', `content="${BASE}/assets/og-image.jpg"`);

// 2) add og:url right after og:type (once)
if (!html.includes('property="og:url"')) {
  html = html.replace(
    '<meta property="og:type" content="website">',
    `<meta property="og:type" content="website">\n<meta property="og:url" content="${BASE}/">`
  );
}

// 3) add secure_url + type next to og:image (once)
if (!html.includes('og:image:secure_url')) {
  html = html.replace(
    `<meta property="og:image" content="${BASE}/assets/og-image.jpg">`,
    `<meta property="og:image" content="${BASE}/assets/og-image.jpg">\n` +
    `<meta property="og:image:secure_url" content="${BASE}/assets/og-image.jpg">\n` +
    `<meta property="og:image:type" content="image/jpeg">`
  );
}

// 4) real canonical link: replace the placeholder comment (no-op once already replaced)
html = html.replace(
  '<!-- Add <link rel="canonical" href="https://YOUR-REAL-URL/"> once the site is published. -->',
  `<link rel="canonical" href="${BASE}/">`
);

if (html === before) {
  console.log(`[build-og] Nothing to change (already absolute?). BASE=${BASE}`);
} else {
  writeFileSync(indexPath, html);
  console.log(`[build-og] Injected absolute OG/Twitter URLs. BASE=${BASE}`);
}
