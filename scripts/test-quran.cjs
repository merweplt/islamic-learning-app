const assert = require('node:assert/strict');
const { test } = require('node:test');
const { mergeEditions, mergeBookPage } = require('../src/services/quran.ts');

function bookFixture() {
  const ayahs = [
    { number: 8, numberInSurah: 1, text: 'Arabic one', page: 2, surah: { number: 2 } },
    { number: 9, numberInSurah: 2, text: 'Arabic two', page: 2, surah: { number: 2 } },
  ];
  return [{ number: 2, ayahs }, { number: 2, ayahs: ayahs.map(a => ({ ...a, text: `Meal ${a.number}` })).reverse() }];
}
test('book pages preserve Arabic and join translated verses by global ID', () => {
  const [arabic, meal] = bookFixture();
  const page = mergeBookPage(2, arabic, meal);
  assert.equal(page.verses.length, 2);
  assert.equal(page.verses[0].arabic, arabic.ayahs[0].text);
  assert.equal(page.verses[0].meal, 'Meal 8');
  assert.equal(page.verses[1].meal, 'Meal 9');
});
test('book pages reject wrong page, missing meal, mismatched surah and broken sequence', () => {
  for (const damage of [
    (a, m) => { m.number = 3; },
    (a, m) => { m.ayahs.pop(); },
    (a, m) => { m.ayahs[0] = { ...m.ayahs[0], surah: { number: 3 } }; },
    (a) => { a.ayahs[1].number = 11; },
    (a, m) => { m.ayahs[0].text = ''; },
  ]) {
    const [arabic, meal] = bookFixture(); damage(arabic, meal);
    assert.throws(() => mergeBookPage(2, arabic, meal));
  }
});

function fixture() {
  return [
    { edition: { identifier: 'quran-uthmani' }, ayahs: [
      { number: 8, numberInSurah: 1, text: 'Arabic 1' },
      { number: 9, numberInSurah: 2, text: 'Arabic 2' },
    ] },
    { edition: { identifier: 'tr.diyanet' }, ayahs: [
      { number: 9, numberInSurah: 2, text: 'Meal 2' },
      { number: 8, numberInSurah: 1, text: 'Meal 1' },
    ] },
    { edition: { identifier: 'ar.alafasy' }, ayahs: [
      { number: 9, numberInSurah: 2, audio: 'https://example.com/9.mp3' },
      { number: 8, numberInSurah: 1, audio: 'https://example.com/8.mp3' },
    ] },
  ];
}
test('matches Arabic, meal and audio by ayah ID even when editions are reordered', () => {
  const verses = mergeEditions(fixture().reverse());
  assert.equal(verses[0].meal, 'Meal 1');
  assert.equal(verses[0].audio, 'https://example.com/8.mp3');
  assert.equal(verses[1].meal, 'Meal 2');
});
test('rejects a missing translation instead of showing the next ayah’s meal', () => {
  const data = fixture(); data[1].ayahs.pop();
  assert.throws(() => mergeEditions(data));
});
test('rejects a recording from a different position in the surah', () => {
  const data = fixture(); data[2].ayahs[0].numberInSurah = 3;
  assert.throws(() => mergeEditions(data));
});
test('rejects missing editions, blank text and insecure audio URLs', () => {
  assert.throws(() => mergeEditions([]));
  const data = fixture(); data[1].ayahs[0].text = ' ';
  assert.throws(() => mergeEditions(data));
  const insecure = fixture(); insecure[2].ayahs[0].audio = 'http://example.com/9.mp3';
  assert.throws(() => mergeEditions(insecure));
});
test('rejects nonconsecutive Arabic ayahs', () => {
  const data = fixture(); data[0].ayahs[1].numberInSurah = 3;
  assert.throws(() => mergeEditions(data));
});
