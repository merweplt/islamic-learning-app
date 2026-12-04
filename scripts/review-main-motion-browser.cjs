// Reviews micro animations in the main-motion export using installed Edge and CDP.
// Run sequentially with the other browser reviews: this harness owns ports 4181 and 9239.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const { createLoader } = require('./learning-content-tools.cjs');
const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist', process.env.EXPO_REVIEW_DIR || 'main-motion');
const previews = path.join(root, 'dist', 'main-motion-review');
const load = createLoader();



const defaultLearning = load('src/hooks/use-learning.ts').learningStore.getSnapshot().data;
const storageKey = '@ayetiz/learning/v1';
assert.ok(fs.existsSync(path.join(dist, 'kutuphane.html')), 'Export the main screens before this review');
fs.mkdirSync(previews, { recursive: true });
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'ayetiz-main-motion-'));
const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
  let file = path.resolve(dist, `.${pathname}`);
  if (!file.startsWith(dist + path.sep) && file !== dist) { res.writeHead(403); res.end(); return; }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file) && fs.existsSync(file + '.html')) file += '.html';
  if (!fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  const mime = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf', '.webp': 'image/webp' };
  res.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream');
  fs.createReadStream(file).pipe(res);
});
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
let browser; let socket; let captureFailure;
const cleanup = () => { socket?.close(); browser?.kill(); server.close(); };
process.on('SIGINT', () => { cleanup(); process.exit(130); });
const deadline = setTimeout(() => { console.error('Main motion browser review exceeded its ten-minute time limit.'); cleanup(); process.exit(1); }, 600000);

