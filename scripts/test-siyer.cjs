const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, filename);
const { siyerChapters } = require('../src/constants/siyer.ts');
const lengthBaseline = require('../docs/siyer-length-baseline.json');
const secondLengthBaseline = require('../docs/siyer-length-baseline-v2.json');

test('second expansion doubles every chapter from the 8200-word edition', () => {
  assert.deepEqual(siyerChapters.map(chapter => chapter.id), secondLengthBaseline.chapters.map(chapter => chapter.id));
  assert.equal(secondLengthBaseline.chapters.reduce((sum, chapter) => sum + chapter.words, 0), 8200);
  for (const chapter of siyerChapters) {
    const previous = secondLengthBaseline.chapters.find(item => item.id === chapter.id);
    assert.ok(chapter.body.trim().split(/\s+/).length >= previous.words * 2, 'Second expansion too short: ' + chapter.id);
    const paragraphs = chapter.sections.flatMap(section => section.text.split(/\n\n+/)).map(paragraph => paragraph.trim()).filter(Boolean);
    assert.equal(new Set(paragraphs).size, paragraphs.length, 'Repeated paragraph in ' + chapter.id);
  }
});
test('expanded siyer keeps all old bookmark IDs and unique chronological chapters', () => {
  const ids = siyerChapters.map(chapter => chapter.id);
  assert.equal(ids.length, 16); assert.equal(new Set(ids).size, ids.length);
  for (const id of ['cocukluk', 'guven', 'vahiy', 'davet', 'hicret', 'medine', 'hudeybiye', 'veda']) assert.ok(ids.includes(id));
  assert.ok(ids.indexOf('hicret') < ids.indexOf('medine'));
  assert.ok(ids.indexOf('hudeybiye') < ids.indexOf('fetih'));
});
test('each reading includes adaptation notice, license and revision/contributor attribution', () => {
  for (const chapter of siyerChapters) {
    assert.equal(chapter.licenseUrl, 'https://creativecommons.org/licenses/by-sa/4.0/');
    assert.match(chapter.attribution, /CC BY-SA 4\.0/);
    assert.ok(chapter.references.length > 0);
    for (const source of chapter.references) {
      assert.match(source.url, /^https:\/\/tr\.wikipedia\.org\/w\/index\.php\?oldid=\d+$/);
      assert.ok(source.history.includes('action=history'));
    }
    assert.ok(chapter.sections.length >= 3);
    assert.ok(chapter.body.split(/\s+/).length >= 180);
  }
});
test('every chapter is at least twice its recorded pre-expansion length', () => {
  assert.deepEqual(siyerChapters.map(chapter => chapter.id), lengthBaseline.chapters.map(chapter => chapter.id));
  for (const chapter of siyerChapters) {
    const previous = lengthBaseline.chapters.find(item => item.id === chapter.id);
    const words = chapter.body.trim().split(/\s+/).length;
    assert.ok(words >= previous.words * 2, `${chapter.id}: ${words} words, minimum ${previous.words * 2}`);
    assert.equal(new Set(chapter.sections.map(section => section.title)).size, chapter.sections.length, `Duplicate heading: ${chapter.id}`);
  }
});
console.log(`Siyer: ${siyerChapters.length} chapters, ${siyerChapters.reduce((sum, chapter) => sum + chapter.sections.length, 0)} sections, ${siyerChapters.reduce((sum, chapter) => sum + chapter.body.split(/\s+/).length, 0)} words.`);
