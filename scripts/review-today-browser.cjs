// Uses the installed Edge and native CDP; no browser-testing dependency is installed.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..'); const dist = path.join(root, 'dist-welcome');
const previews = path.join(root, 'docs', 'previews'); fs.mkdirSync(previews, { recursive: true });
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'ayetiz-today-'));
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
  await new Promise(resolve => server.listen(4181, '127.0.0.1', resolve));
  browser = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=9239', `--user-data-dir=${profile}`, 'about:blank'], { windowsHide: true, stdio: 'ignore' });
  let targets;
  for (let i = 0; i < 12; i++) { try { targets = await (await fetch('http://127.0.0.1:9239/json/list', { signal: AbortSignal.timeout(1000) })).json(); if (targets.length) break; } catch {} await delay(200); }
  assert.ok(targets?.length, 'Edge failed to start');
  socket = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { const timer = setTimeout(() => reject(Error('CDP WebSocket connection timed out')), 5000); socket.addEventListener('open', () => { clearTimeout(timer); resolve(); }, { once: true }); socket.addEventListener('error', () => { clearTimeout(timer); reject(Error('CDP WebSocket could not connect')); }, { once: true }); });
  let id = 0; const pending = new Map(); const exceptions = [];
  socket.addEventListener('message', event => { const message = JSON.parse(event.data); if (message.method === 'Runtime.exceptionThrown') exceptions.push(message.params.exceptionDetails.text + ': ' + (message.params.exceptionDetails.exception?.description || '')); if (message.id) { const promise = pending.get(message.id); if (promise) { pending.delete(message.id); if (message.error) promise.reject(Error(message.error.message)); else promise.resolve(message.result); } } });
  const cdp = (method, params = {}) => new Promise((resolve, reject) => { const requestId = ++id; pending.set(requestId, { resolve, reject }); socket.send(JSON.stringify({ id: requestId, method, params })); });
  const evaluate = async expression => { const result = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true }); if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text); return result.result?.value; };
  const wait = async (expression, ms = 15000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (await evaluate(expression)) return; } catch {} await delay(250); } throw Error(`Timed out: ${expression}`); };
  const go = async route => { await cdp('Page.navigate', { url: `http://127.0.0.1:4181${route}` }); await wait('document.readyState === "complete"'); await delay(700); };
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
  await cdp('Runtime.enable'); await cdp('Page.enable'); await cdp('Network.enable');
  await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await go('/gunum'); await wait('!document.querySelector("[data-testid=launch-cover]")');
  await click('Namaz vakitlerini aç'); await wait('location.pathname === "/vakitler"'); await click('İstanbul');
  await go('/gunum');
  await wait('document.querySelectorAll("[data-testid^=today-prayer-]").length === 7', 35000);
  assert.ok(await evaluate('document.body.innerText.includes("İmsak") && document.body.innerText.includes("Güneş") && document.body.innerText.includes("Yatsı")'));
  assert.equal(await evaluate('document.querySelectorAll("[data-testid=today-actions] > [role=button]").length'), 4);
  const carouselOrder = await evaluate(`(() => {const ids=['today-prayer-card','explore-carousel','daily-discovery'];return ids.map(id=>document.querySelector('[data-testid="'+id+'"]').getBoundingClientRect().top)})()`);
  assert.ok(carouselOrder[0] < carouselOrder[1] && carouselOrder[1] < carouselOrder[2], 'Carousel placement changed');
  const featureLabel = await evaluate('document.querySelector("[data-testid=explore-carousel] [role=button]").getAttribute("aria-label")');
  await click(featureLabel); assert.ok(await evaluate('location.pathname !== "/gunum" && location.pathname !== "/kutuphane"')); await go('/gunum');
  for (const [width, height] of [[390,844], [320,568], [844,390], [1280,800]]) {
    await cdp('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 900 }); await delay(300);
    assert.ok(await evaluate('document.documentElement.scrollWidth <= innerWidth'), 'Horizontal overflow: ' + width);
    assert.ok(await evaluate('document.querySelector("[data-testid=today-actions]").getBoundingClientRect().width <= 720'), 'Today exceeded its responsive width');
    if (width > 600) {
      assert.ok(await evaluate('document.querySelector("[role=tablist]").getBoundingClientRect().width <= 720'), 'Today tabs exceeded desktop width');
    }
    const grid = await evaluate(`(() => {const r=[...document.querySelectorAll('[data-testid=today-actions] > [role=button]')].map(el=>el.getBoundingClientRect());return r.map(x=>({x:x.x,y:x.y,width:x.width,height:x.height}));})()`);
    assert.equal(grid[0].y, grid[1].y); assert.equal(grid[2].y, grid[3].y); assert.ok(grid[2].y > grid[0].y);
    assert.ok(Math.abs(grid[0].width - grid[1].width) < 1);
    await screenshot('today-' + width);
  }
  await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await click('Şükür Günlüğüm'); await wait('document.body.innerText.includes("Şükür")'); await screenshot('today-gratitude');
  await go('/gunum'); await click('Kıblem'); await wait('location.pathname === "/kible"');
  await go('/gunum'); await click('Zikir Vakti'); await wait('location.pathname === "/dualar/liste" && location.search.includes("zikir")');
  await go('/gunum'); await click('Diğer Araçlar'); await wait('location.pathname === "/araclar"');
  await click('Zikir sayacı'); await wait('location.pathname === "/dualar/sayac"');
  await go('/gunum'); await click('Okumaya Devam Et'); await wait('location.pathname === "/kuran"');
  // Preserve real reader preferences/data and verify labels follow the existing language preference.
  await evaluate('const d=JSON.parse(localStorage.getItem("@ayetiz/learning/v1")); d.reader.language="en";localStorage.setItem("@ayetiz/learning/v1",JSON.stringify(d))');
  await go('/gunum'); await wait('document.body.innerText.includes("Today")');
  assert.ok(await evaluate('document.body.innerText.includes("Other Tools") && document.body.innerText.includes("Library")'));
  await screenshot('today-english');
  await evaluate('const d=JSON.parse(localStorage.getItem("@ayetiz/learning/v1")); d.reader.language="tr";localStorage.setItem("@ayetiz/learning/v1",JSON.stringify(d))');
  let clockScript;
  for (const day of ['2026-10-24', '2026-10-25', '2026-10-26']) {
    if (clockScript) await cdp('Page.removeScriptToEvaluateOnNewDocument', { identifier: clockScript });
    const instant = Date.parse(day + 'T12:00:00+03:00');
    const result = await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `const NativeDate=Date;globalThis.Date=class extends NativeDate{constructor(...args){super(...(args.length?args:[${instant}]))}static now(){return ${instant}}};` }); clockScript = result.identifier;
    await go('/gunum');
    await wait('!document.querySelector("[data-testid=launch-cover]")');
    const phase = Math.floor(Date.parse(day + 'T12:00:00Z')/86400000)%3;
    const title = ['Günün Ayeti', 'Günün Duası', 'Günün Esması'][phase];
    await wait(`document.querySelector('[data-testid="daily-discovery"]').innerText.includes(${JSON.stringify(title)})`);
    await wait('document.querySelector("[data-testid=daily-discovery]").innerText.includes("Anlamını ve ayrıntılarını keşfet")', 35000);
    const text = await evaluate('document.querySelector("[data-testid=daily-discovery]").innerText');
    await screenshot('today-daily-' + phase);
    await go('/gunum'); await wait('document.querySelector("[data-testid=daily-discovery]").innerText.includes("Anlamını ve ayrıntılarını keşfet")', 35000);
    assert.equal(await evaluate('document.querySelector("[data-testid=daily-discovery]").innerText'), text);
    await click(title + ' · Anlamını ve ayrıntılarını keşfet');
    await wait(['location.pathname === "/okuyucu"', 'location.pathname.startsWith("/dualar/")', 'location.pathname === "/isimler"'][phase]);
  }
  assert.equal(exceptions.length, 0, exceptions.join('\n'));
  console.log('PASS: six live prayer times, responsive 2x2 grid, 4 quick links/tools, TR/EN labels, daily rotation/persistence/detail links.');
}
main().catch(async error => { console.error(error); await captureFailure?.().catch(() => {}); process.exitCode = 1; }).finally(() => { clearTimeout(deadline); cleanup(); });
