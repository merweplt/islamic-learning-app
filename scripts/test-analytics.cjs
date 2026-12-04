const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const modules = new Map();
function load(filename) {
  if (modules.has(filename)) return modules.get(filename);
  const module = { exports: {} };
  modules.set(filename, module.exports);
  const code = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  function requireLocal(specifier) {
    const target = specifier.startsWith('@/')
      ? path.resolve(__dirname, '../src', specifier.slice(2))
      : path.resolve(path.dirname(filename), specifier);
    return target.endsWith('.json') ? require(target) : load(target + '.ts');
  }
  new Function('require', 'exports', code)(requireLocal, module.exports);
  return module.exports;
}

const { createAnalytics } = load(path.resolve(__dirname, '../src/services/analytics.ts'));
const active = { name: 'app_active' };
const surah = { name: 'surah_opened', surah: 112 };

function fixture() {
  const saved = new Map();
  let idCount = 0;
  let grant = null;
  const consent = {
    async read() { return grant; },
    async write(value) { grant = value; },
  };
  const storage = {
    async getItem(key) { return saved.get(key) ?? null; },
    async setItem(key, value) { saved.set(key, value); },
    async removeItem(key) { saved.delete(key); },
  };
  const clock = { time: Date.parse('2026-11-17T22:00:00Z') };
  return {
    storage, saved, consent, clock, ids: () => idCount,
    start: (send, shared) => createAnalytics({
      storage, consent, shared, send, now: () => new Date(clock.time),
      newId: () => '00000000-0000-4000-8000-' + String(++idCount).padStart(12, '0'),
    }),
  };
}

test('starts off, waits for a persisted grant, and clears the saved grant and queue on revocation', async () => {
  const f = fixture();
  const service = f.start(() => assert.fail('unexpected transport'));
  assert.equal(await service.recordUsage(active), false);
  await service.initialize();
  assert.equal(service.getSnapshot().enabled, false);
  assert.equal(await service.recordContent(surah), false);
  assert.equal(f.ids(), 0);
  assert.equal(f.saved.size, 0);
  assert.equal(await service.setConsent(true), true);
  assert.equal(f.ids(), 1);
  assert.equal(await service.recordContent({ ...surah, email: 'secret' }), false);
  assert.equal(await service.recordUsage({ name: 'screen_view', screen: '/profil?email=secret' }), false);
  assert.equal(await service.recordContent(surah), true);
  assert.equal(f.ids(), 2);
  assert.equal(await service.setConsent(false), true);
  assert.equal(f.saved.size, 0);
  await service.flush();
  const restart = f.start();
  await restart.initialize();
  assert.equal(restart.getSnapshot().enabled, false);
});

test('restores IDs, separates content, and persists acknowledgement across restarts', async () => {
  const f = fixture();
  const first = f.start();
  await first.initialize();
  await first.setConsent(true);
  await first.recordContent(surah);
  await first.recordUsage(active);
  const disk = JSON.parse([...f.saved.values()][0]);
  const sent = [];
  const restart = f.start(async batch => {
    sent.push(batch);
    return sent.length === 1 ? 'retry' : 'accepted';
  });
  assert.equal(await restart.recordUsage(active), false);
  await restart.initialize();
  assert.equal(restart.getSnapshot().enabled, true);
  await restart.flush();
  await restart.flush();
  assert.equal(sent.length, 1);
  f.clock.time += 1000;
  await restart.flush();
  assert.deepEqual(sent[0], sent[1]);
  assert.equal(Object.hasOwn(sent[0], 'installationId'), false);
  assert.equal(sent[0].entries[0].id, disk.pending[0].entry.id);
  assert.equal(sent[0].entries[0].day, '2026-11-18');
  await restart.flush();
  assert.equal(sent[2].installationId, disk.installationId);
  assert.equal(sent[2].entries[0].id, disk.pending[1].entry.id);
  const afterAck = f.start(() => assert.fail('acknowledged record was restored'));
  await afterAck.initialize();
  await afterAck.flush();
});

test('restoration drops expired, duplicate and invalid rows and rejects obsolete consent', async () => {
  const f = fixture();
  const first = f.start();
  await first.initialize();
  await first.setConsent(true);
  await first.recordContent(surah);
  f.clock.time += 8 * 24 * 60 * 60 * 1000;
  const [key, stored] = [...f.saved.entries()][0];
  await first.recordContent(surah);
  const disk = JSON.parse(f.saved.get(key));
  const [valid] = disk.pending;
  disk.pending.push(valid, JSON.parse(stored).pending[0], {
    ...valid, entry: { ...valid.entry, id: '00000000-0000-4000-8000-000000000005', event: { ...surah, note: 'secret' } },
  });
  f.saved.set(key, JSON.stringify(disk));
  const restart = f.start();
  await restart.initialize();
  assert.deepEqual(JSON.parse(f.saved.get(key)).pending, [valid]);
  f.saved.set(key, JSON.stringify({ ...disk, version: 0 }));
  const obsolete = f.start();
  await obsolete.initialize();
  assert.equal(obsolete.getSnapshot().enabled, false);
  assert.equal(f.saved.size, 0);
});

