#!/usr/bin/env node
/*
 * qa.mjs — screenshot the LIVE site past the envelope gate, and report console errors / 404s.
 *
 * The homepage opens behind an "envelope" overlay that only appears when JS runs, so a plain
 * screenshot just shows the envelope. This tool loads the page, programmatically dismisses the
 * gate (and exposes the scratch date card + reveals scroll-in sections), then captures the
 * cover, each <section>, and a full-page image.
 *
 * Capture note: the page animates continuously (ticking countdown), so we size the viewport to
 * the content and capture with captureBeyondViewport:false — that returns the current compositor
 * surface immediately, instead of waiting for an animation-free frame (which never comes and
 * would hang the capture).
 *
 * Prereq: the site must be running, e.g.  (cd recovered && python3 -m http.server 5000)
 * Usage:
 *   node tools/qa.mjs                      # desktop (1280) against http://localhost:5000/
 *   node tools/qa.mjs 390                  # mobile width
 *   node tools/qa.mjs 1280 http://localhost:5000/ /tmp/shots
 */
import { launchCDP, sleep } from './_cdp.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const width = parseInt(process.argv[2] || '1280', 10);
const baseURL = process.argv[3] || 'http://localhost:5000/';
const outDir = process.argv[4] || join(tmpdir(), 'wedding-qa');
mkdirSync(outDir, { recursive: true });
const mobile = width < 700;
const vh = mobile ? 844 : 900;
const MAX_H = 16000;

const cdp = await launchCDP({ port: 9413, userDataDir: `/tmp/cdp-qa-${width}` });
const errors = [], bad = [];
cdp.onEvent((m) => {
  if (m.method === 'Runtime.exceptionThrown') errors.push('EXCEPTION: ' + (m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text));
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('console.error: ' + m.params.args.map((a) => a.value || a.description || '').join(' '));
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push('LOG: ' + m.params.entry.text);
  if (m.method === 'Network.responseReceived' && m.params.response.status >= 400) bad.push(m.params.response.status + ' ' + m.params.response.url);
});

async function setViewport(w, h) {
  const hh = Math.min(h, MAX_H);
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: w, height: hh, deviceScaleFactor: 1, mobile, screenWidth: w, screenHeight: hh });
}
// beyond=false captures the current viewport surface (used for the cover, before animations are
// frozen); beyond=true captures the whole page (used after freezing, so off-screen sections are
// composited). Timeout guard so a capture can never hang the tool.
async function cap(clip, beyond) {
  const p = cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: !!beyond, ...(clip ? { clip } : {}) });
  const t = sleep(20000).then(() => { throw new Error('captureScreenshot timed out'); });
  return (await Promise.race([p, t])).result.data;
}
async function shoot(name, clip, beyond) {
  const f = join(outDir, name);
  writeFileSync(f, Buffer.from(await cap(clip, beyond), 'base64'));
  console.log('  ' + f);
}

try {
  await cdp.send('Log.enable');
  await cdp.send('Network.enable');
  await setViewport(width, vh);
  await cdp.send('Page.navigate', { url: baseURL });
  await cdp.waitLoad();
  await sleep(1800);

  console.log(`\nScreenshots (${width}px) -> ${outDir}`);
  await shoot(`cover-${width}.png`); // envelope gate (current viewport, animations live)

  // dismiss the gate, expose the date card, force scroll-reveal, and FREEZE animations + timers so
  // the page reaches a stable frame (otherwise captureBeyondViewport waits forever on the ticking
  // countdown / floating petals).
  await cdp.evalJS(`(function(){var r=document.documentElement;r.classList.remove('locked');
    var e=document.getElementById('envelope');if(e){e.classList.add('gone');e.hidden=true;e.style.display='none';}
    var m=document.getElementById('main');if(m)m.inert=false;
    var cv=document.getElementById('scratch-cv');if(cv)cv.remove();
    var dc=document.getElementById('date-card');if(dc)dc.classList.add('revealed');
    document.querySelectorAll('.rv').forEach(function(x){x.classList.add('in');});
    for(var i=1;i<100000;i++){clearInterval(i);clearTimeout(i);}
    var s=document.createElement('style');s.textContent='*,*::before,*::after{animation:none !important;transition:none !important;scroll-behavior:auto !important}';document.head.appendChild(s);
    window.scrollTo(0,0);return 'ok';})()`);
  await sleep(2500); // fonts, decorations, map tiles

  const H = await cdp.evalJS(`Math.ceil(document.documentElement.scrollHeight)`);
  for (const id of ['scratch', 'hero', 'couple', 'countdown', 'functions', 'venue', 'family', 'footer']) {
    const rj = await cdp.evalJS(`(function(){var e=document.getElementById('${id}');if(!e)return null;var r=e.getBoundingClientRect();return JSON.stringify({x:Math.max(0,Math.round(r.left)),y:Math.max(0,Math.round(r.top+scrollY)),w:Math.round(r.width),h:Math.round(r.height)});})()`);
    if (!rj) continue;
    const R = JSON.parse(rj);
    await shoot(`${id}-${width}.png`, { x: R.x, y: R.y, width: R.w, height: Math.min(R.h, 2600), scale: 1 }, true);
  }
  await shoot(`fullpage-${width}.png`, { x: 0, y: 0, width, height: Math.min(H, MAX_H), scale: 1 }, true);

  console.log('\nConsole/runtime errors: ' + (errors.length ? '\n  ' + errors.join('\n  ') : 'none'));
  const localBad = bad.filter((b) => b.includes(new URL(baseURL).host));
  console.log('HTTP >=400 on site host: ' + (localBad.length ? '\n  ' + localBad.join('\n  ') : 'none'));
  console.log('(note: Google Maps iframes render blank in headless Chrome — they work in a real browser)');
} finally {
  cdp.close();
}
process.exit(0);
