const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
const cache = new Map();
const storage = new Map();
function load(name) {
  const filename = path.resolve(root, name);
  if (cache.has(filename)) return cache.get(filename);
  const exports = {}; cache.set(filename, exports);
  const requireLocal = spec => {
    if (spec === 'react') return { useEffect() {}, useSyncExternalStore() {} };
    if (spec === '@react-native-async-storage/async-storage') return { __esModule: true, default: { async getItem(key) { return storage.get(key) ?? null; }, async setItem(key, value) { storage.set(key, value); } } };
    if (/\.(jpg|png)$/.test(spec)) return 1;
    if (spec.endsWith('.json')) return require(path.resolve(path.dirname(filename), spec));
    const next = spec.startsWith('@/') ? path.join(root, 'src', spec.slice(2)) : path.resolve(path.dirname(filename), spec);
    return load(next.endsWith('.ts') ? next : next + '.ts');
  };
  const code = ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  vm.runInNewContext(code, { exports, require: requireLocal, Date, Intl, setTimeout, clearTimeout, console }, { filename });
  return exports;
}
const plain = value => JSON.parse(JSON.stringify(value));
const catalog = load('src/constants/devotions.ts').devotions;
const categories = load('src/constants/devotion-categories.ts').devotionCategories;
const service = load('src/services/devotions.ts');
const learning = load('src/hooks/use-learning.ts');
const practice = load('src/hooks/use-devotion-practice.ts');

