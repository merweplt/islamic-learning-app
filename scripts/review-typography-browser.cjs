// Uses the installed Edge and native CDP; no browser-testing dependency is installed.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..'); const dist = path.join(root, 'dist-welcome');
const previews = path.join(root, 'docs', 'previews'); fs.mkdirSync(previews, { recursive: true });
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'ayetiz-typography-'));
const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
  let file = path.resolve(dist, `.${pathname}`);
  if (!file.startsWith(dist + path.sep) && file !== dist) { res.writeHead(403); res.end(); return; }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file) && fs.existsSync(file + '.html')) file += '.html';
  if (!fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  const mime = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf', '.webp': 'image/webp' };
  res.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream'); fs.createReadStream(file).pipe(res);
});
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
let browser; let socket; let captureFailure;
const cleanup = () => { socket?.close(); browser?.kill(); server.close(); };
process.on('SIGINT', () => { cleanup(); process.exit(130); });
const deadline = setTimeout(() => { console.error('Browser review exceeded its time limit.'); cleanup(); process.exit(1); }, 180000);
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
  const wait = async (expression, ms = 60000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (await evaluate('!!('+expression+')')) return; } catch {} await delay(250); } throw Error(`Timed out: ${expression}`); };
  const go = async route => { await cdp('Page.navigate', { url: `http://127.0.0.1:4181${route}` }); await wait('document.readyState === "complete"'); await delay(700); };
  const click = async label => { const code = `(() => {const target = [...document.querySelectorAll('[role="button"], [role="tab"]')].find(el => (el.getAttribute('aria-label') === ${JSON.stringify(label)} || el.innerText.trim().startsWith(${JSON.stringify(label)})) && el.getBoundingClientRect().height > 0); if(!target) throw Error('Missing button: '+${JSON.stringify(label)}+'; buttons='+[...document.querySelectorAll('[role="button"], [role="tab"]')].map(el=>el.innerText).join('|')); target.click();})()`; await evaluate(code); await delay(350); };
  const screenshot = async name => { const { data } = await cdp('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(previews, name + '.png'), Buffer.from(data, 'base64')); };
  captureFailure = () => screenshot('typography-review-failure');
  await cdp('Runtime.enable');await cdp('Page.enable');
  const registered = [
    'AyetizSerif-Regular', 'AyetizSerif-SemiBold', 'AyetizSerif-Bold',
    'AyetizSans-Regular', 'AyetizSans-Medium', 'AyetizSans-SemiBold', 'AyetizSans-Bold',
  ];
  const fontReady = async () => {
    await wait(`(() => { const names=[...document.fonts].map(f=>f.family.replace(/["']/g,'')); return ${JSON.stringify(registered)}.every(n=>names.includes(n)); })()`);
    await evaluate(`Promise.all(${JSON.stringify(registered)}.map(name=>document.fonts.load('16px "'+name+'"','İıŞşĞğÇçÖöÜü'))).then(()=>true)`);
    await wait(`(() => {
      const wanted = ${JSON.stringify(registered)};
      const actual = [...document.fonts].map(face => ({ family: face.family.replace(/["']/g, ''), status: face.status }));
      return wanted.every(name => actual.some(face => face.family === name && face.status === 'loaded') && document.fonts.check('16px "' + name + '"', 'İıŞşĞğÇçÖöÜü'));
    })()`);
    await evaluate('document.fonts.ready.then(() => true)');
  };
  const visible = `el => { const r=el.getBoundingClientRect();return r.width>0 && r.height>0; }`;
  const family = async expression => evaluate(`(() => {const el=${expression};return el ? getComputedStyle(el).fontFamily : null;})()`);
  const assertFont = async (expression, expected, message) => {
    const actual = await family(expression);
    assert.ok(actual && actual.includes(expected), message + ': ' + actual);
    return actual;
  };
  const assertLayout = async label => {
    const bounds=await evaluate(`(() => {
      const content=document.querySelector('[data-testid=main-screen-content]') || document.querySelector('[data-testid=main-screen-scroll]')?.firstElementChild;
      const tabs=document.querySelector('[role=tablist]');
      const r=content?.getBoundingClientRect();const t=tabs?.getBoundingClientRect();
      return {width:r?.width,left:r?.left,tabWidth:t?.width,tabLeft:t?.left,overflow:document.documentElement.scrollWidth>innerWidth+1};
    })()`);
    assert.equal(bounds.overflow,false,label+' horizontal overflow');
    const expected=await evaluate('innerWidth>=768?720:innerWidth');
    assert.ok(Math.abs(bounds.width-expected)<2,label+' content width '+JSON.stringify(bounds));
    assert.ok(Math.abs(bounds.tabWidth-expected)<2,label+' navigation width '+JSON.stringify(bounds));
    assert.ok(Math.abs(bounds.tabLeft-bounds.left)<2,label+' navigation alignment');
    return bounds;
  };
  const results=[];
  const paragraphs={ '/gunum':'Huzurlu bir güne', '/kutuphane':'İslam’ı adım adım öğren', '/yolculugum':'Küçük adımların biriktiği yer.' };
  for (const route of (process.argv.includes('--profile-only') ? [] : ['/gunum','/kutuphane','/yolculugum'])) {
    await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
    await go(route);
    await wait('document.querySelector("[role=tablist]") && !document.querySelector("[data-testid=launch-cover]")');
    await fontReady();
    const titleFont=await assertFont(`([...document.querySelectorAll('[role=heading]')].find(${visible}))`,'AyetizSerif-','Page heading '+route);
    const paragraph=`([...document.querySelectorAll('div,span,p')].find(el => el.children.length===0 && el.textContent.includes(${JSON.stringify(paragraphs[route])}) && (${visible})(el)))`;
    const bodyFont=await assertFont(paragraph,'AyetizSans-','Body paragraph '+route);
    for (const width of [320,390,430,1280]) {
      await cdp('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:width<768});
      await delay(250);
      const bounds=await assertLayout(route+' '+width);
      const icon=await evaluate(`(() => {const el=[...document.querySelectorAll('[data-testid^=design-icon-]')].find(${visible});return el ? getComputedStyle(el).fontFamily : null;})()`);
      assert.ok(icon && icon.includes('AyetizSymbols'),'Icon font preserved '+route+' '+width+': '+icon);
      if(route==='/gunum') {
        const tools=await evaluate(`(() => {const el=document.querySelector('[data-testid=today-tools-link]');const r=el.getBoundingClientRect();return {height:r.height,shortcuts:document.querySelectorAll('[data-testid=today-actions] > [role=button]').length};})()`);
        assert.ok(tools.height>=44&&tools.height<=64,'Tools height '+JSON.stringify(tools));
        assert.equal(tools.shortcuts,4,'Home shortcuts preserved');
      }
      if(route==='/kutuphane' && width===320) {
        const clipped=await evaluate(`(() => {
          const failures=[];
          for(const id of ['giris','namaz','abdest']) {
            const card=document.querySelector('[data-testid="library-'+id+'"]');const outer=card.getBoundingClientRect();
            const walker=document.createTreeWalker(card,NodeFilter.SHOW_TEXT);let node;
            while((node=walker.nextNode())) {
              if(!node.textContent.trim())continue;
              const parent=node.parentElement;if(getComputedStyle(parent).fontFamily.includes('AyetizSymbols'))continue;
              const range=document.createRange();range.selectNodeContents(node);
              for(const r of range.getClientRects())if(r.width>0&&(r.left<outer.left-1||r.right>outer.right+1||r.top<outer.top-1||r.bottom>outer.bottom+1))failures.push({id,text:node.textContent,rect:{left:r.left,right:r.right,top:r.top,bottom:r.bottom},card:{left:outer.left,right:outer.right,top:outer.top,bottom:outer.bottom}});
            }
          }
          return failures;
        })()`);
        assert.deepEqual(clipped,[],'Narrow library card text must remain inside its card');
      }
      await screenshot('typography-'+route.slice(1)+'-'+width);
      results.push({route,width,titleFont,bodyFont,...bounds});
    }
  }
  // Profile is read only: opening and cancelling the form does not write user data.
  await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await go('/profil');await fontReady();
  await wait(`(() => [...document.querySelectorAll('[role=button]')].some(el => el.innerText.trim()==='Bu cihazda profil oluştur' && el.getAttribute('aria-disabled')!=='true'))()`);
  await click('Bu cihazda profil oluştur');
  await wait('document.querySelector("input,textarea")');
  const inputFont=await assertFont('document.querySelector("input,textarea")','AyetizSans-','Profile text input');
  assert.equal(await evaluate('document.documentElement.scrollWidth>innerWidth+1'),false,'Profile form overflow');
  await screenshot('typography-profile-form-390');await click('Vazgeç');
  // Elif Bâ uses local letters, so checking Arabic does not request remote Qur’an data.
  await go('/elifba');await fontReady();
  await wait('document.querySelector("[data-testid=elifba-selected-letter]")');
  const arabicFont=await family('document.querySelector("[data-testid=elifba-selected-letter]")');
  assert.ok(arabicFont && /ComputerQuran|AmiriQuran/.test(arabicFont),'Arabic font preserved: '+arabicFont);
  assert.ok(await evaluate(`(() => {const el=document.querySelector('[data-testid=elifba-selected-letter]');return /[\u0600-\u06ff]/.test(el.textContent) && getComputedStyle(el).direction==='rtl';})()`),'Arabic letter and reading direction preserved');
  assert.equal(await evaluate('document.documentElement.scrollWidth>innerWidth+1'),false,'Elif Bâ overflow');
  await screenshot('typography-elifba-390');
  await go('/tecvid?bolum=giris');await fontReady();
  await wait(`document.querySelector('[aria-label^="Vurgulanan Arapça örnek"]')`);
  await wait(`(()=>{const el=document.querySelector('[aria-label^="Vurgulanan Arapça örnek"]');return getComputedStyle(el).fontFamily.includes('ComputerQuran');})()`);
  const nestedArabic=await evaluate(`(()=>{const el=document.querySelector('[aria-label^="Vurgulanan Arapça örnek"]');return {parent:getComputedStyle(el).fontFamily,child:getComputedStyle(el.querySelector('span,div')).fontFamily,text:el.textContent}})()`);
  assert.equal(nestedArabic.child,nestedArabic.parent,'Nested Arabic highlight must inherit its Arabic font');
  await go('/kaynaklar');await fontReady();await click('Lisans metnini göster');assert.ok(await evaluate('document.body.innerText.includes("SIL OPEN FONT LICENSE")'),'Font license is available inside the app');
  assert.equal(exceptions.length,0,exceptions.join('\n'));
  fs.writeFileSync(path.join(previews,'typography-review.json'),JSON.stringify({fonts:registered,measurements:results,inputFont,arabicFont,exceptions},null,2));
  console.log('PASS: bundled Lora/Manrope fonts loaded; 3 main screens × 4 widths (320/390/430/1280), heading/body/input typography, preserved Arabic/icon fonts, narrow library text, compact tools and responsive tabs.');

}
main().catch(async error=>{console.error(error);await captureFailure?.().catch(()=>{});process.exitCode=1;}).finally(()=>{clearTimeout(deadline);cleanup()});
