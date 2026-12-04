// In-memory storage tests; no app data or project files are written.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
function compile(file) {
  return ts.transpileModule(fs.readFileSync(path.join(root, file), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
}
const content = { exports: {} };
const namesContent = { exports: {} };
vm.runInNewContext(compile('src/constants/discovery-names.ts'), namesContent);
vm.runInNewContext(compile('src/constants/mercy-discovery.ts'), { ...content, require: name => { if (name === './discovery-names') return namesContent.exports; throw new Error(`Unexpected import ${name}`); } });
const storageKey = '@ayetiz/mercy-discovery/v1';
const storage = new Map([['@ayetiz/gratitude-notes/v1', 'existing notes']]);
let failRead = false;
let failWrite = false;
let writeCount = 0;
const backend = {
  getItem: async key => { if (failRead) throw Error('read failed'); return storage.get(key) ?? null; },
  setItem: async (key, value) => { if (failWrite) throw Error('write failed'); writeCount++; storage.set(key, value); },
};
function boot() {
  const context = { exports: {}, require: name => {
    if (name === 'react') return { useEffect: () => {}, useSyncExternalStore: (_subscribe, snapshot) => snapshot() };
    if (name === '@react-native-async-storage/async-storage') return backend;
    if (name === '@/constants/mercy-discovery') return content.exports;
    throw Error('Unexpected import: ' + name);
  } };
  vm.runInNewContext(compile('src/hooks/use-mercy-discovery.ts'), context);
  return context.exports;
}
async function main() {
  assert.equal(content.exports.discoveryStops.length, 99);
  assert.equal(new Set(content.exports.discoveryStops.map(stop => stop.number)).size, 99);
  let app = boot();
  await app.loadMercyDiscovery();
  assert.equal(app.useMercyDiscovery().completed, false);
  await app.discoverMercyObject('book');
  app = boot();
  await app.loadMercyDiscovery();
  assert.equal(app.useMercyDiscovery().visited[0], 'book');
  failWrite = true;
  await assert.rejects(app.discoverMercyObject('gate'));
  assert.equal(app.useMercyDiscovery().visited.length, 1);
  failWrite = false;
  await Promise.all(['bird', 'gate', 'fountain'].map(id => app.discoverMercyObject(id)));
  assert.equal(app.useMercyDiscovery().visited.length, 4);
  assert.equal(app.useMercyDiscovery().completed, false);
  await app.discoverMercyObject('flower');
  assert.equal(app.useMercyDiscovery().completed, true);
  const previousWrites = writeCount;
  await Promise.all([app.discoverMercyObject('flower'), app.discoverMercyObject('gate')]);
  assert.equal(writeCount, previousWrites);
  app = boot();
  await app.loadMercyDiscovery();
  assert.equal(app.useMercyDiscovery().completed, true);
  assert.equal(storage.get('@ayetiz/gratitude-notes/v1'), 'existing notes');
  await assert.rejects(app.discoverMercyObject('unknown'));
  for (const corrupt of ['broken', '{"version":1,"visited":["unknown"]}', '{"version":1,"visited":["gate","gate"]}']) {
    storage.set(storageKey, corrupt);
    app = boot();
    await app.loadMercyDiscovery();
    assert.ok(app.useMercyDiscovery().error);
    await assert.rejects(app.discoverMercyObject('bird'));
    assert.equal(storage.get(storageKey), corrupt);
  }
  storage.delete(storageKey);
  failRead = true;
  app = boot();
  await app.loadMercyDiscovery();
  assert.ok(app.useMercyDiscovery().error);
  failRead = false;
  await app.loadMercyDiscovery();
  assert.equal(app.useMercyDiscovery().error, null);
  console.log('PASS: 99 stops, partial resume, serialized writes, completion, idempotency, restart, storage isolation, corrupt-data protection, retry.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
