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
  browser = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new', '--disable-gpu', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=9239', `--user-data-dir=${profile}`, 'about:blank'], { windowsHide: true, stdio: 'ignore' });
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
  await go('/kutuphane'); await wait('!document.querySelector("[data-testid=launch-cover]")');
  for (const size of [[390,844],[320,568],[844,390],[1280,800]]) {
    await cdp('Emulation.setDeviceMetricsOverride',{width:size[0],height:size[1],deviceScaleFactor:1,mobile:size[0]<900}); await delay(250);
    assert.ok(await evaluate('document.documentElement.scrollWidth <= innerWidth + 1'),'Horizontal overflow');
    assert.equal(await evaluate('document.querySelectorAll("[data-testid^=library-]").length'),7);
    await screenshot('library-'+size.join('x'));
  }
  await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:1250,deviceScaleFactor:1,mobile:true}); await delay(250); await screenshot('library-full'); await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  const daily = await evaluate('document.querySelector("[data-testid=library-daily-saying]").innerText'); await go('/kutuphane');
  assert.equal(await evaluate('document.querySelector("[data-testid=library-daily-saying]").innerText'),daily);
  await click('Kütüphanede ara');
  await evaluate(`(()=>{const el=document.querySelector('input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'TECVID');el.dispatchEvent(new Event('input',{bubbles:true}));})()`); await delay(350);
  assert.ok(await evaluate('document.body.innerText.includes("Tecvid") && !document.body.innerText.includes("Peygamber Kıssaları")'));
  await evaluate(`document.querySelector('[data-testid=library-daily-saying]')`); await evaluate(`Array.from(document.querySelectorAll('[role=button]')).find(el=>el.innerText.includes('Tecvid')).click()`); await wait('location.pathname === "/tecvid"');
  await click('1. Tecvide Giriş'); await wait('document.body.innerText.includes("Kendini Test Et")');
  await click('Harfleri özenle seslendirmek'); await click('Dersi tamamla');
  await wait('JSON.parse(localStorage.getItem("@ayetiz/learning/v1"))?.completedContent.includes("tajwid:giris")');
  await screenshot('library-tajwid'); await go('/tecvid?bolum=giris'); assert.ok(await evaluate('document.body.innerText.includes("Tamamlandı")'));
  await click('Sesimi kaydet'); await delay(1500);
  assert.ok(await evaluate('document.body.innerText.includes("Mikrofon") || document.body.innerText.includes("Permission") || document.body.innerText.includes("permission") || document.body.innerText.includes("device") || document.body.innerText.includes("Kaydı durdur")'),'Recording must work or show an explicit error');
  await wait('document.body.innerText.includes("Kaydı durdur")',5000);
  if(await evaluate('document.body.innerText.includes("Kaydı durdur")')) { await delay(700); await click('Kaydı durdur'); await wait('document.body.innerText.includes("Kaydımı dinle")'); await click('Kaydımı dinle'); await delay(500); assert.ok(await evaluate('document.body.innerText.includes("Kaydımı duraklat") || document.body.innerText.includes("Kaydımı dinle")')); }
  await go('/ahlak?bolum=sabir'); await click('Bir nefes alıp sakince beklerim.'); await click('Çalışmayı tamamladım');
  await wait('JSON.parse(localStorage.getItem("@ayetiz/learning/v1"))?.completedContent.includes("ethics:sabir")'); await screenshot('library-ethics');
  await go('/ahlak?bolum=nezaket');assert.ok(await evaluate('document.body.innerText.includes("Bir sözü özenle seçmek")'));
  for(const id of ['giris','namaz','abdest','hadis']) {await go('/ogren/'+id);assert.ok(await evaluate('document.body.innerText.includes("Ayrıntılı kaynak rehberi")'));}
  await go('/kategoriler');assert.ok(await evaluate('document.body.innerText.includes("Elif Bâ") && document.body.innerText.includes("Hadisler")'));
  await go('/gunum'); await wait('!!document.querySelector("[data-testid=explore-carousel]")');await screenshot('today-daily-explore');
  const card = await evaluate('document.querySelector("[data-testid=explore-carousel]").innerText'); await go('/gunum');assert.equal(await evaluate('document.querySelector("[data-testid=explore-carousel]").innerText'),card);
  const positions = await evaluate(`['today-prayer-card','explore-carousel','daily-discovery'].map(id=>document.querySelector('[data-testid="'+id+'"]').getBoundingClientRect().top)`);assert.ok(positions[0]<positions[1]&&positions[1]<positions[2]);
  await go('/kutuphane');
  await evaluate('(()=>{const key="@ayetiz/learning/v1";const d=JSON.parse(localStorage.getItem(key));d.reader.language="en";localStorage.setItem(key,JSON.stringify(d));})()');
  await go('/kutuphane');assert.ok(await evaluate('document.body.innerText.includes("For Beginners") && document.body.innerText.includes("All Categories")'));await screenshot('library-en');
  assert.equal(exceptions.length,0,exceptions.join('\n'));
  console.log('PASS: library responsive layout, search, categories, daily stability, 4 beginner routes, tajwid quiz/persistence, microphone handling, ethics choices/persistence, legacy route, daily feature placement, English.');
}
main().catch(async error => {console.error(error);await captureFailure?.().catch(()=>{});process.exitCode=1;}).finally(()=>{clearTimeout(deadline);cleanup();});