test('revocation aborts transport and serializes removal after a pending write', async () => {
  const f = fixture();
  let signal;
  let started;
  const sendingStarted = new Promise(resolve => { started = resolve; });
  const service = f.start((_batch, current) => {
    signal = current;
    started();
    return new Promise(resolve => current.addEventListener('abort', () => resolve('accepted')));
  });
  await service.initialize();
  await service.setConsent(true);
  await service.recordUsage(active);
  const sending = service.flush();
  await sendingStarted;
  const setItem = f.storage.setItem;
  let release;
  let writeStarted;
  const writingStarted = new Promise(resolve => { writeStarted = resolve; });
  f.storage.setItem = async (...args) => {
    await new Promise(resolve => { release = resolve; writeStarted(); });
    await setItem(...args);
  };
  const writing = service.recordContent(surah);
  await writingStarted;
  const clearing = service.setConsent(false);
  assert.equal(signal.aborted, true);
  assert.equal(service.getSnapshot().enabled, false);
  assert.equal(await service.recordUsage(active), false);
  assert.equal(await f.consent.read(), 'off');
  release();
  assert.equal(await writing, false);
  assert.equal(await clearing, true);
  await sending;
  assert.equal(f.saved.size, 0);
});

test('a failed opt-out write stops collection and exposes a retry', async () => {
  const f = fixture();
  const service = f.start();
  await service.initialize();
  await service.setConsent(true);
  await service.recordUsage(active);
  const remove = f.storage.removeItem;
  f.storage.removeItem = async () => { throw new Error('disk'); };
  assert.equal(await service.setConsent(false), false);
  assert.equal(service.getSnapshot().error, 'clear');
  assert.equal(await service.recordUsage(active), false);
  assert.equal(await service.setConsent(true), false);
  const restart = f.start();
  await restart.initialize();
  assert.equal(restart.getSnapshot().enabled, false);
  assert.equal(restart.getSnapshot().error, 'clear');
  f.storage.removeItem = remove;
  const afterRetry = f.start();
  await afterRetry.initialize();
  assert.equal(afterRetry.getSnapshot().enabled, false);
  assert.equal(f.saved.size, 0);
});

test('failed consent write and failed deletion fall back to overwriting the queue', async () => {
  const f = fixture();
  const service = f.start();
  await service.initialize();
  await service.setConsent(true);
  await service.recordUsage(active);
  f.consent.write = async () => { throw new Error('consent storage'); };
  f.storage.removeItem = async () => { throw new Error('queue deletion'); };
  assert.equal(await service.setConsent(false), false);
  assert.deepEqual(JSON.parse([...f.saved.values()][0]), { consent: false });
  const restart = f.start();
  await restart.initialize();
  assert.equal(restart.getSnapshot().enabled, false);
});

test('when every durable mutation fails, the running instance stays off and reports an unconfirmed revocation', async () => {
  const f = fixture();
  const service = f.start();
  await service.initialize();
  await service.setConsent(true);
  const fail = async () => { throw new Error('storage unavailable'); };
  const write = f.consent.write;
  f.consent.write = fail;
  f.storage.removeItem = fail;
  f.storage.setItem = fail;
  assert.equal(await service.setConsent(false), false);
  await service.initialize();
  assert.equal(service.getSnapshot().error, 'revoke');
  assert.equal(await service.recordUsage(active), false);
  f.consent.write = write;
  assert.equal(await service.setConsent(false), false);
  assert.equal(service.getSnapshot().error, 'clear');
  const restart = f.start();
  await restart.initialize();
  assert.equal(restart.getSnapshot().enabled, false);
});

test('legacy queue grants require fresh consent', async () => {
  const f = fixture();
  const initial = f.start();
  await initial.initialize();
  await initial.setConsent(true);
  const [key, raw] = [...f.saved.entries()][0];
  const { grantId, ...legacy } = JSON.parse(raw);
  assert.equal(await f.consent.read(), grantId);
  f.saved.set(key, JSON.stringify(legacy));
  const restart = f.start();
  await restart.initialize();
  assert.equal(restart.getSnapshot().enabled, false);
  assert.equal(f.saved.size, 0);
});

test('shared tabs keep both writes and abort or reject work when a different tab revokes', async () => {
  const f = fixture();
  const locks = new Map();
  const listeners = [];
  function tab() {
    return {
      lock(scope, action) {
        const current = (locks.get(scope) ?? Promise.resolve()).then(action);
        locks.set(scope, current.catch(() => {}));
        return current;
      },
      watch(listener) { listeners.push(listener); },
    };
  }
  let started;
  const startedSending = new Promise(resolve => { started = resolve; });
  const a = f.start(undefined, tab());
  const b = f.start((_batch, signal) => {
    started(signal);
    return new Promise(resolve => signal.addEventListener('abort', () => resolve('accepted')));
  }, tab());
  await a.initialize();
  await a.setConsent(true);
  await b.initialize();
  assert.deepEqual(await Promise.all([a.recordUsage(active), b.recordContent(surah)]), [true, true]);
  assert.equal(JSON.parse([...f.saved.values()][0]).pending.length, 2);
  const sending = b.flush();
  const signal = await startedSending;
  await a.setConsent(false);
  // Before the storage notification is delivered, the second tab rechecks the grant on write.
  assert.equal(await b.recordUsage(active), false);
  listeners[1]();
  assert.equal(signal.aborted, true);
  await sending;
  await b.initialize();
  assert.equal(b.getSnapshot().enabled, false);
  assert.equal(f.saved.size, 0);
  assert.equal(await a.setConsent(true), true);
});

test('concurrent captures respect the maximum queue size', async () => {
  const f = fixture();
  const service = f.start();
  await service.initialize();
  await service.setConsent(true);
  const results = await Promise.all(Array.from({ length: 205 }, () => service.recordUsage(active)));
  assert.equal(results.filter(Boolean).length, 200);
  const { pending } = JSON.parse([...f.saved.values()][0]);
  assert.equal(new Set(pending.map(item => item.entry.id)).size, 200);
});
