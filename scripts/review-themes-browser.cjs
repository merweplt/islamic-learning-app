// Reviews the five themes in the themes export using installed Edge and CDP.
// Run sequentially with the other browser reviews: this harness owns ports 4181 and 9239.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const { createLoader } = require('./learning-content-tools.cjs');
const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist', 'themes');
const previews = path.join(root, 'dist', 'theme-review');
const load = createLoader();



const defaultLearning = load('src/hooks/use-learning.ts').learningStore.getSnapshot().data;
const storageKey = '@ayetiz/learning/v1';
assert.ok(fs.existsSync(path.join(dist, 'kutuphane.html')), 'Export the main screens before this review');
fs.mkdirSync(previews, { recursive: true });
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'ayetiz-theme-review-'));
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
const deadline = setTimeout(() => { console.error('Theme browser review exceeded its ten-minute time limit.'); cleanup(); process.exit(1); }, 600000);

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
    await wait('document.body.innerText.trim().length>20');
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
  captureFailure = () => screenshot('theme-failure');
  await cdp('Runtime.enable'); await cdp('Page.enable'); await cdp('Network.enable');
  await viewport(390);
  const seed = JSON.parse(JSON.stringify(defaultLearning));
  seed.completedContent = ['beginner:giris']; seed.savedContent = ['devotion:uyku-oncesi'];
  seed.reader.fontSize = 34;
  seed.lastRead = { surah:112, ayah:2, seconds:7, reciter:'ar.alafasy', updatedAt:'2026-10-28T09:00:00Z' };
  seed.journeyResume = { kind:'verse',id:'112',position:2,at:'2026-10-28T09:00:00Z' };
  // Isolated browser profile. Quran requests use explicit test fixtures, not live service validation.
  await cdp('Page.addScriptToEvaluateOnNewDocument', {source: `
    localStorage.setItem('@ayetiz/welcome/v1',JSON.stringify({version:1,completed:true,lastPhotoId:'kaaba'}));
    if(!localStorage.getItem('${storageKey}'))localStorage.setItem('${storageKey}',${JSON.stringify(JSON.stringify(seed))});
    const nativeFetch=window.fetch;window.fetch=async function(input,options){
      const url=String(input);if(!url.startsWith('https://api.alquran.cloud/'))return nativeFetch(input,options);
      const words=['قُلْ هُوَ اللَّهُ أَحَدٌ','اللَّهُ الصَّمَدُ','لَمْ يَلِدْ وَلَمْ يُولَدْ','وَلَمْ يَكُنْ لَهُ كُفُوًا أَحَدٌ'];
      let data;
      if(url.includes('/edition?'))data=[{identifier:'ar.alafasy',englishName:'Test reciter'}];
      else if(url.includes('/surah/112/editions/'))data=['quran-uthmani','tr.diyanet','en.pickthall','ar.alafasy'].map(id=>({edition:{identifier:id},ayahs:words.map((word,i)=>({number:6222+i,numberInSurah:i+1,text:id==='quran-uthmani'?word:'Test translation '+(i+1),audio:'https://example.com/test-audio-'+i+'.mp3'}))}));
      else if(url.includes('/page/1/'))data={number:1,ayahs:[{number:1,numberInSurah:1,page:1,surah:{number:1},text:url.endsWith('quran-uthmani')?'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ':'Test translation'}]};
      else return new Response(JSON.stringify({code:503}),{status:503,headers:{'Content-Type':'application/json'}});
      return new Response(JSON.stringify({code:200,data}),{status:200,headers:{'Content-Type':'application/json'}});
    };
    window.__themePaints=[];
    new MutationObserver(()=>{const el=document.querySelector('[role=heading]');if(el&&window.__themePaints.length<8)window.__themePaints.push(getComputedStyle(el).color);}).observe(document,{childList:true,subtree:true});
  `});
  const palette = load('src/constants/appearance.ts').themes;
  const rgb = hex => 'rgb('+[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)).join(', ')+')';
  const heading = title => `[...document.querySelectorAll('[role=heading]')].find(el=>el.textContent.trim()===${JSON.stringify(title)})`;
  const appearance = async title => evaluate(`(()=>{const el=${heading(title)};if(!el)throw Error('Missing heading '+${JSON.stringify(title)});let parent=el;let bg;while(parent){bg=getComputedStyle(parent).backgroundColor;if(!['rgba(0, 0, 0, 0)','transparent'].includes(bg))break;parent=parent.parentElement;}return {color:getComputedStyle(el).color,background:bg};})()`);
  const results = [];
  await go('/profil'); await wait('document.querySelector("[data-testid=theme-emerald]")');
  assert.equal(await evaluate('document.querySelector("[data-testid=theme-emerald]").getAttribute("aria-checked")'),'true');
  for(const theme of palette){
    await go('/profil'); await wait(`document.querySelector('[data-testid="theme-${theme.id}"]')`);
    await evaluate(`document.querySelector('[data-testid="theme-${theme.id}"]').click()`);
    await wait(`JSON.parse(localStorage.getItem('@ayetiz/appearance/v1'))===${JSON.stringify(theme.id)}`);
    const profileAppearance = await appearance('Profil ve Ayarlar');
    assert.equal(profileAppearance.color,rgb(theme.text),theme.id+' immediate heading');
    assert.equal(profileAppearance.background,rgb(theme.background),theme.id+' immediate background');
    assert.equal(await evaluate('document.querySelectorAll("[role=radio][aria-checked=true][data-testid^=theme-]").length'),1);
    const screens=[];
    for(const [route,title]of [['/gunum','Bugün'],['/kutuphane','Kütüphane'],['/yolculugum','Yolculuğum']]){
      await go(route); await wait(heading(title));
      const actual=await appearance(title);
      assert.equal(actual.color,rgb(theme.text),theme.id+route+' text');
      assert.equal(actual.background,rgb(theme.background),theme.id+route+' background');
      assert.equal(await evaluate('document.documentElement.scrollWidth>innerWidth+1'),false,route+' overflow');
      screens.push({route,...actual});
      await screenshot(theme.id+'-'+route.slice(1));
    }
    await go('/profil'); await wait('document.querySelector("[data-testid=theme-night]")');
    assert.equal(await evaluate(`document.querySelector('[data-testid="theme-${theme.id}"]').getAttribute('aria-checked')`),'true',theme.id+' reload');
    const paints=await evaluate('window.__themePaints');
    assert.ok(paints.length && paints.every(color=>color===rgb(theme.text)),theme.id+' first rendered palette');
    results.push({theme:theme.id,screens,paints});
    console.log('PASS theme selection, persistence and main screens: '+theme.id);
  }
  // Night theme: every shared family, courses, Arabic and both readers.
  const routes=['/kuran','/dualar','/dualar/liste','/dualar/uyku-oncesi','/dualar/sayac','/ogren/namaz','/ogren/abdest','/ogren/tarih','/ogren/inanc','/kissalar','/siyer','/elifba','/tecvid','/isimler','/hesap','/araclar','/oku?sayfa=1','/okuyucu?sure=112'];
  for(const route of routes){
    await go(route); await wait('document.body.innerText.trim().length>30');
    assert.equal(await evaluate('document.body.innerText.includes("Uncaught Error")||document.body.innerText.includes("Something went wrong")'),false,route+' runtime');
    assert.equal(await evaluate('document.documentElement.scrollWidth>innerWidth+1'),false,route+' overflow');
    if(route.startsWith('/oku?'))await wait('document.querySelector("[data-testid=book-scroll]")?.textContent.includes("Test translation")');
    if(route.startsWith('/okuyucu?'))await wait('document.body.innerText.includes("Test translation")');
    if(route.startsWith('/oku'))await screenshot(route.startsWith('/oku?')?'night-book':'night-audio');
  }
  // Readable Arabic retains the selected font and size; theme did not change reader prefs.
  const arabic = await evaluate(`(()=>{const el=[...document.querySelectorAll('*')].find(el=>el.childElementCount===0&&el.textContent.includes('قُلْ'));return el?{color:getComputedStyle(el).color,font:getComputedStyle(el).fontFamily,size:getComputedStyle(el).fontSize}:null})()`);
  assert.ok(arabic); assert.equal(arabic.color,'rgb(255, 255, 255)'); assert.equal(arabic.size,Math.round(seed.reader.fontSize * load('src/constants/quran-fonts.ts').getQuranFont(seed.reader.writingStyle).readerScale)+'px');
  const saved=await evaluate(`JSON.parse(localStorage.getItem('${storageKey}'))`);
  assert.deepEqual(saved.completedContent,seed.completedContent);assert.deepEqual(saved.savedContent,seed.savedContent);assert.deepEqual(saved.reader,seed.reader);
  // Small phones and desktop settings, including all five options.
  await go('/profil');
  for(const width of [320,430,1280]){await viewport(width);assert.equal(await evaluate('document.documentElement.scrollWidth>innerWidth+1'),false,'settings overflow '+width);}
  await viewport(390);await evaluate('document.querySelector("[data-testid=theme-night]").scrollIntoView({block:"center"})');await screenshot('night-settings');
  assert.deepEqual(exceptions,[]);
  fs.writeFileSync(path.join(previews,'theme-review.json'),JSON.stringify({results,nightRoutes:routes,arabic,exceptions,consoleErrors,failedRequests,quran:'mocked test responses; no live audio playback tested'},null,2));
  console.log('PASS: five selectable persisted themes; main screens, night subpages, Arabic, responsive settings, learning data preserved.');
}
main().catch(async error=>{console.error(error);await captureFailure?.().catch(()=>{});process.exitCode=1;}).finally(()=>{clearTimeout(deadline);cleanup();});
