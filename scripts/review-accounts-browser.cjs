// Uses the installed Edge and native CDP; no browser-testing dependency is installed.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..'); const dist = path.join(root, process.argv.includes('--guest') ? 'dist-welcome' : 'dist-account-review');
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
  const apiRequests=[];let consent=false;let failConsent=false;
  const user={id:'11111111-1111-4111-8111-111111111111',aud:'authenticated',role:'authenticated',email:'review@example.invalid',email_confirmed_at:new Date().toISOString(),app_metadata:{provider:'email',providers:['email']},user_metadata:{},identities:[],created_at:new Date().toISOString()};
  const jwt=Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url')+'.'+Buffer.from(JSON.stringify({sub:user.id,aud:'authenticated',role:'authenticated',exp:Math.floor(Date.now()/1000)+3600})).toString('base64url')+'.Zml4dHVyZQ';
  const session=()=>({access_token:jwt,refresh_token:'fixture-refresh',token_type:'bearer',expires_in:3600,user});
  socket.addEventListener('message',event=>{const m=JSON.parse(event.data);if(m.method!=='Fetch.requestPaused')return;void(async()=>{
    const request=m.params.request;const url=new URL(request.url);const body=request.postData?JSON.parse(request.postData):{};if(request.method==='OPTIONS'){await cdp('Fetch.fulfillRequest',{requestId:m.params.requestId,responseCode:200,responseHeaders:[{name:'Access-Control-Allow-Origin',value:'*'},{name:'Access-Control-Allow-Headers',value:'*'},{name:'Access-Control-Allow-Methods',value:'GET,POST,PUT,PATCH,DELETE,OPTIONS'}]});return;}apiRequests.push({path:url.pathname,body});let value={};let status=200;
    if(url.pathname.endsWith('/signup')){consent=body.data?.email_content_opt_in===true;value={user:{...user,email_confirmed_at:null}};}
    else if(url.pathname.endsWith('/verify')){if(body.token!=='123456'){status=403;value={code:'otp_expired',error_code:'otp_expired',msg:'Code expired'};}else value=session();}
    else if(url.pathname.endsWith('/token'))value=session();
    else if(url.pathname.endsWith('/email_preferences'))value=[{content_opt_in:consent}];
    else if(url.pathname.endsWith('/set_email_content_consent')){if(failConsent){status=500;value={message:'fixture failure'};}else{consent=body.enabled;value=null;}}
    else if(url.pathname.endsWith('/logout'))value={};
    else if(url.pathname.endsWith('/recover')||url.pathname.endsWith('/resend'))value={};
    else if(url.pathname.endsWith('/user'))value=user;
    else throw Error('Unexpected fixture endpoint '+url.pathname);
    await cdp('Fetch.fulfillRequest',{requestId:m.params.requestId,responseCode:status,responseHeaders:[{name:'Content-Type',value:'application/json'},{name:'Access-Control-Allow-Origin',value:'*'},{name:'Access-Control-Allow-Headers',value:'*'}],body:Buffer.from(JSON.stringify(value)).toString('base64')});
  })().catch(e=>exceptions.push(e.message));});
  await cdp('Runtime.enable');await cdp('Page.enable');await cdp('Fetch.enable',{patterns:[{urlPattern:'https://account-review.invalid/*'}]});
  await cdp('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await go('/hesap');await wait('!document.querySelector("[data-testid=launch-cover]")');
  if(process.argv.includes('--guest')) { await wait('document.body.innerText.includes("Kayıt hizmeti henüz açılmadı")');assert.equal(await evaluate(`document.querySelector('[aria-label="Hesap e-postası"]').readOnly`),true);await click('Hesap açmadan devam et');await wait('location.pathname==="/gunum"');assert.equal(exceptions.length,0,exceptions.join('\n'));console.log('PASS: no service configured; signup disabled, guest continues to Today.');return;}
  const checkbox='document.querySelector("[role=checkbox]")';await wait(checkbox+' && '+checkbox+'.getAttribute("aria-disabled")!=="true"');
  assert.equal(await evaluate(checkbox+'.getAttribute("aria-checked")'),'false');
  await evaluate(`localStorage.setItem('@ayetiz/gratitude-notes/v1','preserved-notes')`);
  const input=async(label,value)=>{await evaluate(`(()=>{const el=document.querySelector('[aria-label="${label}"]');el.focus();el.select();})()`);await cdp('Input.insertText',{text:value});await delay(150);};
  await input('Hesap e-postası',user.email);await input('Hesap şifresi','example password 99');await input('Şifre tekrarı','example password 99');await screenshot('account-signup');
  await click('Hesap oluştur');await wait('document.body.innerText.includes("Kodu doğrula")');assert.equal(apiRequests.find(r=>r.path.endsWith('/signup')).body.data.email_content_opt_in,false);
  await input('E-posta doğrulama kodu','000000');await click('Kodu doğrula');await wait('document.body.innerText.includes("Kod geçersiz")');
  await input('E-posta doğrulama kodu','123456');await click('Kodu doğrula');await wait('document.body.innerText.includes("GİRİŞ YAPILDI")');await wait(checkbox+'?.getAttribute("aria-checked")==="false"');
  await evaluate(checkbox+'.click()');await wait(checkbox+'.getAttribute("aria-checked")==="true"');assert.equal(consent,true);
  failConsent=true;await evaluate(checkbox+'.click()');await wait('document.body.innerText.includes("İşlem tamamlanamadı")');assert.equal(await evaluate(checkbox+'.getAttribute("aria-checked")'),'true');failConsent=false;
  await evaluate(checkbox+'.click()');await wait(checkbox+'.getAttribute("aria-checked")==="false"');assert.equal(consent,false);await screenshot('account-preferences');
  await click('Hesaptan çıkış yap');await click('Vazgeç');assert.ok(await evaluate('document.body.innerText.includes("GİRİŞ YAPILDI")'));
  await click('Hesaptan çıkış yap');await click('Çıkış yap');await wait('document.body.innerText.includes("Hesap oluştur")');assert.equal(await evaluate('localStorage.getItem("@ayetiz/gratitude-notes/v1")'),'preserved-notes');
  await click('Giriş yap');await input('Hesap e-postası',user.email);await input('Hesap şifresi','example password 99');await evaluate(`[...document.querySelectorAll('[role=button]')].filter(el=>el.innerText.trim()==='Giriş yap').at(-1).click()`);await wait('document.body.innerText.includes("GİRİŞ YAPILDI")');
  assert.ok(!(await evaluate('JSON.stringify(localStorage)')).includes('example password'));assert.ok(!(await evaluate('JSON.stringify(localStorage)')).includes(jwt));
  await click('Hesaptan çıkış yap');await click('Çıkış yap');await wait('document.body.innerText.includes("Hesap oluştur")');await click('Giriş yap');await click('Şifremi unuttum');await input('Hesap e-postası',user.email);await click('Yenileme kodu gönder');await input('E-posta doğrulama kodu','123456');await click('Kodu doğrula');await wait('document.body.innerText.includes("Yeni şifreyi kaydet")');await input('Hesap şifresi','changed password 88');await input('Şifre tekrarı','changed password 88');await click('Yeni şifreyi kaydet');await wait('document.body.innerText.includes("Şifren güncellendi")');
  for(const width of [375,390,430]){await cdp('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:true});assert.ok(await evaluate('document.documentElement.scrollWidth<=innerWidth+1'));}
  assert.equal(exceptions.length,0,exceptions.join('\n'));console.log('PASS (mock HTTP provider): optional signup without consent, email code/error, real SDK login/signout/reset calls, consent save/revoke/failure, local notes preserved, no persisted web tokens/passwords, mobile widths. No real email was sent.');

}
main().catch(async error=>{console.error(error);await captureFailure?.().catch(()=>{});process.exitCode=1;}).finally(()=>{clearTimeout(deadline);cleanup()});
