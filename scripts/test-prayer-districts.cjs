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
  vm.runInNewContext(code, { exports, require: requireLocal, Date, Intl, setTimeout, clearTimeout, console, fetch: (...args) => fakeFetch(...args) }, { filename });
  return exports;
}

const { cities, districtsFor, prayerCoordinates, getPrayerSchedule } = load('src/services/prayer-times.ts');
const { isLearningData } = load('src/hooks/use-learning.ts');
const requests=[];
let wrong=false;
async function fakeFetch(address) {
 const url=new URL(address);requests.push(url);const [d,m,y]=url.pathname.split('/').at(-1).split('-');const day=`${y}-${m}-${d}`;
 return {ok:true,json:async()=>({code:200,data:{meta:{latitude:wrong?39:Number(url.searchParams.get('latitude')),longitude:Number(url.searchParams.get('longitude')),timezone:'Europe/Istanbul',method:{id:13}},timings:Object.fromEntries(['Fajr','Sunrise','Dhuhr','Asr','Maghrib','Isha'].map((k,i)=>[k,`${day}T${['05:00','06:30','12:00','15:00','18:00','19:30'][i]}:00+03:00`]))}})};
}
test('81 provinces, 973 unique district coordinates; foreign district rejected',()=>{
 assert.equal(cities.length,81);assert.equal(cities.reduce((n,c)=>n+districtsFor(c).length,0),973);
 for(const city of cities){const ds=districtsFor(city);assert.equal(new Set(ds.map(d=>d.name)).size,ds.length);for(const d of ds){assert.ok(d.latitude>=35.5&&d.latitude<=42.5&&d.longitude>=25.5&&d.longitude<=45);}}
 assert.throws(()=>prayerCoordinates('Ankara','Kadıköy'));assert.notEqual(prayerCoordinates('İstanbul','Şile').longitude,prayerCoordinates('İstanbul','Kadıköy').longitude);
});
test('district requests and caches remain separate; coordinate mismatch is rejected',async()=>{
 const signal=new AbortController().signal;
 const a=await getPrayerSchedule('İstanbul','2026-10-25',signal,'Kadıköy');
 const b=await getPrayerSchedule('İstanbul','2026-10-25',signal,'Şile');assert.notEqual(a.longitude,b.longitude);assert.equal(requests.length,4);
 await getPrayerSchedule('İstanbul','2026-10-25',signal,'Kadıköy');assert.equal(requests.length,4);
 wrong=true;await assert.rejects(getPrayerSchedule('İstanbul','2026-10-26',signal,'Kadıköy'));wrong=false;
});
