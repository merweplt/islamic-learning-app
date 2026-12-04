// Reviews all 60 daily welcomes in an isolated browser with a controllable local clock.
// Run sequentially with the other browser reviews: this harness owns ports 4181 and 9239.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const { createLoader } = require('./learning-content-tools.cjs');
const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist', 'daily-welcome');
const previews = path.join(root, 'dist', 'daily-welcome-review');
const load = createLoader();



const defaultLearning = load('src/hooks/use-learning.ts').learningStore.getSnapshot().data;
const storageKey = '@ayetiz/learning/v1';
assert.ok(fs.existsSync(path.join(dist, 'kutuphane.html')), 'Export the main screens before this review');
fs.mkdirSync(previews, { recursive: true });
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'ayetiz-daily-welcome-'));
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
const deadline = setTimeout(() => { console.error('Daily welcome browser review exceeded its ten-minute time limit.'); cleanup(); process.exit(1); }, 600000);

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
  captureFailure = () => screenshot('daily-welcome-failure');
  await cdp('Runtime.enable');await cdp('Page.enable');await cdp('Network.enable');
  await cdp('Emulation.setTimezoneOverride',{timezoneId:'Europe/Istanbul'});
  const messages=load('src/constants/daily-welcome-messages.ts').dailyWelcomeMessages;
  const palette=load('src/constants/appearance.ts').themes;
  const seed=JSON.parse(JSON.stringify(defaultLearning));
  seed.completedContent=['beginner:giris'];seed.savedVerses=[{surah:112,ayah:1}];
  await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`
    const OriginalDate=Date;
    window.__welcomeWallStart=OriginalDate.now();window.__welcomeNow=new OriginalDate(2026,0,1,12).getTime();
    window.__setWelcomeNow=(timestamp,notify=true)=>{window.__welcomeNow=timestamp;window.__welcomeWallStart=OriginalDate.now();if(notify)window.dispatchEvent(new Event('focus'));};
    window.Date=class extends OriginalDate{
      constructor(...args){super(...(args.length?args:[window.__welcomeNow+OriginalDate.now()-window.__welcomeWallStart]));}
      static now(){return window.__welcomeNow+OriginalDate.now()-window.__welcomeWallStart;}
    };
    localStorage.setItem('@ayetiz/welcome/v1',JSON.stringify({version:1,completed:true,lastPhotoId:'kaaba'}));
    if(!localStorage.getItem('${storageKey}'))localStorage.setItem('${storageKey}',${JSON.stringify(JSON.stringify(seed))});
    const originalFetch=window.fetch;window.fetch=(url,options)=>String(url).startsWith('https://api.alquran.cloud/')?Promise.resolve(new Response('{}',{status:503})):originalFetch(url,options);
  `});
  await viewport(320);await go('/gunum');
  const current=()=>evaluate('document.querySelector("[data-testid=daily-welcome-message]")?.textContent');
  const setDate=async(y,m,d,h=12,min=0,sec=0,ms=0,notify=true)=>evaluate(`window.__setWelcomeNow(new Date(${y},${m},${d},${h},${min},${sec},${ms}).getTime(),${notify})`);
  await wait('document.querySelector("[data-testid=daily-welcome-message]")?.textContent.length>0');
  assert.equal(await current(),messages[0].tr);
  const results=[];
  for(const theme of palette){
    for(const language of ['tr','en']){
      await evaluate(`localStorage.setItem('@ayetiz/appearance/v1',JSON.stringify(${JSON.stringify(theme.id)}));const record=JSON.parse(localStorage.getItem('${storageKey}'));record.reader.language=${JSON.stringify(language)};localStorage.setItem('${storageKey}',JSON.stringify(record));`);
      await go('/gunum');await wait(`document.querySelector('[data-testid=daily-welcome-message]')?.textContent===${JSON.stringify(messages[0][language])}`);
      await evaluate('document.fonts.ready.then(()=>true)');
      for(const width of [320,390]){
        await viewport(width);
        const samples=await evaluate(`(async()=>{
          const messages=${JSON.stringify(messages)};const language=${JSON.stringify(language)};const results=[];
          for(let i=0;i<messages.length;i++){
            window.__setWelcomeNow(new Date(2026,0,1+i,12).getTime());
            const deadline=performance.now()+3000;
            while(document.querySelector('[data-testid=daily-welcome-message]')?.textContent!==messages[i][language]&&performance.now()<deadline)await new Promise(r=>requestAnimationFrame(r));
            await new Promise(r=>requestAnimationFrame(r));
            const el=document.querySelector('[data-testid=daily-welcome-message]');const r=el.getBoundingClientRect();const parent=el.parentElement.getBoundingClientRect();
            const card=document.querySelector('[data-testid=today-prayer-card]').getBoundingClientRect();
            results.push({id:messages[i].id,correct:el.textContent===messages[i][language],fits:el.scrollHeight<=el.clientHeight+1&&el.scrollWidth<=el.clientWidth+1&&r.right<=parent.right+1,cardClear:card.top>=r.bottom+8,height:r.height,overflow:document.documentElement.scrollWidth>innerWidth+1});
          }
          return results;
        })()`);
        assert.equal(samples.length,60);
        for(const sample of samples){assert.ok(sample.correct,theme.id+' '+language+' '+sample.id+' text');assert.ok(sample.fits,theme.id+' '+language+' '+sample.id+' fits');assert.ok(sample.cardClear,theme.id+' '+language+' '+sample.id+' prayer card clear');assert.equal(sample.overflow,false,'horizontal overflow');}
        results.push({theme:theme.id,language,width,samples});
        if(width===320){await setDate(2026,0,7);await delay(100);await screenshot(theme.id+'-'+language+'-long-320');}
      }
      console.log('PASS 60 messages at 320/390px: '+theme.id+' '+language);
    }
  }
  // Reload chooses the same civil day without storing a greeting counter.
  await setDate(2026,0,1);await wait(`document.querySelector('[data-testid=daily-welcome-message]')?.textContent===${JSON.stringify(messages[0].en)}`);
  await go('/gunum');assert.equal(await current(),messages[0].en);
  // Select Turkish through the actual settings control; changing language must not change ID/day.
  await click('Reminder preferences');await wait('location.pathname==="/profil"');
  await evaluate(`(()=>{const radio=[...document.querySelectorAll('[role=radio]')].find(el=>el.textContent.trim()==='Türkçe');if(!radio)throw Error('Missing Turkish language');radio.click();})()`);
  await wait(`JSON.parse(localStorage.getItem('${storageKey}')).reader.language==='tr'`);
  await evaluate('history.back()');await wait('location.pathname==="/gunum"');
  await wait(`document.querySelector('[data-testid=daily-welcome-message]')?.textContent===${JSON.stringify(messages[0].tr)}`);
  // No event is dispatched here: the timer itself must turn the visible message at midnight.
  await setDate(2026,0,1,23,59,59,500);await delay(850);
  await wait(`document.querySelector('[data-testid=daily-welcome-message]')?.textContent===${JSON.stringify(messages[1].tr)}`);
  // A resumed/focused web page rechecks immediately after a suspended date change.
  await setDate(2026,0,3,12,0,0,0,false);await evaluate('window.dispatchEvent(new Event("pageshow"))');
  await wait(`document.querySelector('[data-testid=daily-welcome-message]')?.textContent===${JSON.stringify(messages[2].tr)}`);
  // Same instant, new local timezone: the day changes only because the local date changed.
  await evaluate("window.__setWelcomeNow(Date.parse('2026-01-01T01:00:00Z'))");
  await wait(`document.querySelector('[data-testid=daily-welcome-message]')?.textContent===${JSON.stringify(messages[0].tr)}`);
  await cdp('Emulation.setTimezoneOverride',{timezoneId:'America/New_York'});await evaluate('window.dispatchEvent(new Event("focus"))');
  await wait(`document.querySelector('[data-testid=daily-welcome-message]')?.textContent===${JSON.stringify(messages[59].tr)}`);
  // Restore timezone; existing navigation, prayer entry and records still work.
  await cdp('Emulation.setTimezoneOverride',{timezoneId:'Europe/Istanbul'});await evaluate('window.dispatchEvent(new Event("focus"))');
  await click('Namaz vakitlerini aç');await wait('location.pathname==="/vakitler"');
  const stored=await evaluate(`JSON.parse(localStorage.getItem('${storageKey}'))`);
  assert.deepEqual(stored.completedContent,seed.completedContent);assert.deepEqual(stored.savedVerses,seed.savedVerses);
  assert.deepEqual(exceptions,[]);
  fs.writeFileSync(path.join(previews,'daily-welcome-review.json'),JSON.stringify({cases:results.length*60,results,midnight:true,resume:true,languageSwitch:true,timezones:true,reload:true,recordsPreserved:true,exceptions,consoleErrors},null,2));
  console.log('PASS: 1200 layouts, 5 themes, 2 languages, 60 messages, midnight, resume, timezone, language switch, reload, prayer navigation and records.');
}
main().catch(async error=>{console.error(error);await captureFailure?.().catch(()=>{});process.exitCode=1;}).finally(()=>{clearTimeout(deadline);cleanup();});
