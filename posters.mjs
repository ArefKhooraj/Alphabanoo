// Takes the "posters": pictures of the 3D store as it first appears (the night street, and the hall for a visitor who
// starts inside), for a few screen shapes. index.html shows the right one the moment the page opens, and the live 3D
// store fades in over it once it is ready, so a visitor never looks at a loader.
// Run again whenever the look of the street or the hall changes (a new season's decorations, say):
//   npm run build && npm run posters
// Needs Google Chrome (or set CHROME to another Chromium browser).
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)));
const OUT = join(ROOT, 'assets/img/poster');
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';

// The screen shapes (width ÷ height × 100). The 3D view frames the store to fit the screen, which a picture cropped to
// fill it does not quite do: a close shape keeps the swap to the live store unnoticeable. index.html picks the nearest
// (keep its list in step with this one).
const ASPECTS = [200, 178, 160, 145, 130, 115, 100, 85, 72, 60, 52, 46];
const SHAPES = ASPECTS.map((a) => {
  const r = a / 100;
  // at a usual window size: the header and the board labels keep their size in pixels, so the size matters too
  if (r >= 1.2) return { name: a, width: Math.round(864 * r), height: 864, dpr: 1.25 }; // desktop
  if (r >= 0.7) return { name: a, width: Math.round(1000 * r), height: 1000, dpr: 1.5, mobile: true }; // tablet
  return { name: a, width: 390, height: Math.round(390 / r), dpr: 2, mobile: true }; // phone
});
const VIEWS = ['street', 'hall'];

// ---------- a small static server for the template ----------
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png', '.map': 'application/json' };
const server = createServer(async (req, res) => {
  const path = normalize(join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  try {
    const file = path.endsWith('\\') || path.endsWith('/') ? join(path, 'index.html') : path;
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;

// ---------- Chrome, driven over the DevTools protocol ----------
const profile = await mkdtemp(join(tmpdir(), 'ab-posters-'));
const PORT = 9400 + Math.floor(Math.random() * 400);
const chrome = spawn(CHROME, [`--user-data-dir=${profile}`, `--remote-debugging-port=${PORT}`, '--headless=new', '--no-first-run', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let targets;
for (let i = 0; i < 60 && !targets; i++) {
  try {
    targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
  } catch {
    await sleep(250);
  }
}
if (!targets) throw new Error(`could not start ${CHROME}`);
const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const pending = new Map();
ws.onmessage = (m) => {
  const d = JSON.parse(m.data);
  if (d.id && pending.has(d.id)) pending.get(d.id)(d), pending.delete(d.id);
};
const send = (method, params = {}) =>
  new Promise((ok, no) => {
    const i = ++id;
    pending.set(i, (d) => (d.error ? no(new Error(`${method}: ${d.error.message}`)) : ok(d.result)));
    ws.send(JSON.stringify({ id: i, method, params }));
  });
const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result.value;

// everything but the 3D picture is real HTML on the page: hidden for the shot (the hall keeps its board labels,
// which are there the moment the store is; the showcase buttons go, their timer would stand still)
const HIDE = (view) => `(() => {
  const s = document.createElement('style');
  s.textContent = \`header, .site-header, .street-ui, .scroll-cue, .hall-hint, .poster, .loader, .toast, .pick-tip,
    .door-flash, .bay-ui, .show-ui, .show-layer ${view === 'street' ? ', .dir-layer' : ''} { visibility: hidden !important; opacity: 0 !important; transition: none !important; }\`;
  document.head.append(s);
  scrollTo(0, 0);
})()`;

await mkdir(OUT, { recursive: true });
await send('Page.enable');
for (const view of VIEWS) {
  for (const s of SHAPES) {
    await send('Emulation.setDeviceMetricsOverride', { width: s.width, height: s.height, deviceScaleFactor: s.dpr, mobile: !!s.mobile });
    await send('Emulation.setTouchEmulationEnabled', { enabled: !!s.mobile, maxTouchPoints: s.mobile ? 5 : 1 });
    await send('Page.navigate', { url: base });
    await sleep(300);
    await evaluate(`(() => { try { sessionStorage.clear(); ${view === 'hall' ? "sessionStorage.setItem('ab-inside', '1');" : ''} } catch {} })()`);
    await send('Page.navigate', { url: base });
    await evaluate(`new Promise((r) => { const c = () => (document.body && document.body.classList.contains('is-ready') ? r() : setTimeout(c, 50)); c(); })`);
    await sleep(view === 'hall' ? 3500 : 2000); // the boards' tiles come in; the shoppers take a few steps
    await evaluate(HIDE(view));
    await sleep(400);
    const shot = await send('Page.captureScreenshot', { format: 'webp', quality: 80, captureBeyondViewport: false });
    const file = join(OUT, `${view}-${s.name}.webp`);
    await writeFile(file, Buffer.from(shot.data, 'base64'));
    console.log(`${view}-${s.name}.webp  ${s.width * s.dpr}×${s.height * s.dpr}  ${Math.round((shot.data.length * 0.75) / 1024)} KB`);
  }
}

await send('Browser.close').catch(() => {});
chrome.kill();
server.close();
await rm(profile, { recursive: true, force: true }).catch(() => {});
