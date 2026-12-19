#!/usr/bin/env node
/*
 * render-og.mjs — render tools/og.html to recovered/assets/og-image.jpg (1200x630).
 * The OG image has baked-in text, so edit tools/og.html then re-run this.
 *   node tools/render-og.mjs
 */
import { launchCDP, sleep } from './_cdp.mjs';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const ogHtml = join(here, 'og.html');
const out = join(here, '..', 'recovered', 'assets', 'og-image.jpg');

const cdp = await launchCDP({ port: 9411, userDataDir: '/tmp/cdp-render-og' });
try {
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 630, deviceScaleFactor: 1, mobile: false });
  await cdp.send('Page.navigate', { url: 'file://' + ogHtml });
  await cdp.waitLoad();
  await sleep(2500); // let web fonts + background image settle
  const shot = await cdp.send('Page.captureScreenshot', {
    format: 'jpeg', quality: 90, captureBeyondViewport: true,
    clip: { x: 0, y: 0, width: 1200, height: 630, scale: 1 },
  });
  writeFileSync(out, Buffer.from(shot.result.data, 'base64'));
  console.log('Wrote', out, '(' + Math.round(Buffer.from(shot.result.data, 'base64').length / 1024) + ' KB)');
} finally {
  cdp.close();
}
process.exit(0);
