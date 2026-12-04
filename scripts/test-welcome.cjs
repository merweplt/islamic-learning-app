const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
function session(storage) {
  const cache = new Map();
  function load(filename) {
    if (cache.has(filename)) return cache.get(filename);
    const exports = {}; cache.set(filename, exports);
    const code = ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
    const requireLocal = name => {
      if (name === '@react-native-async-storage/async-storage') return { __esModule: true, default: storage };
      if (name.endsWith('.jpg')) return name;
      return load(path.join(root, 'src', name.slice(2) + '.ts'));
    };
    vm.runInNewContext(code, { exports, require: requireLocal }, { filename });
    return exports;
  }
  return load(path.join(root, 'src/services/welcome-session.ts'));
}
test('new launches exclude the last photo and concurrent consumers select only once', async () => {
  let saved = JSON.stringify({ version: 1, completed: true, lastPhotoId: 'kaaba' });
  let writes = 0;
  const storage = { async getItem() { return saved; }, async setItem(key, value) { saved = value; writes++; } };
  const first = session(storage);
  await Promise.all([first.loadWelcomeSession(), first.loadWelcomeSession()]);
  assert.equal(writes, 1);
  const selected = first.getWelcomeSnapshot();
  assert.notEqual(selected.photo.id, 'kaaba');
  assert.equal(selected.completed, true);
  const second = session(storage);
  await second.loadWelcomeSession();
  assert.notEqual(second.getWelcomeSnapshot().photo.id, selected.photo.id);
});
test('start persists completion without touching the user profile or learning data', async () => {
  const records = new Map([['@ayetiz/learning/v1', 'existing'], ['@ayetiz/local-profile/v1', 'profile']]);
  const storage = { async getItem(key) { return records.get(key) ?? null; }, async setItem(key, value) { records.set(key, value); } };
  const first = session(storage); await first.loadWelcomeSession();
  assert.equal(first.getWelcomeSnapshot().completed, false);
  await first.completeWelcome();
  const next = session(storage); await next.loadWelcomeSession();
  assert.equal(next.getWelcomeSnapshot().completed, true);
  assert.equal(records.get('@ayetiz/learning/v1'), 'existing');
  assert.equal(records.get('@ayetiz/local-profile/v1'), 'profile');
});
test('corrupt storage is preserved and storage failures never trap the launch', async () => {
  let writes = 0;
  const broken = session({ async getItem() { return '{bad-json'; }, async setItem() { writes++; } });
  await broken.loadWelcomeSession(); await broken.completeWelcome();
  assert.equal(writes, 0);
  assert.equal(broken.getWelcomeSnapshot().completed, true);
  assert.ok(broken.getWelcomeSnapshot().error);
  const denied = session({ async getItem() { return null; }, async setItem() { throw Error('storage denied'); } });
  await denied.loadWelcomeSession(); await denied.completeWelcome();
  assert.equal(denied.getWelcomeSnapshot().completed, true);
  assert.ok(denied.getWelcomeSnapshot().error);
});
