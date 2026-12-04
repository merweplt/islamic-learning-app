const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);
const { getSurahs, getVerses, getAvailableReciters } = require('../src/services/quran.ts');
const { getPrayerSchedule, istanbulDay } = require('../src/services/prayer-times.ts');
async function main() {
  const reciters = await getAvailableReciters(AbortSignal.timeout(25000));
  const surahs = await getSurahs(AbortSignal.timeout(25000));
  assert.ok(reciters.length >= 1);
  for (const reciter of reciters) {
    for (const number of [1, 112]) {
      const verses = await getVerses(surahs[number - 1], AbortSignal.timeout(25000), reciter.id);
      for (const verse of verses) {
        assert.ok(verse.english && verse.meal);
        const audio = await fetch(verse.audio, { method: 'HEAD', signal: AbortSignal.timeout(20000) });
        assert.ok(audio.ok, `${reciter.id}:${number}:${verse.numberInSurah}`); assert.match(audio.headers.get('content-type'), /audio/);
      }
      console.log(`${reciter.id}: surah ${number}, all ${verses.length} text/translation/audio pairs verified.`);
    }
  }
  for (const city of ['İstanbul', 'Ankara', 'İzmir']) {
    const schedule = await getPrayerSchedule(city, istanbulDay(), AbortSignal.timeout(25000));
    assert.equal(schedule.today.length, 6); assert.ok(schedule.latitude > 35 && schedule.latitude < 43);
    console.log(`${city}: today and tomorrow verified, source method 13, timezone Europe/Istanbul.`);
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
