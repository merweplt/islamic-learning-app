const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
const cache = new Map();
function load(name) {
  const filename = path.resolve(root, name);
  if (cache.has(filename)) return cache.get(filename);
  const exports = {}; cache.set(filename, exports);
  const requireLocal = spec => {
    if (spec.endsWith('.json')) return require(path.resolve(path.dirname(filename), spec));
    if (spec === 'react') return { useEffect() {}, useSyncExternalStore() {} };
    if (spec === '@react-native-async-storage/async-storage') return { default: { async getItem() { return null; }, async setItem() {} } };
    if (/\.(jpg|png)$/.test(spec)) return 1;
    if (spec.startsWith('@/')) return load(`src/${spec.slice(2)}.ts`);
    if (spec.startsWith('.')) return load(path.relative(root, path.resolve(path.dirname(filename), spec.endsWith('.ts') ? spec : `${spec}.ts`)));
    return require(spec);
  };
  const code = ts.transpileModule(readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  vm.runInNewContext(code, { exports, require: requireLocal, Date, Intl, setTimeout, clearTimeout, console }, { filename });
  return exports;
}
const { createLocalStore } = load('src/services/local-store.ts');
const { nextPrayer, nextDay, istanbulDay, qiblaBearing, parsePrayerDay } = load('src/services/prayer-times.ts');
const { nameDetails, dailyNameIndex } = load('src/constants/name-details.ts');
const { isLearningData } = load('src/hooks/use-learning.ts');
const { readerSurahs } = load('src/constants/reader.ts');
test('all 114 surahs have ordered metadata, Turkish titles and 6236 ayahs', () => {
  assert.equal(readerSurahs.length, 114);
  assert.equal(readerSurahs.reduce((total, surah) => total + surah.numberOfAyahs, 0), 6236);
  readerSurahs.forEach((surah, index) => {
    assert.equal(surah.number, index + 1);
    assert.ok(surah.title && surah.name && surah.englishName);
  });
  assert.equal(readerSurahs[1].numberOfAyahs, 286);
  assert.equal(readerSurahs[113].numberOfAyahs, 6);
});
const { defaultReaderPreferences } = load('src/constants/reader.ts');

test('concurrent saves are serialized and survive a fresh store instance', async () => {
  const records = new Map([['legacy-profile', 'preserve']]);
  const storage = { async getItem(k) { return records.get(k) ?? null; }, async setItem(k, v) { await new Promise(r => setTimeout(r, 2)); records.set(k, v); } };
  const validate = v => !!v && Array.isArray(v.items);
  const store = createLocalStore(storage, 'learning', { items: [] }, validate);
  await Promise.all([store.update(d => ({ items: [...d.items, 'verse:1:1'] })), store.update(d => ({ items: [...d.items, 'siyer:hicret'] }))]);
  const fresh = createLocalStore(storage, 'learning', { items: [] }, validate); await fresh.load();
  assert.equal(fresh.getSnapshot().data.items.join(','), 'verse:1:1,siyer:hicret');
  assert.equal(records.get('legacy-profile'), 'preserve');
});
test('failed writes preserve the old snapshot and do not poison later saves', async () => {
  let fail = true;
  const storage = { async getItem() { return null; }, async setItem() { if (fail) throw Error('disk'); } };
  const store = createLocalStore(storage, 'test', { n: 0 }, v => typeof v?.n === 'number');
  await assert.rejects(store.update(() => ({ n: 1 })));
  assert.equal(store.getSnapshot().data.n, 0);
  fail = false; await store.update(d => ({ n: d.n + 2 })); assert.equal(store.getSnapshot().data.n, 2);
});
test('corrupt existing data is never overwritten and can be retried', async () => {
  let raw = '{bad'; let writes = 0;
  const store = createLocalStore({ async getItem() { return raw; }, async setItem() { writes++; } }, 'test', { n: 0 }, v => typeof v?.n === 'number');
  await store.load(); assert.ok(store.getSnapshot().error);
  await assert.rejects(store.update(() => ({ n: 5 }))); assert.equal(writes, 0);
  raw = '{"n":7}'; await store.load(); assert.equal(store.getSnapshot().data.n, 7);
});
test('99 names have Arabic, meanings, original questions and deterministic daily selection', () => {
  assert.equal(nameDetails.length, 99); assert.equal(new Set(nameDetails.map(n => n.name)).size, 99);
  assert.ok(nameDetails.every(n => /[\u0600-\u06ff]/.test(n.arabic) && n.meaning && n.question));
  assert.equal(dailyNameIndex('2026-10-21'), dailyNameIndex('2026-10-21'));
  assert.equal((dailyNameIndex('2026-10-21') + 1) % 99, dailyNameIndex('2026-10-22'));
  assert.equal(istanbulDay(new Date('2026-10-21T21:01:00Z')), '2026-10-22');
});
function prayerFixture(day) {
  return { meta: { latitude: 41, longitude: 29, timezone: 'Europe/Istanbul', method: { id: 13 } }, timings: Object.fromEntries(Object.keys({ Fajr: 1, Sunrise: 1, Dhuhr: 1, Asr: 1, Maghrib: 1, Isha: 1 }).map((key, i) => [key, `${day}T${['05:00', '07:00', '13:00', '16:00', '18:00', '20:00'][i]}:00+03:00`])) };
}
test('prayer selection excludes sunrise and rolls over to tomorrow after Isha', () => {
  const today = parsePrayerDay(prayerFixture('2026-10-21'), '2026-10-21').prayers;
  const tomorrow = parsePrayerDay(prayerFixture('2026-10-22'), '2026-10-22').prayers;
  const schedule = { today, tomorrow };
  assert.equal(nextPrayer(schedule, Date.parse('2026-10-21T06:00:00+03:00')).key, 'Dhuhr');
  assert.equal(nextPrayer(schedule, Date.parse('2026-10-21T21:00:00+03:00')).at, tomorrow[0].at);
  assert.equal(nextDay('2026-12-31'), '2027-01-01');
});
test('rejects stale, wrong-timezone and out-of-order prayer responses', () => {
  assert.throws(() => parsePrayerDay(prayerFixture('2026-10-20'), '2026-10-21'));
  const wrong = prayerFixture('2026-10-21'); wrong.meta.timezone = 'UTC'; assert.throws(() => parsePrayerDay(wrong, '2026-10-21'));
  const unordered = prayerFixture('2026-10-21'); unordered.timings.Isha = unordered.timings.Asr; assert.throws(() => parsePrayerDay(unordered, '2026-10-21'));
});
test('Istanbul qibla bearing is approximately 152 degrees from true north', () => { assert.ok(Math.abs(qiblaBearing(41.0082, 28.9784) - 151.6) < 1); });
test('persisted reader settings and positions are strictly bounded', () => {
  const valid = { version: 1, city: null, reader: { ...defaultReaderPreferences }, lastRead: { surah: 1, ayah: 3, seconds: 4, reciter: 'ar.alafasy', updatedAt: new Date().toISOString() }, savedVerses: [], savedContent: [], completedContent: [], lastSiyer: null, completedNames: [], journal: [], reminderId: null };
  assert.ok(isLearningData(valid)); assert.ok(!isLearningData({ ...valid, reader: { ...valid.reader, fontSize: 100 } })); assert.ok(!isLearningData({ ...valid, lastRead: { ...valid.lastRead, seconds: -1 } }));
  assert.ok(isLearningData({ ...valid, lastBookRead: { page: 604, surah: 112, ayah: 1 } }));
  assert.ok(!isLearningData({ ...valid, lastBookRead: { page: 605, surah: 112, ayah: 1 } }));
  assert.ok(!isLearningData({ ...valid, lastBookRead: { page: 0, surah: 1, ayah: 1 } }));
  assert.ok(!isLearningData({ ...valid, reader: { ...valid.reader, writingStyle: 'unknown' } }));
});

test('writing style accepts old records and survives reopening without changing reading progress', async () => {
  const reader = { ...defaultReaderPreferences }; delete reader.writingStyle;
  const legacy = { version: 1, city: null, reader, lastRead: { surah: 2, ayah: 255, seconds: 12, reciter: 'ar.alafasy', updatedAt: new Date().toISOString() }, lastBookRead: { page: 42, surah: 2, ayah: 253 }, savedVerses: [{ surah: 2, ayah: 255 }], savedContent: [], completedContent: [], lastSiyer: null, completedNames: [], journal: [], reminderId: null };
  let raw = JSON.stringify(legacy);
  const storage = { async getItem() { return raw; }, async setItem(key, value) { raw = value; } };
  const store = createLocalStore(storage, 'test-style', legacy, isLearningData);
  await store.load(); assert.equal(store.getSnapshot().error, '');
  assert.equal(store.getSnapshot().data.reader.writingStyle ?? 'computer', 'computer');
  await store.update(d => ({ ...d, reader: { ...d.reader, writingStyle: 'classic' } }));
  const reopened = createLocalStore(storage, 'test-style', legacy, isLearningData);
  await reopened.load(); assert.equal(reopened.getSnapshot().data.reader.writingStyle, 'classic');
  const restored = JSON.parse(JSON.stringify(reopened.getSnapshot().data));
  assert.deepEqual(restored.lastRead, legacy.lastRead);
  assert.deepEqual(restored.lastBookRead, legacy.lastBookRead);
  assert.deepEqual(restored.savedVerses, legacy.savedVerses);
});
