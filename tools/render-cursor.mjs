#!/usr/bin/env node
/*
 * render-cursor.mjs — render recovered/assets/cursor-flower.svg to a 48x48 transparent PNG
 * (cursor-flower.png), used as the scratch-card cursor in css/style.css.
 * Edit the .svg then re-run:  node tools/render-cursor.mjs
 */
import { launchCDP, sleep } from './_cdp.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';

const here = dirname(fileURLToPath(import.meta.url));
const svg = readFileSync(join(here, '..', 'recovered', 'assets', 'cursor-flower.svg'), 'utf8');
const out = join(here, '..', 'recovered', 'assets', 'cursor-flower.png');
const SIZE = 48;

const wrap = `<!doctype html><html><head><meta charset="utf-8"><style>*{margin:0;padding:0}` +
  `html,body{width:${SIZE}px;height:${SIZE}px}svg{width:${SIZE}px;height:${SIZE}px;display:block}</style></head>` +
  `<body>${svg}</body></html>`;
const wrapPath = join(tmpdir(), 'cursor-wrap.html');
writeFileSync(wrapPath, wrap);

const cdp = await launchCDP({ port: 9412, userDataDir: '/tmp/cdp-render-cursor' });
try {
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: SIZE, height: SIZE, deviceScaleFactor: 1, mobile: false });
  await cdp.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } }); // transparent
  await cdp.send('Page.navigate', { url: 'file://' + wrapPath });
  await cdp.waitLoad();
  await sleep(500);
  const shot = await cdp.send('Page.captureScreenshot', {
    format: 'png', clip: { x: 0, y: 0, width: SIZE, height: SIZE, scale: 1 },
  });
  writeFileSync(out, Buffer.from(shot.result.data, 'base64'));
  console.log('Wrote', out);
} finally {
  cdp.close();
}
process.exit(0);
