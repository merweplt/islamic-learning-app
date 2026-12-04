const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createLoader } = require('./learning-content-tools.cjs');
const load = createLoader();
const { themes, DEFAULT_THEME, isThemeId } = load('src/constants/appearance.ts');
const { createAppearanceStore, APPEARANCE_KEY } = load('src/services/appearance.ts');
const { readerBehavior } = require('./theme-presentation-tools.cjs');
const luminance = hex => {
  const rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  return rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722;
};
const contrast = (a, b) => (Math.max(luminance(a), luminance(b)) + .05) / (Math.min(luminance(a), luminance(b)) + .05);

test('reader regression baseline ignores colors but detects content, audio and navigation changes', () => {
  const source = `export function Reader(){ const size = preferences.fontSize * 1.1; useReaderAudio(verses); return <Text style={{color:'#FFFFFF',fontSize:size}} onPress={()=>next()}>{'قُلْ'}</Text>; }`;
  assert.equal(readerBehavior(source),readerBehavior(source.replace('#FFFFFF','#17191D')));
  const refSource = 'export function Reader(){const ref=useRef<ScrollView>(null);return <ScrollView ref={ref}/>;}';
  assert.equal(readerBehavior(refSource),readerBehavior(refSource.replace('useRef<ScrollView>','useRef<ScrollViewInstance>')));
  for (const [before,after] of [['next()','previous()'],['قُلْ','changed'],['useReaderAudio(verses)','useReaderAudio([])'],['fontSize * 1.1','fontSize * 2']]) assert.notEqual(readerBehavior(source),readerBehavior(source.replace(before,after)));
});

test('exactly five requested palettes, emerald default, legible text and buttons', () => {
  assert.equal(DEFAULT_THEME, 'emerald');
  assert.deepEqual(Array.from(themes, t => t.id), ['emerald', 'red', 'blue', 'cream', 'night']);
  const expected = [
    ['#28764B','#FFFFFF','#F0F7F2','#D6AE52','#193B2A'],
    ['#B83240','#FFFFFF','#FFF0F1','#F2B7BC','#4B2025'],
    ['#275D9C','#FFFFFF','#EEF5FF','#91B7E8','#1C3556'],
    ['#83613E','#FFF9ED','#F5E9D6','#D4AF68','#453522'],
    ['#C6A15D','#17191D','#272A30','#C6A15D','#FFFFFF'],
  ];
  themes.forEach((theme, i) => {
    const c = theme.colors;
    assert.deepEqual([c.primary,c.background,c.surface,c.accent,c.text], expected[i]);
    for (const surface of [c.background,c.surface,c.surfaceLow,c.surfaceHigh]) {
      assert.ok(contrast(c.text,surface) >= 4.5, theme.id+' body text');
      assert.ok(contrast(c.textMuted,surface) >= 4.5, theme.id+' secondary text');
    }
    assert.ok(contrast(c.onPrimary,c.primary) >= 4.5, theme.id+' primary button');
    assert.ok(contrast(c.primary,c.surface) >= 3, theme.id+' icons');
  });
  assert.equal(themes[4].colors.textMuted,'#D5D1C8');
  assert.equal(isThemeId('lilac'),false);
});

test('theme persists independently and never touches learning/profile keys', async () => {
  const values = new Map([['@ayetiz/learning/v1','progress'],['@ayetiz/profile/v1','profile']]);
  const calls = [];
  const storage = { async getItem(k) { calls.push(k); return values.get(k) ?? null; }, async setItem(k,v) { calls.push(k); values.set(k,v); } };
  const store = createAppearanceStore(storage);
  await store.load(); assert.equal(store.getSnapshot().id,'emerald');
  for (const theme of themes) {
    await store.select(theme.id);
    const restarted = createAppearanceStore(storage); await restarted.load();
    assert.equal(restarted.getSnapshot().id,theme.id);
  }
  assert.equal(values.get('@ayetiz/learning/v1'),'progress');
  assert.equal(values.get('@ayetiz/profile/v1'),'profile');
  assert.ok(calls.every(key => key === APPEARANCE_KEY));
});

test('rapid theme choices update immediately and persist in tap order', async () => {
  let saved; const pending = [];
  const store = createAppearanceStore({ async getItem(){return null;}, setItem(k,v){return new Promise(resolve => pending.push(() => { saved=v; resolve(); }));} });
  await store.load();
  const first = store.select('red'); const last = store.select('night');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(store.getSnapshot().id,'night');
  assert.equal(pending.length,1); pending.shift()(); await first;
  await new Promise(resolve => setImmediate(resolve)); pending.shift()(); await last;
  assert.equal(JSON.parse(saved),'night');
});

test('corrupt or unavailable storage still loads safely and can recover without clearing data', async () => {
  for (const raw of ['{broken','"lilac"','null']) {
    let saved = raw;
    const store = createAppearanceStore({async getItem(){return saved;},async setItem(k,v){saved=v;}});
    await store.load(); assert.equal(store.getSnapshot().ready,true); assert.equal(store.getSnapshot().id,'emerald'); assert.ok(store.getSnapshot().error);
    await store.select('blue'); assert.equal(store.getSnapshot().error,''); assert.equal(JSON.parse(saved),'blue');
  }
  const failed = createAppearanceStore({async getItem(){throw Error('offline');},async setItem(){throw Error('full');}});
  await failed.load(); await failed.select('night');
  assert.equal(failed.getSnapshot().id,'night'); assert.ok(failed.getSnapshot().error);
});
