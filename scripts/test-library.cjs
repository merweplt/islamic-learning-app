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
const { dailyContentIndex } = load('src/services/content-day.ts');
const { dailyExplore } = load('src/constants/daily-explore.ts');
const { libraryCategories, beginners } = load('src/constants/library-catalog.ts');
const { tajwidLessons, beginnerLessons } = load('src/constants/learning-lessons.ts');
const { ethicsLessons } = load('src/constants/ethics-lessons.ts');
const { learningCourseCatalog } = load('src/constants/learning-course-catalog.ts');
test('daily pool remains stable across reloads, changes at Istanbul midnight and does not repeat adjacent days', () => {
  const before = new Date('2026-10-25T20:59:59Z'), after = new Date('2026-10-25T21:00:00Z');
  assert.notEqual(dailyContentIndex(before, 7), dailyContentIndex(after, 7));
  for (let n=0;n<30;n++) {
    const date = new Date(Date.UTC(2026,9,25+n,12));
    assert.equal(dailyContentIndex(date,7),dailyContentIndex(new Date(date.toISOString()),7));
    assert.notEqual(dailyContentIndex(date,7),dailyContentIndex(new Date(+date+86400000),7));
  }
  assert.throws(()=>dailyContentIndex(before,0));
});
test('all recommendations have actual existing route files and beginner targets resolve to local lessons', () => {
  const fs = require('node:fs');
  for (const item of [...dailyExplore,...libraryCategories,...beginners]) {
    const route = typeof item.href === 'string' ? item.href : item.href.pathname;
    assert.ok(fs.existsSync(path.join(root,'src/app',route+'.tsx')) || fs.existsSync(path.join(root,'src/app',route,'index.tsx')) || route.startsWith('/dualar/'),route);
    if (route==='/ogren/[id]') assert.ok(learningCourseCatalog.some(course=>course.id===item.href.params.id));
    assert.ok(item.title && item.en);
  }
});
test('lessons have unique identifiers, bilingual explanations, valid quiz options and complete scenario outcomes', () => {
  assert.equal(tajwidLessons.length,9); assert.equal(ethicsLessons.length,12);
  for(const pool of [tajwidLessons,ethicsLessons]) assert.equal(new Set(pool.map(x=>x.id)).size,pool.length);
  for(const item of tajwidLessons) { assert.ok(item.explanation.tr && item.explanation.en && item.highlight); assert.ok(item.choices[item.correct]); }
  for(const item of ethicsLessons) { assert.equal(item.options.length,item.outcomes.length);assert.ok(item.practice.tr && item.practice.en);assert.ok(item.surah>=1 && item.surah<=114 && item.ayah>=1); }
});
