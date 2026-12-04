// Uses the installed Edge and native CDP; no browser-testing dependency is installed.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..'); const dist = path.join(root, 'dist');
const previews = path.join(root, 'docs', 'previews'); fs.mkdirSync(previews, { recursive: true });
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'ayetiz-review-'));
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
  await new Promise(resolve => server.listen(4179, '127.0.0.1', resolve));
  browser = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=9237', `--user-data-dir=${profile}`, 'about:blank'], { windowsHide: true, stdio: 'ignore' });
  let targets;
  for (let i = 0; i < 12; i++) { try { targets = await (await fetch('http://127.0.0.1:9237/json/list', { signal: AbortSignal.timeout(1000) })).json(); if (targets.length) break; } catch {} await delay(200); }
  assert.ok(targets?.length, 'Edge failed to start');
  socket = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { const timer = setTimeout(() => reject(Error('CDP WebSocket connection timed out')), 5000); socket.addEventListener('open', () => { clearTimeout(timer); resolve(); }, { once: true }); socket.addEventListener('error', () => { clearTimeout(timer); reject(Error('CDP WebSocket could not connect')); }, { once: true }); });
  let id = 0; const pending = new Map(); const exceptions = [];
  socket.addEventListener('message', event => { const message = JSON.parse(event.data); if (message.method === 'Runtime.exceptionThrown') exceptions.push(message.params.exceptionDetails.text + ': ' + (message.params.exceptionDetails.exception?.description || '')); if (message.id) { const promise = pending.get(message.id); if (promise) { pending.delete(message.id); if (message.error) promise.reject(Error(message.error.message)); else promise.resolve(message.result); } } });
  const cdp = (method, params = {}) => new Promise((resolve, reject) => { const requestId = ++id; pending.set(requestId, { resolve, reject }); socket.send(JSON.stringify({ id: requestId, method, params })); });
  const evaluate = async expression => { const result = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true }); if (result.exceptionDetails) throw Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text); return result.result?.value; };
  const wait = async (expression, ms = 15000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (await evaluate(expression)) return; } catch {} await delay(250); } throw Error(`Timed out: ${expression}`); };
  const go = async route => { await cdp('Page.navigate', { url: `http://127.0.0.1:4179${route}` }); await wait('document.readyState === "complete"'); await delay(700); };
  const click = async label => { const code = `(() => {const target = [...document.querySelectorAll('[role="button"]')].find(el => (el.getAttribute('aria-label') === ${JSON.stringify(label)} || el.innerText.trim().startsWith(${JSON.stringify(label)})) && el.getBoundingClientRect().height > 0); if(!target) throw Error('Missing button: '+${JSON.stringify(label)}+'; buttons='+[...document.querySelectorAll('[role="button"]')].map(el=>el.innerText).join('|')); target.click();})()`; await evaluate(code); await delay(350); };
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
  socket.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    if (message.method !== 'Runtime.consoleAPICalled') return;
    const output = message.params.args.map(argument => String(argument.value ?? argument.description ?? '')).join(' ');
    if (/Encountered two children with the same key|Each child in a list should have a unique/i.test(output)) exceptions.push(output);
  });
  await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `const NativeAudio=window.Audio;window.__reviewAudio=[];window.Audio=function(...args){const audio=new NativeAudio(...args);window.__reviewAudio.push(audio);return audio;};window.Audio.prototype=NativeAudio.prototype;` });
  if (process.argv.includes('--devotions-only')) {
    const write = async (label, value) => {
      const selector = '[aria-label="' + label + '"]';
      await evaluate('document.querySelector(' + JSON.stringify(selector) + ').focus()');
      await evaluate('document.querySelector(' + JSON.stringify(selector) + ').select()');
      await cdp('Input.insertText', { text: value }); await delay(250);
    };
    await go('/dualar');
    await wait('document.body.innerText.includes("GÜNÜN DUASI") && document.body.innerText.includes("GÜNÜN ZİKRİ")');
    await screenshot('devotions-home');
    await click('Dualar kütüphanesi');
    await wait('document.body.innerText.includes("8 İÇERİK")');
    await write('Dua ve zikir ara', 'keder');
    await wait('document.body.innerText.includes("1 İÇERİK")');
    await click('Endişe ve keder karşısında dua');
    await wait('!!document.querySelector("[data-testid=devotion-arabic]")');
    assert.ok(await evaluate('getComputedStyle(document.querySelector("[data-testid=devotion-arabic]")).fontFamily.includes("ComputerQuran")'));
    assert.ok(await evaluate('[...document.querySelectorAll("[role=button]")].some(el => el.innerText.includes("Arapça ses kaydı yok") && el.getAttribute("aria-disabled") === "true")'));
    await go('/dualar/uyku-oncesi');
    await wait('document.body.innerText.includes("Favorilere ekle")');
    await click('Favorilere ekle'); await wait('JSON.parse(localStorage.getItem("@ayetiz/learning/v1"))?.savedContent.includes("devotion:uyku-oncesi")');
    await screenshot('devotions-detail');
    await go('/dualar/liste?favoriler=1'); await wait('document.body.innerText.includes("1 İÇERİK")');
    await click('Uyku öncesinde'); await click('Ezberleme moduna geç');
    await wait('JSON.parse(localStorage.getItem("@ayetiz/learning/v1"))?.devotions?.lastContentId === "uyku-oncesi"');
    const visibleArabic = '[...document.querySelectorAll("[data-testid=devotion-arabic]")].filter(node => node.getBoundingClientRect().height > 0 && !node.closest(\'[aria-hidden="true"]\')).length';
    await click('Arapça metin'); await wait(`(${visibleArabic}) === 0`);
    await click('Arapça metin'); await wait(`(${visibleArabic}) === 1`);
    await click('Türkçe okunuş'); assert.ok(!(await evaluate('document.body.innerText')).includes('Bismikellâhümme emûtü'));
    await click('Türkçe okunuş'); await click('Türkçe anlam'); await click('Türkçe anlam');
    await screenshot('devotions-memorize');
    // Controlled browser speech engine: verify wiring/lifecycle, not audible device output.
    await evaluate('window.__speechCalls=[]; window.__speechStops=0; window.__speechTimer=null; Object.defineProperty(window,"SpeechSynthesisUtterance",{configurable:true,value:class{}}); Object.defineProperty(window,"speechSynthesis",{configurable:true,value:{getVoices(){return [{voiceURI:"test-tr",name:"Test Turkish",lang:"tr-TR",default:true,localService:true}]},speak(message){window.__speechCalls.push({text:message.text,lang:message.lang});window.__speechTimer=setTimeout(()=>message.onend?.({}),80)},cancel(){window.__speechStops++;clearTimeout(window.__speechTimer)},speaking:false}}); true');
    if (await evaluate('[...document.querySelectorAll("[role=button]")].some(el => el.innerText.includes("Ses seçeneklerini yeniden kontrol et") && el.getBoundingClientRect().height > 0 && !el.closest(\'[aria-hidden="true"]\'))')) await click('Ses seçeneklerini yeniden kontrol et');
    await click('Türkçe anlamı tekrarla');
    await wait('window.__speechCalls.length >= 2');
    await click('Anlam tekrarını durdur');
    const spoken = await evaluate('window.__speechCalls.length'); await delay(300);
    assert.equal(await evaluate('window.__speechCalls.length'), spoken);
    assert.equal(await evaluate('window.__speechCalls[0].lang'), 'tr-TR');
    await click('Türkçe anlamı otomatik seslendir');
    const stopped = await evaluate('window.__speechStops');
    await click('Detayına dön');
    assert.ok(await evaluate('window.__speechStops > ' + stopped));
    await go('/dualar/sayac?id=subhanallah');
    await write('Kişisel tekrar hedefi', '5'); await click('Kişisel hedefi kaydet');
    await click('Sayacı bir artır'); await click('Sayacı bir artır'); await click('Sayacı bir artır');
    await wait('JSON.parse(localStorage.getItem("@ayetiz/learning/v1"))?.devotions?.counters?.subhanallah?.count === 3');
    assert.ok((await evaluate('document.body.innerText')).includes('33 tekrar'));
    await go('/dualar/sayac?id=subhanallah');
    await wait('document.querySelector("[data-testid=devotion-count]")?.textContent === "3"');
    assert.equal(await evaluate('document.querySelector("[aria-label=\\"Kişisel tekrar hedefi\\"]").value'), '5');
    await screenshot('devotions-counter');
    await click('Sayacı sıfırla'); await wait('document.querySelector("[data-testid=devotion-count]")?.textContent === "0"');
    assert.equal((await saved()).devotions.counters.subhanallah.personalTarget, 5);
    await go('/dualar/rehber'); await click('Endişeliyim');
    await wait('document.body.innerText.includes("Arşivdeki eşleşmeler")');
    assert.ok((await evaluate('document.body.innerText')).includes('Endişe ve keder karşısında dua'));
    await write('Durumunu anlat', 'çörek hamuru'); await click('Arşivde uygun içerik ara');
    await wait('document.body.innerText.includes("Uygun bir eşleşme bulunamadı")');
    assert.ok(!JSON.stringify(await saved()).includes('çörek hamuru'));
    await go('/arsiv'); await click('Uyku öncesinde');
    await wait('location.pathname === "/dualar/uyku-oncesi"');
    await go('/dualar'); await wait('document.body.innerText.includes("ÇALIŞMANA DEVAM ET")');
    await cdp('Emulation.setDeviceMetricsOverride', { width: 320, height: 720, deviceScaleFactor: 1, mobile: true });
    for (const route of ['/dualar', '/dualar/liste', '/dualar/liste?tur=zikir', '/dualar/rehber', '/dualar/sayac', '/dualar/salavat-ibrahimiyye', '/dualar/ezber/uyku-oncesi']) {
      await go(route);
      assert.ok(await evaluate('document.documentElement.scrollWidth <= 320'), 'Overflow: ' + route);
    }
    await screenshot('devotions-320');
    await go('/kutuphane');
    assert.ok(!(await evaluate('document.body.innerText')).includes('Dualar ve Zikirler'));
    assert.equal(await evaluate('document.querySelectorAll("[role=tab]").length'), 3);
    assert.equal(exceptions.length, 0, exceptions.join('\n'));
    console.log('PASS: devotion search, exact Arabic font, favorites/archive routing, memorization/resume, controlled TTS lifecycle/repeat, persisted counter/target, guide privacy/no-match, 320px and unchanged library/three tabs.');
    return;
  }
  if (process.argv.includes('--theme-only')) {
    for (const width of [390, 320]) {
      await cdp('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: true });
      for (const route of ['gunum', 'kutuphane', 'yolculugum', 'profil', 'kuran', 'siyer', 'elifba', 'tecvid', 'kissalar', 'ahlak', 'isimler', 'kible', 'vakitler', 'arsiv', 'defter', 'bahcem']) {
        await go('/' + route);
        assert.ok(await evaluate('document.documentElement.scrollWidth <= ' + width), 'Horizontal overflow: ' + route + '/' + width);
        assert.ok(await evaluate('[...document.querySelectorAll("div")].some(el => { const rect=el.getBoundingClientRect(); return getComputedStyle(el).backgroundColor === "rgb(251, 244, 232)" && rect.width >= 300 && rect.height >= 400; })'), 'Missing shared cream background: ' + route);
        if (['gunum', 'kutuphane', 'yolculugum', 'elifba'].includes(route)) await screenshot('theme-' + route + '-' + width);
      }
    }
    assert.equal(exceptions.length, 0, exceptions.join('\n'));
    console.log('PASS: shared cream theme and no horizontal overflow across 16 screens at 390/320px; no React key errors.');
    return;
  }
  if (process.argv.includes('--elifba-only')) {
    await go('/kutuphane'); await click('Elif Bâ · Harfleri öğren');
    await wait('[...document.querySelectorAll("[role=button]")].filter(e => e.getAttribute("aria-label")?.endsWith(" harfi")).length === 28');
    await click('Ye harfi');
    assert.equal(await evaluate('document.querySelector("[data-testid=elifba-selected-letter]").textContent'), 'ي');
    await click('Harfleri çalıştım'); await wait('JSON.parse(localStorage.getItem("@ayetiz/learning/v1"))?.completedContent.includes("elifba:harfler")');
    await cdp('Emulation.setDeviceMetricsOverride', { width: 320, height: 640, deviceScaleFactor: 1, mobile: true });
    await go('/elifba'); await wait('!!document.querySelector("[data-testid=elifba-selected-letter]")');
    assert.ok(await evaluate('document.documentElement.scrollWidth <= 320'));
    await screenshot('elifba-harfler');
    await click('Harekelere geç');
    assert.ok(await evaluate('document.body.innerText.includes("Üstün") && document.body.innerText.includes("Esre") && document.body.innerText.includes("Ötre")'));
    await screenshot('elifba-harekeler');
    await click('Harekeleri çalıştım'); await wait('JSON.parse(localStorage.getItem("@ayetiz/learning/v1"))?.completedContent.includes("elifba:harekeler")');
    await click('Alıştırmaya geç'); await click('Cevap ت');
    assert.ok(await evaluate('document.body.innerText.includes("Bir daha bakalım")'));
    assert.ok(await evaluate('[...document.querySelectorAll("[role=button]")].some(e=>e.innerText === "Sonraki soru" && e.getAttribute("aria-disabled") === "true")'));
    for (const [index, answer] of ['ب', 'ت', 'ج', 'ش', 'بَ', 'بِ', 'بُ'].entries()) {
      await click(`Cevap ${answer}`); await screenshot('elifba-alistirma');
      await click(index === 6 ? 'Alıştırmayı bitir' : 'Sonraki soru');
    }
    await click('Alıştırmayı tamamladım'); await wait('JSON.parse(localStorage.getItem("@ayetiz/learning/v1"))?.completedContent.includes("elifba:alistirma")');
    await go('/elifba'); await wait('document.body.innerText.includes("3 / 3 bölüm çalışıldı")');
    assert.equal(exceptions.length, 0, exceptions.join('\n'));
    console.log('PASS: Elif Ba entry, 28 letters, selection, vowels, wrong/correct quiz feedback, seven questions, saved progress after reload, 320px layout.');
    return;
  }
  if (process.argv.includes('--library-only')) {
    await cdp('Network.setBlockedURLs', { urls: ['*://fonts.googleapis.com/*', '*://fonts.gstatic.com/*'] });
    await go('/kutuphane');
    await wait('document.fonts.check(\'30px "ComputerQuran"\')');
    await wait('[...document.images].every(image => image.complete && image.naturalWidth > 0)');
    await wait('[...document.querySelectorAll("[data-testid^=design-icon-]")].every(e => e.textContent !== "◇" && getComputedStyle(e).fontFamily.includes("AyetizSymbols"))');
    for (const [card, icon] of [['quran','book'],['tecvid','flower'],['kissalar','garden'],['ahlak','leaf'],['siyer','moon']]) {
      assert.ok(await evaluate(`(() => {const el=document.querySelector('[data-testid="library-${card}"] [data-testid="design-icon-${icon}"]');if(!el)return false;const r=el.getBoundingClientRect();return r.width>0&&r.height>0&&el.textContent!=='◇';})()`), `${card} icon missing`);
    }
    assert.equal(await evaluate('document.querySelectorAll("[role=tab]").length'), 3);
    const columns = await evaluate('(() => {const a=document.querySelector("[data-testid=library-elifba]").getBoundingClientRect(),b=document.querySelector("[data-testid=library-tecvid]").getBoundingClientRect();return {sameRow:Math.abs(a.top-b.top)<2,twoColumns:b.left>a.right};})()');
    assert.ok(columns.sameRow && columns.twoColumns);
    await screenshot('library-reference');
    await cdp('Emulation.setDeviceMetricsOverride', { width: 320, height: 740, deviceScaleFactor: 1, mobile: true });
    await delay(300); assert.ok(await evaluate('document.documentElement.scrollWidth <= 320'));
    assert.ok(await evaluate('Math.abs(document.querySelector("[data-testid=library-elifba]").getBoundingClientRect().top-document.querySelector("[data-testid=library-tecvid]").getBoundingClientRect().top)<2'));
    await screenshot('library-reference-320');
    await click('Kütüphanede ara'); await evaluate('document.querySelector(\'input[aria-label="Kütüphanede konu ara"]\').focus()');
    await cdp('Input.insertText', { text: 'elif' });
    await wait('document.querySelectorAll("[data-testid^=library-]").length === 1');
    assert.ok(await evaluate('!!document.querySelector("[data-testid=library-elifba]")'));
    await click('Aramayı kapat');
    for (const [label, route] of [['Kur’an-ı Kerîm ve Meal','/kuran'],['Elif Bâ · Harfleri öğren','/elifba'],['Tecvid · Doğru okuma rehberi','/tecvid'],['Peygamber Kıssaları','/kissalar'],['Allah’ın 99 İsmi','/isimler'],['Ahlâk ve Yaşam','/ahlak'],['Siyer · Peygamberimizin Hayatı','/siyer'],['Kaynaklar ve kullanım bilgileri','/kaynaklar'],['Profilimi aç','/profil']]) {
      await go('/kutuphane'); await click(label); await wait(`location.pathname === '${route}'`);
    }
    assert.equal(exceptions.length, 0, exceptions.join('\n'));
    console.log('PASS: illustrated library, local images, two columns at 390/320px, search, three tabs and all nine navigation actions.');
    return;
  }
  if (process.argv.includes('--siyer-only')) {
    await go('/kutuphane'); await click('Siyer · Peygamberimizin Hayatı');
    await wait('document.body.innerText.includes("16 ayrıntılı bölüm")');
    assert.ok(await evaluate('document.body.innerText.includes("0 / 16 OKUMA TAMAMLANDI")'));
    await screenshot('siyer-bolumler');
    await click('Medine Dönemi');
    assert.ok(await evaluate('document.body.innerText.includes("Bedir: gerilimden karşılaşmaya") && !document.body.innerText.includes("Hira’da ilk vahiy")'));
    const ts = require('typescript');
    require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, filename);
    const { siyerChapters } = require('../src/constants/siyer.ts');
    await cdp('Emulation.setDeviceMetricsOverride', { width: 320, height: 640, deviceScaleFactor: 1, mobile: true });
    for (const chapter of siyerChapters) {
      await go(`/siyer?bolum=${chapter.id}`);
      await wait(`document.body.innerText.includes(${JSON.stringify(chapter.sections[0].title)})`);
      const rendered = await evaluate('document.body.innerText');
      assert.ok(rendered.includes(chapter.title), `Missing chapter: ${chapter.id}`);
      for (const section of chapter.sections) {
        assert.ok(rendered.includes(section.title) && rendered.includes(section.text.slice(0, 60)) && rendered.includes(section.text.slice(-60)), `Missing narrative: ${chapter.id}/${section.title}`);
      }
      assert.ok(!rendered.includes(chapter.question), `Reflection should start collapsed: ${chapter.id}`);
      assert.ok(await evaluate('document.documentElement.scrollWidth <= 320'), `Overflow: ${chapter.id}`);
      if (chapter.id === 'cocukluk') await screenshot('siyer-genisletilmis-cocukluk');
      if (chapter.id === 'veda') await screenshot('siyer-genisletilmis-veda');
    }
    await click('Düşünme sorusunu göster');
    assert.ok((await evaluate('document.body.innerText')).includes(siyerChapters.at(-1).question));
    await click('Düşünme sorusunu gizle');
    assert.ok(!(await evaluate('document.body.innerText')).includes(siyerChapters.at(-1).question));
    await go('/siyer?bolum=hicret'); await wait('document.body.innerText.includes("Ayrılığın hazırlanması")');
    assert.ok(await evaluate('document.body.innerText.includes("Yolculuğun ana durakları") && document.body.innerText.includes("Kubâ ve Medine")'));
    assert.ok(await evaluate('document.body.innerText.includes("CC BY-SA 4.0") && document.body.innerText.includes("Katkıda bulunanlar")'));
    await click('Kaydet'); await click('Okudum');
    await enter('Tefekkür notun', 'Expanded siyer browser review'); await click('Defterime kaydet');
    assert.ok((await saved()).savedContent.includes('siyer:hicret')); assert.ok((await saved()).completedContent.includes('siyer:hicret'));
    await click('Sonraki bölüm'); await wait('document.body.innerText.includes("Kardeşlik ve birlikte yaşama")');
    assert.equal((await saved()).lastSiyer, 'medine');
    await click('Önceki bölüm'); await wait('document.body.innerText.includes("Medine’ye yolculuk")');
    await cdp('Emulation.setDeviceMetricsOverride', { width: 320, height: 640, deviceScaleFactor: 1, mobile: true });
    await delay(300); assert.ok(await evaluate('document.documentElement.scrollWidth <= 320')); await screenshot('siyer-uzun-okuma');
    await go('/siyer'); await wait('document.body.innerText.includes("Kaldığın bölüme dön")');
    await click('Kaldığın bölüme dön'); await wait('document.body.innerText.includes("Ayrılığın hazırlanması")');
    assert.equal(exceptions.length, 0, exceptions.join('\n'));
    console.log('PASS: all 16 complete expanded narratives at 320px, optional reflections, filters, source/license notice, legacy bookmarks, notes, completion, previous/next and saved resume.');
    return;
  }
  if (!process.argv.includes('--book-only')) {
  await go('/gunum'); await wait('document.body.innerText.includes("Bugün huzurlu")');
  assert.equal(await evaluate('document.querySelectorAll("[role=tab]").length'), 3);
  await screenshot('gunum');
  console.log('Home: three tabs and screenshot passed.');
  await click('Şükür yaz'); await enter('Şükür notun', 'Browser review gratitude note'); await click('Kavanoza Bırak');
  await wait('JSON.parse(localStorage.getItem("@ayetiz/gratitude-notes/v1"))?.length === 1');
  console.log('Gratitude note persisted.');
  await go('/siyer?bolum=hicret'); await click('Kaydet'); await click('Okudum');
  await enter('Tefekkür notun', 'Browser review reflection'); await click('Defterime kaydet');
  assert.ok((await saved()).savedContent.includes('siyer:hicret')); assert.equal((await saved()).journal.length, 1);
  await go('/isimler?isim=30'); await click('Bu ismi keşfettim'); assert.ok((await saved()).completedNames.includes(30));
  await go('/kutuphane'); await screenshot('kutuphane');
  await go('/okuyucu?sure=1&ayet=3'); await wait('document.body.innerText.includes("TÜRKÇE MEAL")', 35000);
  assert.equal(await evaluate('document.querySelectorAll("[role=tab]").length'), 0);
  assert.equal((await saved()).reader.writingStyle, 'computer');
  assert.ok(await evaluate('getComputedStyle(document.querySelector("[data-testid=reader-arabic]")).fontFamily.includes("ComputerQuran")'));
  await screenshot('yazi-bilgisayar');
  await click('Ayarlar'); await chooseFont('classic'); await click('Ayarlar');
  await wait('document.fonts.check(\'36px "AmiriQuran"\')');
  assert.ok(await evaluate('getComputedStyle(document.querySelector("[data-testid=reader-arabic]")).fontFamily.includes("AmiriQuran")'));
  assert.equal(await evaluate('getComputedStyle(document.querySelector("[data-testid=reader-arabic]")).textShadow'), 'none');
  await screenshot('okuyucu'); await click('Kaydet');
  assert.ok((await saved()).savedVerses.some(v => v.surah === 1 && v.ayah === 3));
  await click('A+'); assert.equal((await saved()).reader.fontSize, 32);
  assert.ok(await evaluate('!!document.querySelector("[data-testid=reader-meal]") && document.body.innerText.includes("TÜRKÇE MEAL")'));
  await click('Ayarlar'); await click('Ayet tekrarı'); assert.equal((await saved()).reader.repeat, true);
  await click('Tekrar açık'); await click('Ayarlar');
  await click('Tilaveti oynat'); await wait('window.__reviewAudio.some(a => !a.paused && a.currentTime > 0.2)', 15000);
  const audioBeforeFontChange = await evaluate('({count:window.__reviewAudio.length,time:window.__reviewAudio.at(-1).currentTime,source:window.__reviewAudio.at(-1).src})');
  await click('Ayarlar'); await chooseFont('computer'); await chooseFont('classic'); await click('Ayarlar');
  const audioAfterFontChange = await evaluate('({count:window.__reviewAudio.length,time:window.__reviewAudio.at(-1).currentTime,source:window.__reviewAudio.at(-1).src,playing:!window.__reviewAudio.at(-1).paused})');
  assert.equal(audioAfterFontChange.count, audioBeforeFontChange.count); assert.equal(audioAfterFontChange.source, audioBeforeFontChange.source);
  assert.ok(audioAfterFontChange.playing && audioAfterFontChange.time >= audioBeforeFontChange.time, 'Font change restarted playback');
  await delay(900); await click('Tilaveti duraklat'); const resumeSeconds = (await saved()).lastRead.seconds; assert.ok(resumeSeconds > 0);
  await go('/okuyucu?sure=1&devam=1'); await wait('document.body.innerText.includes("TÜRKÇE MEAL")', 35000);
  await wait(`window.__reviewAudio.some(a => a.currentTime >= ${Math.max(0.1, resumeSeconds - 0.3)})`, 10000);
  await click('Sonraki ›'); assert.equal((await saved()).lastRead.ayah, 4);
  await go('/gunum'); await wait('document.body.innerText.includes("4. ayet")');
  await go('/okuyucu?sure=1&devam=1'); await wait('document.body.innerText.includes("TÜRKÇE MEAL")', 35000);
  assert.equal((await saved()).reader.fontSize, 32); assert.equal((await saved()).lastRead.ayah, 4);
  await cdp('Emulation.setDeviceMetricsOverride', { width: 320, height: 640, deviceScaleFactor: 1, mobile: true });
  await delay(600); assert.ok(await evaluate('document.documentElement.scrollWidth <= 320'), 'Reader overflows at 320px'); await screenshot('okuyucu-320');
  await go('/okuyucu?sure=112&ayet=1'); await wait('document.body.innerText.includes("TÜRKÇE MEAL")', 35000);
  await screenshot('ihlas');
  await click('Tilaveti oynat'); await wait('JSON.parse(localStorage.getItem("@ayetiz/learning/v1"))?.lastRead?.surah === 112 && JSON.parse(localStorage.getItem("@ayetiz/learning/v1"))?.lastRead?.ayah > 1', 25000);
  await click('Tilaveti duraklat');
  // Real Quran text with stacked marks, a long ayah, and a Quranic pause sign.
  await cdp('DOM.enable'); await cdp('CSS.enable');
  for (const [surah, ayah] of [[1, 7], [2, 255], [2, 282], [41, 44]]) {
    await go(`/okuyucu?sure=${surah}&ayet=${ayah}`);
    await wait('!!document.querySelector("[data-testid=reader-arabic]")', 35000);
    await evaluate('document.fonts.ready');
    assert.ok(await evaluate(`fetch('https://api.alquran.cloud/v1/ayah/${surah}:${ayah}/quran-uthmani').then(r => r.json()).then(r => r.data.text === document.querySelector('[data-testid=reader-arabic]').textContent)`), 'Arabic source text changed');
    const originalText = await evaluate('document.querySelector("[data-testid=reader-arabic]").textContent');
    const mealFont = await evaluate('getComputedStyle(document.querySelector("[data-testid=reader-meal]")).fontFamily');
    for (const style of ['computer', 'classic']) {
    await click('Ayarlar'); await chooseFont(style); await click('Ayarlar');
    const documentNode = await cdp('DOM.getDocument');
    const { nodeId } = await cdp('DOM.querySelector', { nodeId: documentNode.root.nodeId, selector: '[data-testid=reader-arabic]' });
    const { fonts } = await cdp('CSS.getPlatformFontsForNode', { nodeId });
    assert.ok(fonts.some(font => font.isCustomFont && font.familyName.includes(style === 'classic' ? 'Amiri Quran' : 'Noto Naskh Arabic') && font.glyphCount > 0), JSON.stringify(fonts));
    assert.ok(fonts.every(font => font.isCustomFont), `Unexpected system fallback: ${JSON.stringify(fonts)}`);
    const layout = await evaluate('(() => {const e=document.querySelector("[data-testid=reader-arabic]"),s=getComputedStyle(e); return {width:document.documentElement.scrollWidth, size:parseFloat(s.fontSize), line:parseFloat(s.lineHeight), align:s.textAlign, weight:s.fontWeight};})()');
    assert.ok(layout.width <= 320); assert.ok(layout.line >= layout.size * (style === 'classic' ? 2.774 : 2.039)); assert.equal(layout.align, 'right'); assert.equal(layout.weight, '400');
    assert.equal(await evaluate('document.querySelector("[data-testid=reader-arabic]").textContent'), originalText);
    assert.equal(await evaluate('getComputedStyle(document.querySelector("[data-testid=reader-meal]")).fontFamily'), mealFont);
    await screenshot(`yazi-${style}-${surah}-${ayah}`);
    }
  }
  console.log('Both Quran fonts: actual custom faces without system fallback, unchanged text/meal font, RTL, mark spacing and long verses at 320px verified.');
  } else {
    await go('/gunum'); await wait('document.body.innerText.includes("Bugün huzurlu")');
    await cdp('Emulation.setDeviceMetricsOverride', { width: 320, height: 640, deviceScaleFactor: 1, mobile: true });
  }
  const listeningPosition = (await saved())?.lastRead ?? null;
  await go('/kuran'); await click('Bakara');
  await wait('location.pathname === "/oku" && !!document.querySelector("[data-testid=book-page]")', 35000);
  await click('Türkçe meal');
  await wait('document.querySelectorAll("[data-testid=book-verse]").length === 5');
  assert.equal((await saved()).lastBookRead.page, 2);
  const audioPosition = value => value && { surah: value.surah, ayah: value.ayah, seconds: value.seconds, reciter: value.reciter };
  assert.deepEqual(audioPosition((await saved()).lastRead), audioPosition(listeningPosition), 'Book reading overwrote audio progress');
  await screenshot('kitap-meal');
  await click('‹ Sonraki sayfa');
  await wait('JSON.parse(localStorage.getItem("@ayetiz/learning/v1"))?.lastBookRead?.page === 3');
  assert.equal(await evaluate('document.querySelectorAll("[data-testid=book-verse]").length'), 11);
  await cdp('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 55, y: 350 }] });
  await cdp('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 230, y: 350 }] });
  await cdp('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await wait('JSON.parse(localStorage.getItem("@ayetiz/learning/v1"))?.lastBookRead?.page === 4');
  await click('Önceki sayfa ›');
  await wait('JSON.parse(localStorage.getItem("@ayetiz/learning/v1"))?.lastBookRead?.page === 3');
  await click('Önceki sayfa ›');
  await wait('JSON.parse(localStorage.getItem("@ayetiz/learning/v1"))?.lastBookRead?.page === 2');
  await click('Arapça');
  assert.ok(await evaluate('!!document.querySelector("[data-testid=book-arabic]")'));
  await screenshot('kitap-arapca');
  const bookText = await evaluate('document.querySelector("[data-testid=book-arabic]").textContent');
  await click('Ayarlar'); await chooseFont('computer');
  assert.equal((await saved()).lastBookRead.page, 2);
  assert.equal(await evaluate('document.querySelector("[data-testid=book-arabic]").textContent'), bookText);
  assert.ok(await evaluate('getComputedStyle(document.querySelector("[data-testid=book-arabic]")).fontFamily.includes("ComputerQuran")'));
  await click('A+'); await click('A−'); await click('Ayarlar'); await screenshot('yazi-kitap-computer');
  await click('Ayarlar'); await chooseFont('classic'); await click('Ayarlar');
  await go('/oku?sayfa=2'); await wait('!!document.querySelector("[data-testid=book-arabic]")', 35000);
  assert.equal((await saved()).reader.writingStyle, 'classic');
  assert.ok(await evaluate('getComputedStyle(document.querySelector("[data-testid=book-arabic]")).fontFamily.includes("AmiriQuran")'));
  await screenshot('yazi-kitap-classic');
  await evaluate('document.querySelector(\'input[aria-label="Sayfa numarası"]\').focus()');
  await cdp('Input.insertText', { text: '604' });
  await delay(250);
  assert.equal(await evaluate('document.querySelector(\'input[aria-label="Sayfa numarası"]\').value'), '604');
  await click('Sayfaya git'); await wait('!!document.querySelector("[data-testid=book-page]")', 35000);
  await wait('JSON.parse(localStorage.getItem("@ayetiz/learning/v1"))?.lastBookRead?.page === 604');
  assert.ok(await evaluate('document.body.innerText.includes("İhlâs") && document.body.innerText.includes("Felak") && document.body.innerText.includes("Nâs")'));
  assert.ok(await evaluate('[...document.querySelectorAll("[role=button]")].some(e=>e.innerText === "‹ Sonraki sayfa" && e.getAttribute("aria-disabled") === "true")'));
  assert.ok(await evaluate('document.documentElement.scrollWidth <= 320'));
  await click('Birlikte'); await screenshot('kitap-birlikte');
  await go('/kuran'); await click('Kur’an-ı Kerim · 604. sayfa'); await wait('location.pathname === "/oku" && !!document.querySelector("[data-testid=book-page]")', 35000);
  assert.equal(await evaluate('window.__reviewAudio.length'), 0, 'Silent reading initialized audio');
  await click('Arapça');
  await click('Dinle'); await wait('location.pathname === "/okuyucu" && !!document.querySelector("[data-testid=reader-arabic]")', 35000);
  assert.ok(await evaluate('!!document.querySelector("[data-testid=reader-meal]") && document.body.innerText.includes("TÜRKÇE MEAL")'), 'Arabic-only book mode hid the Turkish translation in listening');
  await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await delay(200); await screenshot('dinle-arapca-meal');
  await click('Sayfa sayfa oku'); await wait('location.pathname === "/oku" && !!document.querySelector("[data-testid=book-page]")', 35000);
  console.log('Book reading: surah entry, real pages, all three modes, page turns, last-page boundary, saved resume, separate audio progress and audio/book switching passed.');
  await cdp('Network.setBlockedURLs', { urls: ['*://api.alquran.cloud/*'] });
  await go('/okuyucu?sure=1&ayet=1'); await wait('document.body.innerText.includes("Yeniden dene")', 30000); await screenshot('okuyucu-hata');
  assert.equal(exceptions.length, 0, exceptions.join('\n'));
  console.log('PASS: three tabs, full-screen reader, gratitude, notes, siyer bookmarks/completion, name discovery, verse save, persisted font/position, actual audio playback, narrow layout and network-error state.');
  console.log(`Previews: ${previews}`);
}
main().catch(async error => { console.error(error); await captureFailure?.().catch(() => {}); process.exitCode = 1; }).finally(() => { clearTimeout(deadline); cleanup(); });
