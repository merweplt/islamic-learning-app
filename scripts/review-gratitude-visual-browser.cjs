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
const deadline = setTimeout(() => { console.error('Browser review exceeded its time limit.'); cleanup(); process.exit(1); }, 600000);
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
  await cdp('Runtime.enable');await cdp('Page.enable');
  const openLive=async()=>{await cdp('Page.navigate',{url:'http://127.0.0.1:8081/bahcem'});await wait('document.readyState==="complete"',90000);await wait('document.body.innerText.includes("Şükür kavanozumu aç")',30000);await wait('!document.querySelector("[data-testid=launch-cover]")',10000);await click('Şükür kavanozumu aç');await wait('!!document.querySelector("[data-testid=gratitude-jar-hero]")');};
  for(const width of [375,390,430]){
    await cdp('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:true});await openLive();
    await wait('Array.from(document.querySelectorAll("[data-testid=gratitude-jar-hero] img")).some(x=>x.complete&&x.naturalWidth>0)');
    assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'),'Overflow');
    assert.ok(await evaluate('!!document.querySelector("textarea")'),'Note editor missing');
    await screenshot('gratitude-jar-new-'+width);await click('Şükür Kavanozu’nu kapat');
  }
  const fixtures=Array.from({length:8},(_,i)=>({id:i+1,text:'Güzel an '+(i+1)+': Bugün sevdiklerimle geçirdiğim sakin zamana şükrediyorum. '+('Hatırlamak istediğim bir ayrıntı. '.repeat(10)),createdAt:new Date().toISOString(),category:'Aile'}));
  await evaluate(`localStorage.setItem('@ayetiz/gratitude-notes/v1',${JSON.stringify(JSON.stringify(fixtures))})`);
  for(const width of [375,390,430]){
    await cdp('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:true});await openLive();
    await wait('document.querySelectorAll("[data-testid^=jar-note-]").length===6');
    await wait('Array.from(document.querySelectorAll("[data-testid=gratitude-jar-hero] img")).some(x=>x.complete&&x.naturalWidth>0)');await delay(600);
    const layout=await evaluate(`(()=>{const jar=document.querySelector('[data-testid=gratitude-jar-large]').getBoundingClientRect();return {width:jar.width,papers:[...document.querySelectorAll('[data-testid^=jar-note-]')].map(e=>{const r=e.getBoundingClientRect();return {left:r.left-jar.left,right:r.right-jar.left,top:r.top-jar.top,bottom:r.bottom-jar.top,height:r.height}})}})()`);
    assert.ok(layout.width>=330,'Jar should be large');assert.ok(layout.papers.every(p=>p.left>0&&p.right<layout.width&&p.top>layout.width*.30&&p.bottom<layout.width*.92&&p.height>=44),'Papers must fit inside jar with usable tap targets');
    await screenshot('gratitude-jar-filled-'+width);
    await evaluate('document.querySelector("[data-testid^=jar-note-]").click()');await wait('document.body.innerText.includes("Hatırlamak istediğim bir ayrıntı.")');
    assert.ok(await evaluate('document.body.innerText.includes("8 küçük güzellik")'));await click('Açık notu kapat');
  }
  await enter('Şükür notun','Yeni kaydettiğim güzel anım');await click('Kavanoza Bırak');
  await wait('document.querySelectorAll("[data-testid^=jar-note-]").length===6 && document.body.innerText.includes("9 küçük güzellik")');
  assert.ok(await evaluate('document.querySelector("[data-testid^=jar-note-]").innerText.includes("Yeni kaydettiğim güzel anım")'));
  await openLive();await wait('document.body.innerText.includes("9 küçük güzellik")');
  assert.equal(exceptions.length,0,exceptions.join('\n'));console.log('PASS: empty and filled large jar at 375/390/430px; six real paper previews fit inside, full note opens, all eight older notes preserved, ninth note saves and survives reload.');

}
main().catch(async error=>{console.error(error);await captureFailure?.().catch(()=>{});process.exitCode=1;}).finally(()=>{clearTimeout(deadline);cleanup()});
