// Reviews a completed dist-welcome export using installed Edge and CDP. No test dependency is installed.
// Run sequentially with the other browser reviews: this harness owns ports 4181 and 9239.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const { createLoader, courses } = require('./learning-content-tools.cjs');
const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist-welcome');
const previews = path.join(root, 'docs', 'previews');
const load = createLoader();
const allCourses = courses(load);
const { publishedDevotions } = load('src/services/devotions.ts');
const { devotionReadingNotes } = load('src/constants/devotion-curriculum.ts');
const defaultLearning = load('src/hooks/use-learning.ts').learningStore.getSnapshot().data;
const storageKey = '@ayetiz/learning/v1';
assert.equal(allCourses.length, 14, 'All fourteen catalogue courses must be available before exporting/reviewing');
assert.ok(fs.existsSync(path.join(dist, 'ogren', allCourses[0].id + '.html')) || fs.existsSync(path.join(dist, 'ogren', allCourses[0].id, 'index.html')), 'Export the expanded course routes before running this review');
fs.mkdirSync(previews, { recursive: true });
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'ayetiz-expanded-learning-'));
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
const deadline = setTimeout(() => { console.error('Expanded learning browser review exceeded its ten-minute time limit.'); cleanup(); process.exit(1); }, 600000);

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
  captureFailure = () => screenshot('expanded-learning-failure');
  const stored = () => evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(storageKey)}) || 'null')`);
  const headingReady = async title => wait(`document.body.innerText.includes(${JSON.stringify(title)})`);
  const unitReady = async unit => {
    await wait(`document.querySelector('[data-testid="learning-paragraph-0-0"]')?.textContent===${JSON.stringify(unit.sections[0].paragraphs[0].tr)}`);
    await headingReady(unit.title.tr);
    await evaluate('document.fonts.ready.then(()=>true)');
  };
  const assertLayout = async label => {
    const measurements = await evaluate(`(() => {
      const selectors='[data-testid^="learning-paragraph-"],[role="heading"],[role="radio"]';
      const clipped=[];
      for(const el of document.querySelectorAll(selectors)){
        const outer=el.getBoundingClientRect();if(outer.width<=0||outer.height<=0)continue;
        const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let node;
        while((node=walker.nextNode())){
          if(!node.textContent.trim())continue;
          const range=document.createRange();range.selectNodeContents(node);
          for(const rect of range.getClientRects())if(rect.width>0&&(rect.left<outer.left-2||rect.right>outer.right+2||rect.top<outer.top-2||rect.bottom>outer.bottom+2))clipped.push({text:node.textContent.slice(0,90),type:el.getAttribute('data-testid')||el.getAttribute('role')});
        }
      }
      const paragraph=document.querySelector('[data-testid^="learning-paragraph-"]');
      const box=paragraph?.getBoundingClientRect();
      return {width:innerWidth,overflow:document.documentElement.scrollWidth>innerWidth+1,clipped,paragraphLeft:box?.left,paragraphRight:box?.right,paragraphWidth:box?.width,paragraphs:document.querySelectorAll('[data-testid^="learning-paragraph-"]').length};
    })()`);
    assert.equal(measurements.overflow, false, label + ' horizontal document overflow');
    assert.deepEqual(measurements.clipped, [], label + ' clipped text: ' + JSON.stringify(measurements.clipped));
    if (measurements.paragraphs) {
      assert.ok(measurements.paragraphLeft >= 16, label + ' left margin');
      assert.ok(measurements.paragraphRight <= measurements.width - 16, label + ' right margin');
      if (measurements.width < 768) assert.ok(measurements.paragraphWidth >= measurements.width - 44, label + ' unnecessary narrow paragraph');
      else assert.ok(measurements.paragraphWidth <= 684, label + ' desktop reading width');
    }
    return measurements;
  };
  const checkSources = async unit => {
    const actual = await evaluate(`(() => {const labels=[...document.querySelectorAll('[role="button"]')].map(el=>el.textContent);return ${JSON.stringify(unit.sources.map(source => source.title))}.filter(title=>!labels.some(label=>label.includes(title)));})()`);
    assert.deepEqual(actual, [], 'Missing source buttons: ' + unit.id);
    // Verify the handler without opening an external site or creating a new browser window.
    await evaluate('window.__learningOriginalOpen=window.open;window.__learningSourceOpened=null;window.open=(url)=>{window.__learningSourceOpened=String(url);return null;};');
    try { await click(unit.sources[0].title); await wait(`window.__learningSourceOpened===${JSON.stringify(unit.sources[0].url)}`); }
    finally { await evaluate('window.open=window.__learningOriginalOpen;'); }
  };
  await cdp('Runtime.enable'); await cdp('Page.enable'); await cdp('Network.enable');
  await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  await viewport(390);
  const firstCourse = allCourses[0]; const firstUnit = firstCourse.units[0];
  const firstKey = `course:${firstCourse.id}:${firstUnit.id}`;
  await go('/ogren/' + firstCourse.id);
  await headingReady(firstCourse.title.tr);
  // Only this disposable browser profile is seeded; real user/browser storage is untouched.
  const seed = JSON.parse(JSON.stringify(defaultLearning));
  seed.savedVerses = [{ surah: 112, ayah: 1 }];
  seed.savedContent = ['devotion:uyku-oncesi'];
  seed.completedContent = ['beginner:giris'];
  seed.journal = [{ id: 'preserved-note', text: 'Önceki kişisel not korunur.', context: 'gunluk', createdAt: new Date().toISOString() }];
  await evaluate(`localStorage.setItem(${JSON.stringify(storageKey)},${JSON.stringify(JSON.stringify(seed))})`);
  await go('/ogren/' + firstCourse.id);
  await wait(`document.querySelector(${JSON.stringify('[data-testid="learning-unit-' + firstUnit.id + '"]')})`);

  const measurements = [];
  const sourceChecks = [];
  for (const course of allCourses) {
    await viewport(390); await go('/ogren/' + course.id); await headingReady(course.title.tr);
    await wait(`document.querySelectorAll('[data-testid^="learning-unit-"]').length===${course.units.length}`);
    assert.ok(await evaluate(`document.body.innerText.includes(${JSON.stringify(course.intro.tr)})`), course.id + ' introduction');
    for (const width of [320, 390, 430, 1280]) {
      await viewport(width);
      const boxes = await evaluate(`(() => [...document.querySelectorAll('[data-testid^="learning-unit-"]')].map(el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,height:r.height,width:r.width};}))()`);
      assert.equal(boxes.length, course.units.length);
      for (const box of boxes) { assert.ok(box.height >= 44, course.id + ' touch target'); assert.ok(box.left >= 16 && box.right <= width - 16, course.id + ' consistent card margins'); if (width < 768) assert.ok(box.width >= width - 44, course.id + ' full mobile card width'); }
      measurements.push({ kind: 'overview', course: course.id, ...(await assertLayout(course.id + ' overview ' + width)) });
      if (width === 390 && ['giris', 'abdest', 'aile', 'dua-zikir'].includes(course.id)) await screenshot('expanded-' + course.id + '-overview-390');
    }
    await viewport(390);
    const unit = course.units[0];
    await evaluate(`document.querySelector(${JSON.stringify('[data-testid="learning-unit-' + unit.id + '"]')}).click()`);
    await unitReady(unit);
    assert.ok(await evaluate(`new URL(location.href).searchParams.get('unite')===${JSON.stringify(unit.id)}`), course.id + ' actual unit navigation');
    const bodyWords = unit.sections.flatMap(section => section.paragraphs.map(p => p.tr)).join(' ').split(/\s+/).length;
    assert.ok(bodyWords >= 250, course.id + ' long unit body');
    const renderedWords = await evaluate(`[...document.querySelectorAll('[data-testid^="learning-paragraph-"]')].map(el=>el.textContent).join(' ').trim().split(/\\s+/).length`);
    assert.equal(renderedWords, bodyWords, course.id + ' all long paragraphs rendered');
    const radios = await evaluate(`[...document.querySelectorAll('[role="radio"]')].map(el=>({text:el.textContent,checked:el.getAttribute('aria-checked'),height:el.getBoundingClientRect().height}))`);
    assert.equal(radios.length, unit.check.options.length, course.id + ' question options');
    assert.ok(radios.every(radio => radio.height >= 44), course.id + ' option target size');
    assert.ok(radios.every(radio => radio.checked === 'false'), course.id + ' no answer preselected');
    await evaluate(`document.querySelectorAll('[role="radio"]')[${unit.check.correct}].click()`);
    await wait(`document.querySelectorAll('[role="radio"]')[${unit.check.correct}].getAttribute('aria-checked')==='true' && document.body.innerText.includes(${JSON.stringify(unit.check.explanation.tr)})`);
    await checkSources(unit); sourceChecks.push({ course: course.id, unit: unit.id, source: unit.sources[0].url });
    for (const width of [320, 390, 430, 1280]) {
      await viewport(width); measurements.push({ kind: 'unit', course: course.id, unit: unit.id, ...(await assertLayout(course.id + ' unit ' + width)) });
      if (width === 390 && ['namaz', 'kissalar', 'dua-zikir'].includes(course.id)) await screenshot('expanded-' + course.id + '-unit-390');
    }
    console.log('Checked course:', course.id, course.units.length, 'sections; first unit', bodyWords, 'words');
  }

  // Bookmark, note, completion, route-change remount, refresh and archive round trip.
  await viewport(390); await go('/ogren/' + firstCourse.id + '?unite=' + encodeURIComponent(firstUnit.id)); await unitReady(firstUnit);
  await wait(`document.querySelector('[aria-label="Bölümü kaydet"]')?.getAttribute('aria-disabled')!=='true'`);
  await click('Bölümü kaydet');
  await wait(`JSON.parse(localStorage.getItem(${JSON.stringify(storageKey)})||'{}').savedContent?.includes(${JSON.stringify(firstKey)})`);
  const noteText = 'Bu bölümden öğrendiğim: küçük ve uygulanabilir bir adım seçeceğim.';
  await evaluate(`(() => {const el=document.querySelector('textarea[aria-label="Tefekkür notun"]');if(!el)throw Error('Journal textarea missing');const setter=Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set;setter.call(el,${JSON.stringify(noteText)});el.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  await wait(`[...document.querySelectorAll('[role="button"]')].some(el=>el.textContent.includes('Defterime kaydet')&&el.getAttribute('aria-disabled')!=='true')`);
  await click('Defterime kaydet');
  await wait(`JSON.parse(localStorage.getItem(${JSON.stringify(storageKey)})||'{}').journal?.some(note=>note.text===${JSON.stringify(noteText)}&&note.context===${JSON.stringify(firstKey)})`);
  await click('Okudum · Devam et');
  const secondUnit = firstCourse.units[1]; assert.ok(secondUnit, 'First course needs a second unit for continuation testing');
  await unitReady(secondUnit);
  await wait(`new URL(location.href).searchParams.get('unite')===${JSON.stringify(secondUnit.id)}`);
  const resetState = await evaluate(`({answer:[...document.querySelectorAll('[role="radio"]')].every(el=>el.getAttribute('aria-checked')==='false'),draft:document.querySelector('textarea[aria-label="Tefekkür notun"]')?.value})`);
  assert.equal(resetState.answer, true, 'Next unit must not inherit the previous answer');
  assert.equal(resetState.draft, '', 'Next unit must not inherit a journal draft');
  let persisted = await stored(); assert.ok(persisted.completedContent.includes(firstKey), 'Completion persisted');
  assert.ok(persisted.savedContent.includes('devotion:uyku-oncesi'), 'Existing devotional bookmark preserved');
  assert.ok(persisted.completedContent.includes('beginner:giris'), 'Legacy completion preserved');
  assert.deepEqual(persisted.savedVerses, seed.savedVerses, 'Existing Quran bookmark preserved');
  assert.ok(persisted.journal.some(note => note.id === 'preserved-note'), 'Existing journal entry preserved');
  await cdp('Page.reload'); await unitReady(secondUnit);
  persisted = await stored(); assert.ok(persisted.completedContent.includes(firstKey) && persisted.savedContent.includes(firstKey), 'Bookmark/completion survive refresh');
  await go('/arsiv'); await headingReady('Kaydettiklerim'); await headingReady(firstUnit.title.tr);
  await click(firstUnit.title.tr); await unitReady(firstUnit);
  assert.equal(await evaluate('location.pathname'), '/ogren/' + firstCourse.id, 'Archive opens the real course route');
  assert.equal(await evaluate('new URL(location.href).searchParams.get("unite")'), firstUnit.id, 'Archive opens the actual saved unit');
  await go('/defter'); await headingReady(noteText); await headingReady('Önceki kişisel not korunur.');
  await screenshot('expanded-learning-journal-390');

  // Existing public links must resolve to the expanded reader without inventing a route.
  const legacy = [
    { path: '/kissalar?bolum=yusuf', course: 'kissalar', unit: 'yusuf' },
    { path: '/ahlak?bolum=sabir', course: 'ahlak', unit: 'sabir' },
  ];
  for (const item of legacy) {
    const course = allCourses.find(course => course.id === item.course);
    const unit = course.units.find(unit => unit.id === item.unit); assert.ok(unit, 'Legacy unit ID must exist: ' + item.path);
    await go(item.path); await unitReady(unit); await assertLayout(item.path);
  }

  const devotionChecks = [];
  for (const item of publishedDevotions) {
    const notes = devotionReadingNotes[item.id]; assert.ok(notes, 'Approved devotion needs a contextual reading: ' + item.id);
    await viewport(390); await go('/dualar/' + item.id); await headingReady(item.title);
    await headingReady(notes.sections[0].paragraphs[0].tr);
    await headingReady(notes.sections[1].paragraphs[0].tr);
    await headingReady(notes.practice.tr);
    assert.equal(await evaluate('document.documentElement.scrollWidth>innerWidth+1'), false, item.id + ' detail overflow');
    assert.ok(await evaluate(`document.body.innerText.includes(${JSON.stringify(item.description)})`), item.id + ' existing description preserved');
    if (item.recommendedRepetitions) assert.ok(await evaluate(`document.body.innerText.includes(${JSON.stringify('Kaynakta belirtilen tekrar: ' + item.recommendedRepetitions.count + '.')})`), item.id + ' original repetition context remains');
    const representative = ['namaz-sonrasi-selam', 'endise-ve-keder', 'salavat-ibrahimiyye'].includes(item.id);
    if (representative) {
      await wait(`document.querySelector('[data-testid="devotion-arabic"]')?.textContent===${JSON.stringify(item.arabicText)}`);
      const arabic = await evaluate(`(() => {const el=document.querySelector('[data-testid="devotion-arabic"]');return {text:el.textContent,direction:getComputedStyle(el).direction,font:getComputedStyle(el).fontFamily};})()`);
      assert.equal(arabic.text, item.arabicText, 'Unchanged verified Arabic: ' + item.id);
      assert.equal(arabic.direction, 'rtl', 'Arabic reading direction: ' + item.id);
      assert.ok(/ComputerQuran|AmiriQuran/.test(arabic.font), 'Arabic font: ' + item.id);
      await evaluate(`(() => {const nodes=[...document.querySelectorAll('div,span,p')];const text=${JSON.stringify(notes.sections[0].title.tr)};const el=nodes.find(el=>el.children.length===0&&el.textContent===text);el?.scrollIntoView({block:'start',behavior:'instant'});})()`);
      await screenshot('expanded-devotion-' + item.id + '-390');
    }
    devotionChecks.push({ id: item.id, contextualSections: notes.sections.length, unchangedArabicChecked: representative });
  }
  assert.equal(devotionChecks.length, 15, 'All fifteen approved catalogue entries reviewed');

  // The language preference must select the complete English course body too.
  const englishCourse = allCourses.find(course => course.id === 'dua-zikir'); const englishUnit = englishCourse.units[0];
  const englishData = await stored(); englishData.reader.language = 'en';
  await evaluate(`localStorage.setItem(${JSON.stringify(storageKey)},${JSON.stringify(JSON.stringify(englishData))})`);
  await go('/ogren/' + englishCourse.id + '?unite=' + encodeURIComponent(englishUnit.id));
  await wait(`document.querySelector('[data-testid="learning-paragraph-0-0"]')?.textContent===${JSON.stringify(englishUnit.sections[0].paragraphs[0].en)}`);
  assert.ok(await evaluate(`document.body.innerText.includes(${JSON.stringify(englishUnit.check.question.en)})`), 'English knowledge question');
  await assertLayout('English course reader');

  assert.equal(exceptions.length, 0, exceptions.join('\n'));
  const seriousConsoleErrors = consoleErrors.filter(message => !/favicon\.ico/.test(message));
  assert.deepEqual(seriousConsoleErrors, [], 'Browser console errors');
  const missingContent = failedRequests.filter(request => request.url.startsWith('http://127.0.0.1:4181/') && !request.url.endsWith('/favicon.ico'));
  assert.deepEqual(missingContent, [], 'Missing exported pages/assets');
  fs.writeFileSync(path.join(previews, 'expanded-learning-review.json'), JSON.stringify({ widths: [320, 390, 430, 1280], courses: allCourses.map(course => ({ id: course.id, units: course.units.length })), measurements, sourceChecks, devotionChecks, legacy, persistence: { bookmark: firstKey, journal: true, completion: true, refresh: true, nextUnitReset: true, archive: true, existingData: true }, english: true, exceptions, consoleErrors, failedRequests }, null, 2));
  console.log('PASS: fourteen course overviews and first units at 320/390/430/1280; long text, quizzes, source handlers, bookmarks, journal, completion, refresh, archive, preserved existing data, two legacy links, fifteen contextual devotion readings, representative unchanged Arabic and English body.');
}
main().catch(async error => { console.error(error); await captureFailure?.().catch(() => {}); process.exitCode = 1; }).finally(() => { clearTimeout(deadline); cleanup(); });
