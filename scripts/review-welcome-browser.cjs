// Uses the installed Edge and native CDP; no browser-testing dependency is installed.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..'); const dist = path.join(root, 'dist-welcome');
const previews = path.join(root, 'docs', 'previews'); fs.mkdirSync(previews, { recursive: true });
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'ayetiz-welcome-'));
const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
  let file = path.resolve(dist, `.${pathname}`);
  if (!file.startsWith(dist + path.sep) && file !== dist) { res.writeHead(403); res.end(); return; }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file) && fs.existsSync(file + '.html')) file += '.html';
  if (!fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  const mime = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
  res.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream'); fs.createReadStream(file).pipe(res);
});
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
let browser; let socket; let captureFailure;
const cleanup = () => { socket?.close(); browser?.kill(); server.close(); };
process.on('SIGINT', () => { cleanup(); process.exit(130); });
const deadline = setTimeout(() => { console.error('Browser review exceeded its time limit.'); cleanup(); process.exit(1); }, 300000);
async function main() {
  await new Promise(resolve => server.listen(4180, '127.0.0.1', resolve));
  browser = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=9238', `--user-data-dir=${profile}`, 'about:blank'], { windowsHide: true, stdio: 'ignore' });
  let targets;
  for (let i = 0; i < 12; i++) { try { targets = await (await fetch('http://127.0.0.1:9238/json/list', { signal: AbortSignal.timeout(1000) })).json(); if (targets.length) break; } catch {} await delay(200); }
  assert.ok(targets?.length, 'Edge failed to start');
  socket = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { const timer = setTimeout(() => reject(Error('CDP WebSocket connection timed out')), 5000); socket.addEventListener('open', () => { clearTimeout(timer); resolve(); }, { once: true }); socket.addEventListener('error', () => { clearTimeout(timer); reject(Error('CDP WebSocket could not connect')); }, { once: true }); });
  let id = 0; const pending = new Map(); const exceptions = [];
  socket.addEventListener('message', event => { const message = JSON.parse(event.data); if (message.method === 'Runtime.exceptionThrown') exceptions.push(message.params.exceptionDetails.text + ': ' + (message.params.exceptionDetails.exception?.description || '')); if (message.id) { const promise = pending.get(message.id); if (promise) { pending.delete(message.id); if (message.error) promise.reject(Error(message.error.message)); else promise.resolve(message.result); } } });
  const cdp = (method, params = {}) => new Promise((resolve, reject) => { const requestId = ++id; pending.set(requestId, { resolve, reject }); socket.send(JSON.stringify({ id: requestId, method, params })); });
  const evaluate = async expression => { const result = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true }); if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text); return result.result?.value; };
  const wait = async (expression, ms = 15000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (await evaluate(expression)) return; } catch {} await delay(250); } throw Error(`Timed out: ${expression}`); };
  const go = async route => { await cdp('Page.navigate', { url: `http://127.0.0.1:4180${route}` }); await wait('document.readyState === "complete"'); await delay(700); };
  const click = async label => { const code = `(() => {const target = [...document.querySelectorAll('[role="button"], [role="tab"]')].find(el => (el.getAttribute('aria-label') === ${JSON.stringify(label)} || el.innerText.trim().startsWith(${JSON.stringify(label)})) && el.getBoundingClientRect().height > 0); if(!target) throw Error('Missing button: '+${JSON.stringify(label)}+'; buttons='+[...document.querySelectorAll('[role="button"], [role="tab"]')].map(el=>el.innerText).join('|')); target.click();})()`; await evaluate(code); await delay(350); };
  const screenshot = async name => { const { data } = await cdp('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(previews, name + '.png'), Buffer.from(data, 'base64')); };
  captureFailure = () => screenshot('review-failure');
  const enter = async (label, value) => { await evaluate(`(() => {const el=document.querySelector('textarea[aria-label="${label}"]'); if(!el)throw Error('Missing input'); const setter=Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set; setter.call(el,${JSON.stringify(value)});el.dispatchEvent(new Event('input',{bubbles:true}));})()`); await delay(250); };
  const saved = () => evaluate('JSON.parse(localStorage.getItem("@ayetiz/learning/v1"))');
  const chooseFont = async style => {
    const label = style === 'classic' ? 'Klasik Mushaf Hattı — Geleneksel Görünüm' : 'Bilgisayar Hattı — Kolay Okuma';
    await evaluate(`document.querySelector('[role="radio"][aria-label="${label}"]').click()`);
    await wait(`JSON.parse(localStorage.getItem("@ayetiz/learning/v1"))?.reader?.writingStyle === '${style}'`);
  };
  await cdp('Runtime.enable'); await cdp('Page.enable');
  await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await go('/');
  await wait('!!document.querySelector("[data-testid=welcome-start]") && !document.querySelector("[data-testid=launch-cover]")');
  assert.ok(await evaluate('document.body.innerText.includes("İnancını Keşfet,")'));
  assert.ok(await evaluate('!document.body.innerText.includes("Zaten hesabım var") && !document.body.innerText.includes("Sükûn")'));
  for (const [id, label] of [['kaaba', 'Kâbe'], ['nabawi', 'Mescid-i Nebevî'], ['suleymaniye', 'Süleymaniye Camii'], ['aqsa', 'Mescid-i Aksâ']]) {
    await click(label + ' fotoğrafını göster');
    await wait(`document.querySelector('[data-testid="welcome-location"]').innerText.includes(${JSON.stringify(label)})`);
    await wait('!!document.querySelector("[data-testid=welcome-photo] img")?.complete');
    await delay(550); await screenshot('welcome-' + id);
    assert.ok(await evaluate('document.documentElement.scrollWidth <= innerWidth'), 'Horizontal overflow: ' + id);
    assert.ok(await evaluate(`getComputedStyle(document.querySelector('[data-testid="welcome-location"]')).backgroundColor === 'rgba(0, 0, 0, 0)'`), 'Location has a panel');
  }
  for (const [width, height] of [[320,568], [844,390], [1280,800]]) {
    await cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 900 });
    await delay(250);
    assert.ok(await evaluate('document.documentElement.scrollWidth <= innerWidth'), 'Layout overflow: ' + width);
    await evaluate('document.querySelector("[data-testid=welcome-start]").scrollIntoView()');
    assert.ok(await evaluate('document.querySelector("[data-testid=welcome-start]").getBoundingClientRect().width <= innerWidth'));
    await screenshot('welcome-' + width);
  }
  await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  const firstPhoto = await evaluate('JSON.parse(localStorage.getItem("@ayetiz/welcome/v1")).lastPhotoId');
  await click('Başla'); await wait('location.pathname === "/gunum"');
  assert.equal(await evaluate('JSON.parse(localStorage.getItem("@ayetiz/welcome/v1")).completed'), true);
  await go('/'); await wait('location.pathname === "/gunum" && !document.querySelector("[data-testid=launch-cover]")');
  assert.notEqual(await evaluate('JSON.parse(localStorage.getItem("@ayetiz/welcome/v1")).lastPhotoId'), firstPhoto);
  await go('/profil'); await click('Karşılama ekranını görüntüle'); await wait('location.pathname === "/karsilama"');
  await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await go('/karsilama'); await wait('!document.querySelector("[data-testid=launch-cover]")');
  assert.ok(await evaluate('matchMedia("(prefers-reduced-motion: reduce)").matches'));
  await click('Başla'); await wait('location.pathname === "/gunum"');
  await go('/kutuphane'); await click('Dualar ve Zikirler'); await wait('location.pathname === "/dualar"');
  await go('/?kesif=siyer'); await wait('location.pathname === "/siyer"');
  assert.equal(exceptions.length, 0, exceptions.join('\n'));
  console.log('PASS: 4 photo/location pairs, transparent location, 320/390/844/1280 layouts, start/resume, no consecutive launch repeat, profile preview, reduced motion, library and deep links.');
}
main().catch(async error => { console.error(error); await captureFailure?.().catch(() => {}); process.exitCode = 1; }).finally(() => { clearTimeout(deadline); cleanup(); });