test('catalog has unique real records and consistent many-to-many categories', () => {
  assert.equal(catalog.filter(item => item.type === 'dua').length, 8);
  assert.equal(catalog.filter(item => item.type === 'zikir').length, 7);
  assert.equal(categories.filter(c => c.type === 'dua').length, 16);
  assert.equal(categories.filter(c => c.type === 'zikir').length, 10);
  assert.equal(new Set(catalog.map(item => item.id)).size, catalog.length);
  for (const item of catalog) {
    assert.ok(service.canPublish(item));
    for (const id of item.categories) assert.ok(categories.some(c => c.id === id && c.type === item.type));
    assert.ok(item.originalTextSourceUrl.startsWith('https://sunnah.com/'));
    assert.match(item.arabicText, /[\u0600-\u06ff]/);
    assert.equal(item.audioUrl, null);
    if (item.recommendedRepetitions) assert.ok(item.recommendedRepetitions.sourceReference.includes('https://sunnah.com/'));
  }
});
test('draft, blocked and permission-pending records never leak into any recommendation', () => {
  const good = catalog[0];
  const variants = [
    { ...good, verificationStatus: 'draft' }, { ...good, verificationStatus: 'needs_review' },
    { ...good, publicationStatus: 'blocked' }, { ...good, publicationStatus: 'license_pending' },
    { ...good, license: { ...good.license, text: 'pending' } },
    { ...good, license: { ...good.license, translation: 'pending' } },
    { ...good, verifiedAt: null }, { ...good, arabicText: '' },
    { ...good, verifiedAt: 'invalid-date' },
    { ...good, translationSource: '' }, { ...good, transliterationSource: '' },
    { ...good, authenticitySource: '' }, { ...good, attribution: '' },
    { ...good, license: { ...good.license, termsUrl: '' } },
    { ...good, recommendedRepetitions: { count: 33, context: 'Namaz sonrası', sourceReference: '' } },
    { ...good, recommendedRepetitions: { count: -1, context: 'Namaz sonrası', sourceReference: 'Müslim 597a' } },
  ];
  for (const candidate of variants) {
    assert.equal(service.canPublish(candidate), false);
    assert.equal(service.searchDevotions({}, [candidate]).length, 0);
    assert.equal(service.dailyDevotion('dua', new Date(), [candidate]), null);
    assert.equal(service.matchDevotions('huzur', [], [candidate]).items.length, 0);
  }
  assert.equal(service.dailyDevotion('dua', new Date(), []), null);
});
test('Turkish spelling, categories and favorite filters select the original record', () => {
  assert.ok(service.searchDevotions({ query: 'İSTİĞFAR' }).some(item => item.id === 'namaz-sonrasi-istigfar'));
  assert.ok(service.searchDevotions({ query: 'istigfar' }).some(item => item.id === 'namaz-sonrasi-istigfar'));
  assert.equal(service.searchDevotions({ category: 'quran-dua' }).length, 0);
  assert.equal(service.searchDevotions({ favorites: ['devotion:uyku-oncesi'] })[0].id, 'uyku-oncesi');
  assert.equal(service.searchDevotions({ type: 'zikir', category: 'morning-zikir' })[0].id, 'sabah-aksam-tesbih');
});
test('daily selection is stable for an Istanbul day and advances at local midnight', () => {
  for (const type of ['dua', 'zikir']) {
    const first = service.dailyDevotion(type, new Date('2026-10-22T00:00:00Z'));
    const evening = service.dailyDevotion(type, new Date('2026-10-22T20:59:59Z'));
    const next = service.dailyDevotion(type, new Date('2026-10-22T21:00:00Z'));
    assert.equal(first.id, evening.id);
    assert.notEqual(first.id, next.id);
    assert.equal(service.dailyDevotion(type, new Date('2026-10-22T00:00:00Z'), catalog.slice().reverse()).id, first.id);
  }
});
test('guide returns archive IDs only, handles unknown input and has no invented answer', async () => {
  const result = await service.localDevotionGuide.recommend('Çok endişeliyim, içim sıkılıyor.');
  assert.ok(result.items.some(item => item.id === 'endise-ve-keder'));
  assert.ok(result.items.every(item => catalog.some(original => original.id === item.id)));
  assert.equal((await service.localDevotionGuide.recommend('çörek hamuru')).items.length, 0);
  assert.equal((await service.localDevotionGuide.recommend('')).items.length, 0);
  assert.ok(service.matchDevotions('', ['af']).items.some(item => item.id === 'af-rahmet-rizik'));
});
test('old learning records stay valid and malformed new counters are rejected', () => {
  const old = plain(learning.learningStore.getServerSnapshot().data);
  assert.equal(learning.isLearningData(old), true);
  const valid = { lastContentId: null, haptics: false, counters: { personal: { count: 5, personalTarget: 33 } } };
  assert.equal(learning.isLearningData({ ...old, devotions: valid }), true);
  for (const count of [-1, 0.5, 1000000, null]) {
    assert.equal(learning.isLearningData({ ...old, devotions: { ...valid, counters: { personal: { count, personalTarget: null } } } }), false);
  }
  assert.equal(learning.isLearningData({ ...old, devotions: { ...valid, counters: { personal: { count: 0, personalTarget: 0 } } } }), false);
});
test('counter writes serialize, target stays personal, and existing learning data survives', async () => {
  await learning.completeContent('siyer:hicret');
  await practice.updateDevotionCounter('subhanallah', 'target', 10);
  await Promise.all(Array.from({ length: 40 }, () => practice.updateDevotionCounter('subhanallah', 'increment')));
  await practice.rememberDevotion('uyku-oncesi');
  await learning.toggleContent('devotion:uyku-oncesi');
  await learning.toggleContent('devotion:uyku-oncesi');
  await learning.toggleContent('devotion:uyku-oncesi');
  const data = JSON.parse(storage.get('@ayetiz/learning/v1'));
  assert.equal(data.devotions.counters.subhanallah.count, 40);
  assert.equal(data.devotions.counters.subhanallah.personalTarget, 10);
  assert.equal(data.devotions.lastContentId, 'uyku-oncesi');
  assert.ok(data.completedContent.includes('siyer:hicret'));
  assert.equal(data.savedContent.filter(id => id === 'devotion:uyku-oncesi').length, 1);
  assert.equal(catalog.find(item => item.id === 'subhanallah').recommendedRepetitions.count, 33);
  await practice.updateDevotionCounter('subhanallah', 'reset');
  assert.deepEqual(plain(learning.learningStore.getSnapshot().data.devotions.counters.subhanallah), { count: 0, personalTarget: 10 });
});
test('every shipped record is accounted for in the developer-only report', () => {
  const report = fs.readFileSync(path.join(root, 'DUA_ZIKIR_KAYNAK_RAPORU.md'), 'utf8');
  for (const item of catalog) {
    assert.ok(report.includes('### ' + item.id + ' '));
    assert.ok(report.includes(item.originalTextSourceUrl));
  }
});
