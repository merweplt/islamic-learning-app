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
  await go('/yolculugum'); await wait('!document.querySelector("[data-testid=launch-cover]")');
  await wait('document.querySelector("[data-testid=journey-stat-reading]").innerText.includes("0")');
  for(const id of ['reading','lesson','note','gratitude']) assert.ok(await evaluate(`document.querySelector('[data-testid=journey-stat-${id}]').getAttribute('aria-label').endsWith(': 0')`));
  assert.ok(await evaluate('document.body.innerText.includes("İlk adımını atmaya hazır mısın?") && !document.body.innerText.includes("AYETİZ")'));
  await screenshot('journey-empty');const quote=await evaluate('document.querySelector("[data-testid=journey-quote]").innerText');await go('/yolculugum');assert.equal(await evaluate('document.querySelector("[data-testid=journey-quote]").innerText'),quote);
  await click('Kaldığın yerden devam et');await wait('location.pathname === "/ogren/giris"');await click('Okumayı tamamladım');
  await go('/yolculugum');await wait('document.querySelector("[data-testid=journey-stat-lesson]").getAttribute("aria-label").endsWith(": 1")');
  await go('/tecvid?bolum=med');await click('Sesi uzatmayı');await click('Dersi tamamla');await go('/yolculugum');
  await wait('document.querySelector("[data-testid=journey-stat-lesson]").getAttribute("aria-label").endsWith(": 2")');await click('Kaldığın yerden devam et');await wait('location.pathname === "/tecvid" && location.search.includes("med")');
  await go('/elifba?bolum=harekeler');await wait('document.body.innerText.includes("Üç temel hareke")');await click('Harekeleri çalıştım');await click('Harekeleri çalıştım');
  await go('/yolculugum');await wait('document.querySelector("[data-testid=journey-stat-lesson]").getAttribute("aria-label").endsWith(": 3")');
  // Legacy records have no completion timestamps. Preserve them; only dated notes and verse positions can be assigned to a month.
  await evaluate(`(()=>{const key='@ayetiz/learning/v1';const d=JSON.parse(localStorage.getItem(key));const now=new Date();const old=new Date(+now-45*86400000).toISOString();d.completedContent.push('story:yusuf');d.journal=[{id:'a',text:'Current reflection',context:'gunluk',createdAt:now.toISOString()},{id:'b',text:'Previous reflection',context:'gunluk',createdAt:old}];d.lastRead={surah:112,ayah:3,seconds:0,reciter:'ar.alafasy',updatedAt:now.toISOString()};localStorage.setItem(key,JSON.stringify(d));localStorage.setItem('@ayetiz/gratitude-notes/v1',JSON.stringify([{id:1,text:'A small kindness',createdAt:now.toISOString(),category:'Aile'},{id:2,text:'Older gratitude',createdAt:old,category:'Tabiat'}]));})()`);
  await go('/yolculugum');await wait('document.querySelector("[data-testid=journey-stat-note]").getAttribute("aria-label").endsWith(": 1")');
  for(const id of ['reading','note','gratitude'])assert.ok(await evaluate(`document.querySelector('[data-testid=journey-stat-${id}]').getAttribute('aria-label').endsWith(': 1')`));assert.equal(await evaluate('document.querySelectorAll("[data-testid=journey-activity]").length'),4);
  for(const [width,height] of [[390,844],[320,568],[844,390],[1280,800]]) {await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<900});await delay(250);assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth'),'Journey overflow');assert.ok(await evaluate('document.querySelector("[data-testid=journey-stats]").getBoundingClientRect().width<=390'));assert.ok(await evaluate('document.querySelector("[role=tablist]").getBoundingClientRect().width<=390'));await screenshot('journey-'+width);}
  await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await click('Tüm etkinlikleri gör');await wait('location.pathname === "/etkinlikler"');assert.ok(await evaluate('document.querySelectorAll("[data-testid=journey-activity]").length>=6'));
  await go('/etkinlikler?ay=bu-ay&tur=note');await wait('document.querySelectorAll("[data-testid=journey-activity]").length===1');
  await go('/yolculugum');await click('Profil ve ayarları aç');await wait('location.pathname === "/profil"');await click('Bu cihazda profil oluştur');
  const input=async(label,value)=>{await evaluate(`(()=>{const e=document.querySelector('input[aria-label=${JSON.stringify(label)}]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event('input',{bubbles:true}));})()`);await delay(150)};
  await input('Adın','Elif Yılmaz');await input('E-posta, isteğe bağlı','elif@example.org');await click('Kaydet');await wait('JSON.parse(localStorage.getItem("@ayetiz/local-profile/v1"))?.name==="Elif Yılmaz"');
  await cdp('Page.setInterceptFileChooserDialog',{enabled:true});await click('Fotoğraf seç veya değiştir');await wait('!!document.querySelector("input[type=file]")');
  const doc=await cdp('DOM.getDocument');const fileInput=await cdp('DOM.querySelector',{nodeId:doc.root.nodeId,selector:'input[type=file]'});await cdp('DOM.setFileInputFiles',{nodeId:fileInput.nodeId,files:[path.join(root,'assets/images/library/window.jpg')]});
  await wait('JSON.parse(localStorage.getItem("@ayetiz/local-profile/v1"))?.photoUri?.startsWith("data:image/")');await go('/profil');await wait('document.body.innerText.includes("Elif Yılmaz")');assert.ok(await evaluate(`Array.from(document.querySelectorAll('img')).some(el=>el.src.startsWith('data:image/'))`));await screenshot('journey-profile');
  await evaluate('Array.from(document.querySelectorAll("[role=radio]")).find(el=>el.innerText==="English").click()');await wait('document.body.innerText.includes("Profile and Settings")');await go('/yolculugum');assert.ok(await evaluate('document.body.innerText.includes("My Journey") && document.body.innerText.includes("Where small steps add up.")'));await screenshot('journey-english');
  const journalCount=await evaluate('JSON.parse(localStorage.getItem("@ayetiz/learning/v1")).journal.length');await go('/profil');await click('Leave local profile');await click('Leave profile');await wait('location.pathname === "/yolculugum"');assert.equal(await evaluate('localStorage.getItem("@ayetiz/local-profile/v1")'),null);assert.equal(await evaluate('JSON.parse(localStorage.getItem("@ayetiz/learning/v1")).journal.length'),journalCount);
  assert.equal(exceptions.length,0,exceptions.join('\n'));console.log('PASS: zero/legacy/current-month data, exact resume, duplicate prevention, recent activities, 4 viewport sizes, profile edits, real system photo-picker upload/persistence, English, sign-out preserving learning.');
}
main().catch(async error=>{console.error(error);await captureFailure?.().catch(()=>{});process.exitCode=1;}).finally(()=>{clearTimeout(deadline);cleanup()});
