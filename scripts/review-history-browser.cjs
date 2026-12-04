// Reviews the history-stage1 web export using installed Edge and CDP. No dependency is installed.
// Run sequentially with the other browser reviews: this harness owns ports 4181 and 9239.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const { createLoader, courses } = require('./learning-content-tools.cjs');
const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist', 'history-stage1');
const previews = path.join(root, 'dist', 'history-stage1-review');
const load = createLoader();
const allCourses = courses(load);


const defaultLearning = load('src/hooks/use-learning.ts').learningStore.getSnapshot().data;
const storageKey = '@ayetiz/learning/v1';
assert.equal(allCourses.length, 14, 'All fourteen catalogue courses must be available before exporting/reviewing');
assert.ok(fs.existsSync(path.join(dist, 'ogren', 'tarih.html')) || fs.existsSync(path.join(dist, 'ogren', 'tarih', 'index.html')), 'Export the history route before running this review');
fs.mkdirSync(previews, { recursive: true });
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'ayetiz-history-stage1-'));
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
const deadline = setTimeout(() => { console.error('History browser review exceeded its ten-minute time limit.'); cleanup(); process.exit(1); }, 600000);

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
  captureFailure = () => screenshot('history-failure');
  const stored = () => evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(storageKey)}) || 'null')`);
  const headingReady = async title => wait(`document.body.innerText.includes(${JSON.stringify(title)})`);
  const unitReady = async unit => {
    await wait(`document.querySelector('[data-testid="learning-paragraph-0-0"]')?.textContent===${JSON.stringify(unit.sections[0].paragraphs[0].tr)}`);
    await headingReady(unit.title.tr);
    await evaluate('document.fonts.ready.then(()=>true)');
  };
  await cdp('Runtime.enable'); await cdp('Page.enable'); await cdp('Network.enable');
  const history = allCourses.find(course => course.id === 'tarih');
  assert.equal(history.units.length, 8);
  await viewport(390); await go('/kategoriler'); await headingReady('Kütüphaneyi Keşfet');
  // Seed only the disposable browser profile, preserving representative existing records.
  const seed = JSON.parse(JSON.stringify(defaultLearning));
  seed.savedContent = ['devotion:uyku-oncesi']; seed.completedContent = ['beginner:giris'];
  seed.savedVerses = [{ surah: 112, ayah: 1 }];
  await evaluate(`localStorage.setItem(${JSON.stringify(storageKey)},${JSON.stringify(JSON.stringify(seed))})`);
  await go('/kategoriler'); await headingReady('Kütüphaneyi Keşfet'); await click('İslam Tarihi');
  await wait("location.pathname==='/ogren/tarih' && document.querySelectorAll('[data-testid^=learning-unit-]').length===8");
  const measurements = [];
  const layout = async label => {
    const value = await evaluate(`({width:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth+1,options:[...document.querySelectorAll('[role=radio]')].map(el=>el.getBoundingClientRect().height)})`);
    assert.equal(value.overflow, false, label + ' overflow');
    assert.ok(value.options.every(height => height >= 44), label + ' touch targets');
    measurements.push({ label, ...value });
  };
  for (const width of [320,390,430,1280]) { await viewport(width); await layout('overview'); }
  await viewport(390); await screenshot('history-overview-390');
  await evaluate(`document.querySelector('[data-testid="learning-unit-${history.units[0].id}"]').click()`);
  for (let index = 0; index < history.units.length; index++) {
    const unit = history.units[index]; await unitReady(unit);
    assert.equal(await evaluate("new URL(location.href).searchParams.get('unite')"), unit.id);
    const body = Array.from(unit.sections.flatMap(section => section.paragraphs.map(p => p.tr))); 
    assert.deepEqual(await evaluate("[...document.querySelectorAll('[data-testid^=learning-paragraph-]')].map(el=>el.textContent)"), body);
    assert.equal(await evaluate("[...document.querySelectorAll('[role=radio]')].every(el=>el.getAttribute('aria-checked')==='false')"), true);
    await evaluate(`document.querySelectorAll('[role=radio]')[${unit.check.correct}].click()`);
    await headingReady(unit.check.explanation.tr);
    for (const width of [320,390,430,1280]) { await viewport(width); await layout(unit.id); }
    if (index === 0) {
      await viewport(390); await screenshot('history-reading-390');
      // Check the existing source handler without opening an external page.
      await evaluate('window.__originalOpen=window.open;window.__source=null;window.open=url=>{window.__source=String(url);return null;}');
      try { await click(unit.sources[0].title); await wait(`window.__source===${JSON.stringify(unit.sources[0].url)}`); }
      finally { await evaluate('window.open=window.__originalOpen'); }
      await click('Okudum · Devam et'); await unitReady(history.units[1]);
      await wait(`JSON.parse(localStorage.getItem(${JSON.stringify(storageKey)})||'{}').journeyResume?.id==='tarih--${history.units[1].id}'`);
      await cdp('Page.reload'); await unitReady(history.units[1]);
      await click('Bütün bölümler'); await headingReady(history.intro.tr);
      await click('Öğrenmeye devam et'); await unitReady(history.units[1]);
      await click('Önceki bölüm'); await unitReady(unit);
      // First unit is already complete; repeat completion must remain idempotent.
      await click('Okundu · Devam et');
    } else {
      await click('Okudum · Devam et');
    }
  }
  await headingReady(history.intro.tr); await headingReady('8 / 8');
  await cdp('Page.reload'); await headingReady('8 / 8');
  const persisted = await stored();
  assert.equal(persisted.completedContent.filter(key=>key.startsWith('course:tarih:')).length,8);
  assert.ok(persisted.completedContent.includes('beginner:giris'));
  assert.deepEqual(persisted.savedContent,seed.savedContent);assert.deepEqual(persisted.savedVerses,seed.savedVerses);
  persisted.reader.language='en';
  await evaluate(`localStorage.setItem(${JSON.stringify(storageKey)},${JSON.stringify(JSON.stringify(persisted))})`);
  for(const unit of history.units){
    await go('/ogren/tarih?unite='+unit.id);
    await wait(`document.querySelector('[data-testid="learning-paragraph-0-0"]')?.textContent===${JSON.stringify(unit.sections[0].paragraphs[0].en)}`);
    assert.deepEqual(await evaluate("[...document.querySelectorAll('[data-testid^=learning-paragraph-]')].map(el=>el.textContent)"),Array.from(unit.sections.flatMap(section=>section.paragraphs.map(p=>p.en))));
    await headingReady(unit.check.question.en);await viewport(320);await layout(unit.id+' English');
  }
  await screenshot('history-english-320');
  assert.deepEqual(exceptions,[]);assert.deepEqual(consoleErrors.filter(message=>!/favicon\.ico/.test(message)),[]);
  assert.deepEqual(failedRequests.filter(item=>!item.url.endsWith('/favicon.ico')),[]);
  fs.writeFileSync(path.join(previews,'history-review.json'),JSON.stringify({course:'tarih',units:8,languages:['tr','en'],widths:[320,390,430,1280],measurements,cardNavigation:true,completion:true,refresh:true,resume:true,previousUnit:true,sourceHandler:true,preservedRecords:true,exceptions,consoleErrors,failedRequests},null,2));
  console.log('PASS: history card, eight units, quizzes, previous/next, persisted completion, refresh/resume, preserved records, source handler, Turkish/English and responsive widths.');
}
main().catch(async error=>{console.error(error);await captureFailure?.().catch(()=>{});process.exitCode=1;}).finally(()=>{clearTimeout(deadline);cleanup();});