async function main() {
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(4181, '127.0.0.1', resolve); });
  browser = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=9239', `--user-data-dir=${profile}`, 'about:blank'], { windowsHide: true, stdio: 'ignore' });
  let targets;
  for (let i = 0; i < 20; i++) {
    try { targets = await (await fetch('http://127.0.0.1:9239/json/list', { signal: AbortSignal.timeout(1000) })).json(); if (targets.some(target => target.type === 'page')) break; } catch {}
    await delay(200);
  }
  assert.ok(targets?.some(target => target.type === 'page'), 'Edge failed to start');
  socket = new WebSocket(targets.find(target => target.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('CDP WebSocket connection timed out')), 5000);
    socket.addEventListener('open', () => { clearTimeout(timer); resolve(); }, { once: true });
    socket.addEventListener('error', () => { clearTimeout(timer); reject(Error('CDP WebSocket could not connect')); }, { once: true });
  });
  let requestId = 0;
  const pending = new Map();
  const exceptions = [];
  const consoleErrors = [];
  const failedRequests = [];
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    if (message.method === 'Runtime.exceptionThrown') exceptions.push(message.params.exceptionDetails.text + ': ' + (message.params.exceptionDetails.exception?.description || ''));
    if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') consoleErrors.push(message.params.args.map(arg => arg.value || arg.description || '').join(' '));
    if (message.method === 'Network.responseReceived' && message.params.response.status >= 400) failedRequests.push({ url: message.params.response.url, status: message.params.response.status });
    if (!message.id) return;
    const promise = pending.get(message.id);
    if (promise) { pending.delete(message.id); clearTimeout(promise.timer); if (message.error) promise.reject(Error(message.error.message)); else promise.resolve(message.result); }
  });
  const cdp = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++requestId;
    const timer = setTimeout(() => { pending.delete(id); reject(Error(`CDP timed out: ${method}`)); }, 90000);
    pending.set(id, { resolve, reject, timer });
    socket.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async expression => {
    const result = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true });
    if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result?.value;
  };
  // Coerce conditions to booleans: returning an actual DOM node through CDP may fail serialization.
  const wait = async (expression, ms = 60000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) { try { if (await evaluate('!!(' + expression + ')')) return; } catch {} await delay(180); }
    throw Error('Timed out: ' + expression);
  };
  const viewport = async width => { await cdp('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: width < 768 }); await delay(140); };
  const go = async route => {
    await cdp('Page.navigate', { url: 'http://127.0.0.1:4181' + route });
    await wait('document.readyState === "complete"');
    await wait('!document.querySelector("[data-testid=launch-cover]")');
    await delay(250);
  };
  const click = async label => {
    await evaluate(`(() => {
      const label=${JSON.stringify(label)};
      const target=[...document.querySelectorAll('[role="button"],[role="tab"]')].find(el => (el.getAttribute('aria-label')===label || el.innerText.trim()===label || el.innerText.trim().startsWith(label)) && el.getBoundingClientRect().height>0);
      if(!target) throw Error('Missing button: '+label);
      if(target.getAttribute('aria-disabled')==='true' || target.hasAttribute('disabled')) throw Error('Disabled button: '+label);
      target.click();
    })()`);
    await delay(180);
  };
  const screenshot = async name => { const { data } = await cdp('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(previews, name + '.png'), Buffer.from(data, 'base64')); };
  captureFailure = () => screenshot('motion-failure');
  const stored = () => evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(storageKey)}) || 'null')`);
  const headingReady = async title => wait(`document.body.innerText.includes(${JSON.stringify(title)})`);
  const unitReady = async unit => {
    await wait(`document.querySelector('[data-testid="learning-paragraph-0-0"]')?.textContent===${JSON.stringify(unit.sections[0].paragraphs[0].tr)}`);
    await headingReady(unit.title.tr);
    await evaluate('document.fonts.ready.then(()=>true)');
  };
  await cdp('Runtime.enable'); await cdp('Page.enable');
  await cdp('Emulation.setEmulatedMedia', { features: [{name:'prefers-reduced-motion',value:'no-preference'}] });
  await viewport(390); await go('/kutuphane');
  await wait('document.querySelector("[data-testid=library-giris]")');
  await evaluate('document.fonts.ready.then(()=>true)');
  const seed=JSON.parse(JSON.stringify(defaultLearning));
  seed.lastRead={surah:112,ayah:2,seconds:0,reciter:'ar.alafasy',updatedAt:new Date().toISOString()};
  seed.journeyResume={kind:'verse',id:'112',position:2,at:new Date().toISOString()};
  await evaluate(`localStorage.setItem(${JSON.stringify(storageKey)},${JSON.stringify(JSON.stringify(seed))})`);
  await go('/kutuphane');

  // Capture real rendered styles during navigation, not implementation constants.
  const transition=async route=>evaluate(`new Promise((resolve,reject)=>{
    const tab=[...document.querySelectorAll('[role=tab]')].find(el=>(el.getAttribute('href')||'').endsWith(${JSON.stringify('/'+route)}));
    if(!tab){reject(Error('Missing tab: '+${JSON.stringify(route)}));return;}
    tab.click();const start=performance.now();const samples=[];
    function frame(){
      const marker=${JSON.stringify(route==='yolculugum'?'journey-stats':route==='gunum'?'today-actions':'library-giris')}; const screen=document.querySelector('[data-testid="'+marker+'"]')?.closest('[data-testid=main-screen-motion]');
      if(screen){const s=getComputedStyle(screen);samples.push({at:performance.now()-start,opacity:Number(s.opacity),transform:s.transform,labelColor:getComputedStyle([...tab.querySelectorAll("*")].filter(el=>el.childElementCount===0&&el.textContent.trim()).at(-1)||tab).color});}
      if(performance.now()-start<550)requestAnimationFrame(frame);else resolve(samples);
    }requestAnimationFrame(frame);
  })`);
  const scale=async selector=>evaluate(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});return new DOMMatrix(getComputedStyle(el).transform).a})()`);
  const screenResult=[];
  for(const route of ['yolculugum','gunum','kutuphane']){
    const samples=await transition(route);assert.ok(samples.length>3,route+' samples');
    assert.ok(samples.some(s=>s.opacity<0.99),route+' entrance fades '+JSON.stringify(samples.slice(0,5)));
    assert.ok(samples.some(s=>s.transform!=='none'&&hasTranslation(s.transform)),route+' entrance translates');
    assert.ok(samples.at(-1).opacity>0.999,route+' settles');
    assert.ok(new Set(samples.map(s=>s.labelColor)).size>1,route+' selected label crossfades');
    screenResult.push({route,samples});
  }

  const card='[data-testid=library-giris]';
  const point=await evaluate(`(()=>{const el=document.querySelector(${JSON.stringify(card)});el.scrollIntoView({block:'center',behavior:'instant'});const r=el.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
  await cdp('Input.dispatchMouseEvent',{type:'mouseMoved',...point});
  await cdp('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',clickCount:1});await delay(150);
  const pressedScale=await scale(card);assert.ok(pressedScale<0.995&&pressedScale>0.97,'subtle press scale');
  await cdp('Input.dispatchMouseEvent',{type:'mouseMoved',x:2,y:2,button:'left',buttons:1});
  await cdp('Input.dispatchMouseEvent',{type:'mouseReleased',x:2,y:2,button:'left',clickCount:1});await delay(220);
  assert.ok(Math.abs(await scale(card)-1)<0.001,'cancelled press resets');
  assert.equal(await evaluate('location.pathname'),'/kutuphane','cancelled press does not navigate');

  // Live preference changes must cancel transforms, including during a held press.
  await cdp('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',clickCount:1});await delay(60);
  await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await delay(80);
  assert.ok(Math.abs(await scale(card)-1)<0.001,'live reduced motion cancels press');
  await cdp('Input.dispatchMouseEvent',{type:'mouseMoved',x:2,y:2,button:'left',buttons:1});
  await cdp('Input.dispatchMouseEvent',{type:'mouseReleased',x:2,y:2,button:'left',clickCount:1});
  for(const route of ['yolculugum','gunum','kutuphane']){
    const samples=await transition(route);
    assert.ok(samples.every(s=>s.opacity===1),route+' reduced motion stays visible');
    assert.ok(samples.every(s=>s.transform==='none'||!hasTranslation(s.transform)),route+' reduced motion has no translation');
  }
  await transition('yolculugum');await wait('document.querySelector("[data-testid=journey-progress-fill]")');
  const progress=await evaluate('(()=>{const fill=document.querySelector("[data-testid=journey-progress-fill]");return {scale:new DOMMatrix(getComputedStyle(fill).transform).a,now:document.querySelector("[data-testid=journey-reading-progress]").getAttribute("aria-valuenow"),text:fill.parentElement.parentElement.textContent}})()');
  assert.ok(progress.text.includes('50'),'actual reading percentage remains visible');assert.ok(Math.abs(progress.scale-0.5)<0.001,'reduced progress is immediately correct');

  // A fresh normal-motion mount must visibly fill, then stop changing.
  await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
  await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`window.__fillSamples=[];const start=performance.now();function sample(){const el=document.querySelector('[data-testid=journey-progress-fill]');if(el)window.__fillSamples.push(new DOMMatrix(getComputedStyle(el).transform).a);if(performance.now()-start<5000)requestAnimationFrame(sample);}requestAnimationFrame(sample);`});
  await go('/yolculugum');await wait('window.__fillSamples?.some(n=>n>0&&n<0.49)');await delay(450);
  const fillSamples=await evaluate('window.__fillSamples');assert.ok(Math.abs(fillSamples.at(-1)-0.5)<0.001,'progress settles at actual position');
  for(const width of [320,390,430,1280]){await viewport(width);assert.equal(await evaluate('document.documentElement.scrollWidth>innerWidth+1'),false,'no overflow '+width);}
  await viewport(390);await screenshot('journey-motion-settled');
  // Keyboard activation still uses the original Pressable navigation semantics.
  await transition('kutuphane');await evaluate(`document.querySelector(${JSON.stringify(card)}).focus()`);
  await cdp('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,nativeVirtualKeyCode:13,text:'\r',unmodifiedText:'\r'});
  await delay(100);
  await cdp('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,nativeVirtualKeyCode:13});
  await wait("location.pathname==='/ogren/giris'");
  assert.deepEqual(exceptions,[]);
  fs.writeFileSync(path.join(previews,'motion-review.json'),JSON.stringify({screenResult,pressedScale,progress,fillSamples,reduceMotion:true,livePreference:true,keyboard:true,widths:[320,390,430,1280],exceptions,consoleErrors},null,2));
  console.log('PASS: three screen entrances, subtle press and cancellation, live/static reduce motion, progress filling, keyboard navigation and responsive layout.');
}
function hasTranslation(transform){const match=transform.match(/matrix\(([^)]+)\)/);if(!match)return false;const values=match[1].split(',').map(Number);return Math.abs(values[5]||0)>0.001;}
main().catch(async error=>{console.error(error);await captureFailure?.().catch(()=>{});process.exitCode=1;}).finally(()=>{clearTimeout(deadline);cleanup();});
