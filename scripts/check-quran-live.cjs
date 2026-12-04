const assert = require('node:assert/strict');
const { getSurahs, getVerses } = require('../src/services/quran.ts');

async function main() {
  const surahs = await getSurahs(AbortSignal.timeout(25000));
  assert.equal(surahs.length, 114);
  for (const number of [1, 2, 9, 112, 114]) {
    const surah = surahs[number - 1];
    const verses = await getVerses(surah, AbortSignal.timeout(25000));
    assert.equal(verses.length, surah.numberOfAyahs);
    assert.match(verses[0].arabic, /[\u0600-\u06ff]/);
    assert.ok(verses[0].meal.length > 0);
    const audio = await fetch(verses[0].audio, { method: 'HEAD', signal: AbortSignal.timeout(25000) });
    assert.ok(audio.ok, `Audio failed for surah ${number}: ${audio.status}`);
    assert.match(audio.headers.get('content-type'), /audio/);
    console.log(`Surah ${number}: ${verses.length} aligned ayahs, Turkish meal and accessible audio.`);
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
