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
    if (spec === '@react-native-async-storage/async-storage') return { __esModule: true, default: { async getItem() { return null; }, async setItem() {} } };
    if (/\.(jpg|png)$/.test(spec)) return 1;
    if (spec.startsWith('@/')) return load(`src/${spec.slice(2)}.ts`);
    if (spec.startsWith('.')) return load(path.relative(root, path.resolve(path.dirname(filename), spec.endsWith('.ts') ? spec : `${spec}.ts`)));
    return require(spec);
  };
  const code = ts.transpileModule(readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  vm.runInNewContext(code, { exports, require: requireLocal, Date, Intl, setTimeout, clearTimeout, console, fetch, AbortSignal }, { filename });
  return exports;
}
const daily = load('src/services/daily-discovery.ts');
const prayer = load('src/services/prayer-times.ts');
if (process.argv.includes('--live')) {
  (async () => {
    for (const city of ['İstanbul', 'Ankara', 'İzmir']) {
      const schedule = await prayer.getPrayerSchedule(city, '2026-10-24', AbortSignal.timeout(25000));
      assert.equal(schedule.today.length, 6); assert.equal(schedule.tomorrow.length, 6);
      console.log(`${city}: six real times for 2026-10-24 and tomorrow; method/date/timezone/coordinates validated.`);
    }
    for (let i = 0; i < 12; i += 3) {
      const date = new Date(Date.UTC(2026, 9, 24 + i, 12));
      const verse = await daily.loadDailyVerse(date, AbortSignal.timeout(25000));
      const ref = daily.dailyVerseReference(date);
      assert.equal(verse.surah, ref.surah); assert.equal(verse.numberInSurah, ref.ayah);
      assert.ok(verse.arabic && verse.meal);
      console.log(`Live archive match: ${verse.surah}:${verse.numberInSurah}, page ${verse.page}.`);
    }
  })().catch(error => { console.error(error); process.exitCode = 1; });
} else {
  test('daily discovery rotates verse/dua/name, remains stable all day and after reload', () => {
    const kinds = [];
    for (let i = 0; i < 6; i++) {
      const date = new Date(Date.UTC(2026, 9, 24 + i, 12));
      kinds.push(daily.discoveryForDay(date).kind);
      const day = daily.discoveryForDay(date).day;
      assert.equal(daily.discoveryForDay(new Date(day + 'T00:00:00+03:00')).kind, daily.discoveryForDay(new Date(day + 'T23:59:59+03:00')).kind);
      assert.deepEqual(JSON.parse(JSON.stringify(daily.dailyVerseReference(date))), JSON.parse(JSON.stringify(daily.dailyVerseReference(new Date(day + 'T23:59:59+03:00')))));
      assert.equal(daily.discoveryDua(date).verificationStatus, 'verified');
      assert.equal(daily.discoveryDua(date).publicationStatus, 'publishable');
      assert.ok(daily.discoveryName(date).arabic);
    }
    const expectedNext = { verse: 'dua', dua: 'name', name: 'verse' };
    kinds.slice(1).forEach((kind, i) => assert.equal(kind, expectedNext[kinds[i]]));
    assert.notEqual(daily.discoveryForDay(new Date('2026-10-24T20:59:59Z')).kind, daily.discoveryForDay(new Date('2026-10-24T21:00:00Z')).kind);
  });
  test('six prayer labels include sunrise but sunrise is never the next prayer', () => {
    assert.equal(Object.keys(prayer.prayerLabels).length, 6);
    const now = Date.parse('2026-10-24T04:00:00Z');
    const item = (key, offset) => ({ key, at: now + offset, time: 'test', label: key });
    const next = prayer.nextPrayer({ today: [item('Fajr', -1), item('Sunrise', 1), item('Dhuhr', 2)], tomorrow: [] }, now);
    assert.equal(next.key, 'Dhuhr');
  });
  test('resume remembers which reader was used last and keeps both positions', async () => {
    const learning = load('src/hooks/use-learning.ts');
    await learning.saveBookPosition({ page: 10, surah: 2, ayah: 62 });
    assert.equal(learning.learningStore.getSnapshot().data.lastReadingMode, 'book');
    await learning.saveReadingPosition({ surah: 1, ayah: 3, seconds: 0, reciter: 'ar.alafasy', updatedAt: '2026-10-24T12:00:00Z' });
    const data = learning.learningStore.getSnapshot().data;
    assert.equal(data.lastReadingMode, 'verse'); assert.equal(data.lastBookRead.page, 10); assert.equal(data.lastRead.ayah, 3);
    const legacy = { ...data }; delete legacy.lastReadingMode;
    assert.equal(learning.isLearningData(legacy), true);
    assert.equal(learning.isLearningData({ ...data, lastReadingMode: 'unknown' }), false);
  });
}
