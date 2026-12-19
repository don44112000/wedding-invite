/*
 * _cdp.mjs — tiny headless-Chrome driver over the DevTools Protocol.
 * Uses Node's built-in fetch + WebSocket (Node 22+). No npm dependencies.
 * Shared by the render-* and qa scripts in this folder.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  ].filter(Boolean);
  for (const p of candidates) if (existsSync(p)) return p;
  throw new Error('Chrome not found. Install Chrome or set CHROME_PATH.');
}

/* Launch headless Chrome, attach to a page target, and return helpers. */
export async function launchCDP({ port = 9222, userDataDir } = {}) {
  const args = [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
    '--allow-file-access-from-files',
    `--remote-debugging-port=${port}`,
    ...(userDataDir ? [`--user-data-dir=${userDataDir}`] : []),
    'about:blank',
  ];
  const chrome = spawn(findChrome(), args, { stdio: 'ignore' });

  let wsUrl;
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/json/version`);
      const j = await r.json();
      if (j.webSocketDebuggerUrl) { wsUrl = j.webSocketDebuggerUrl; break; }
    } catch {}
    await sleep(200);
  }
  if (!wsUrl) { chrome.kill('SIGKILL'); throw new Error('Chrome CDP endpoint not ready'); }

  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

  let id = 0;
  const pending = new Map();
  let sessionId = null;
  const events = [];
  const listeners = [];
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    else if (m.method) { events.push(m); listeners.forEach((fn) => fn(m)); }
  };
  const send = (method, params = {}) => new Promise((res) => {
    const _id = ++id; pending.set(_id, res);
    const msg = { id: _id, method, params };
    if (sessionId) msg.sessionId = sessionId;
    ws.send(JSON.stringify(msg));
  });

  const { result: targets } = await send('Target.getTargets');
  const target = targets.targetInfos.find((t) => t.type === 'page');
  sessionId = (await send('Target.attachToTarget', { targetId: target.targetId, flatten: true })).result.sessionId;
  await send('Page.enable');
  await send('Runtime.enable');

  const evalJS = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true });
    if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.text || 'eval error');
    return r.result.result.value;
  };
  const waitLoad = async (ms = 9000) => {
    const t = Date.now();
    while (Date.now() - t < ms) { if (events.some((e) => e.method === 'Page.loadEventFired')) return; await sleep(150); }
  };
  const onEvent = (fn) => listeners.push(fn);
  const close = () => { try { ws.close(); } catch {} chrome.kill('SIGKILL'); };

  return { send, evalJS, waitLoad, onEvent, events, close };
}
