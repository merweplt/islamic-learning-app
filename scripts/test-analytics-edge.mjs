import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { createHandler } from '../supabase/functions/analytics-ingest/handler.mjs';
import catalog from '../supabase/functions/analytics-ingest/catalog.mjs';

const pilotToken = 'a'.repeat(64);
const id = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const now = () => new Date('2026-11-18T22:00:00Z');
const surah = { version: 1, stream: 'content', entries: [
  { id: id(1), day: '2026-11-19', event: { name: 'surah_opened', surah: 114 } },
] };

function request(payload, { method = 'POST', token = pilotToken, body = JSON.stringify(payload), headers = {} } = {}) {
  return new Request('http://localhost/analytics-ingest', {
    method,
    body: method === 'POST' ? body : undefined,
    headers: { 'content-type': 'application/json', 'x-analytics-pilot-token': token, ...headers },
    ...(body instanceof ReadableStream ? { duplex: 'half' } : {}),
  });
}

test('edge catalog matches the mobile source', () => {
  const script = new URL('./generate-analytics-catalog.cjs', import.meta.url);
  const result = spawnSync(process.execPath, ['scripts/generate-analytics-catalog.cjs', '--check'], {
    cwd: new URL('../', script), encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr);
});

test('authorization, HTTP method and content type are checked before ingestion', async () => {
  const handle = createHandler({ pilotToken, now, writeBatch: () => assert.fail('unexpected write') });
  assert.equal((await handle(request(surah, { token: 'x'.repeat(64) }))).status, 401);
  assert.equal((await handle(request(surah, { method: 'GET' }))).status, 405);
  assert.equal((await handle(request(surah, { headers: { 'content-type': 'text/plain' } }))).status, 415);
  assert.equal((await handle(request(surah, { headers: { cookie: 'test=1' } }))).status, 400);
  assert.equal((await createHandler({})(request(surah))).status, 503);
});

test('all three streams produce the normalized RPC shape without linking content', async () => {
  const calls = [];
  const handle = createHandler({ pilotToken, now, writeBatch: async batch => { calls.push(batch); return 'accepted'; } });
  assert.equal((await handle(request(surah))).status, 204);
  const usage = { ...surah, stream: 'usage', installationId: id(99) };
  usage.entries = [{ ...surah.entries[0], id: id(2), event: { name: 'screen_view', screen: 'home' } }];
  assert.equal((await handle(request(usage))).status, 204);
  const diagnostic = { ...surah, stream: 'diagnostics', entries: [
    { ...surah.entries[0], id: id(3), event: { name: 'app_error', code: 'audio_playback_failed' } },
  ] };
  assert.equal((await handle(request(diagnostic))).status, 204);
  assert.deepEqual(calls.map(batch => [batch.p_stream, batch.p_installation, batch.p_entries[0].dimension]), [
    ['content', null, '114'], ['usage', id(99), 'home'], ['diagnostics', null, 'audio_playback_failed'],
  ]);
  assert.equal((await handle(request(surah))).status, 204);
  assert.deepEqual(calls[0], calls[3]);
});

test('private fields, malformed dates, duplicate IDs and invalid catalogs are rejected', async () => {
  let writes = 0;
  const handle = createHandler({ pilotToken, now, writeBatch: async () => { writes++; } });
  const first = surah.entries[0];
  for (const payload of [
    { ...surah, installationId: id(9) },
    { ...surah, version: 2 },
    { ...surah, entries: [] },
    { ...surah, entries: Array.from({ length: 26 }, (_, n) => ({ ...first, id: id(n + 1) })) },
    { ...surah, entries: [first, first] },
    ...[
      { ...first, day: '2026-11-20' }, { ...first, day: '2026-11-10' }, { ...first, day: '2026-10-32' },
      { ...first, id: 'bad' }, { ...first, accountId: 'unexpected' },
      { ...first, event: { ...first.event, note: 'private' } },
      { ...first, event: { ...first.event, surah: 115 } },
      { ...first, event: { name: 'course_viewed', courseId: 'constructor' } },
      { ...first, event: { name: 'lesson_started', module: 'course', courseId: 'giris', lessonId: 'unknown' } },
    ].map(entry => ({ ...surah, entries: [entry] })),
  ]) assert.equal((await handle(request(payload))).status, 400);
  assert.equal(writes, 0);
  assert.equal((await handle(request({ ...surah, entries: [
    { ...first, day: '2026-11-11', event: { name: 'lesson_started', module: 'course', courseId: 'giris', lessonId: catalog.courses.giris[0] } },
  ] }))).status, 503);
  assert.equal(writes, 1);
});

test('byte limits work for announced and streamed sizes, malformed JSON is rejected', async () => {
  const handle = createHandler({ pilotToken, now, writeBatch: () => assert.fail('unexpected write') });
  assert.equal((await handle(request(surah, { headers: { 'content-length': '8193' } }))).status, 413);
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(8192));
      controller.enqueue(new Uint8Array(1));
      controller.close();
    },
  });
  assert.equal((await handle(request(surah, { body: stream }))).status, 413);
  assert.equal((await handle(request(surah, { body: '[' }))).status, 400);
});

test('quota and upstream errors expose status and retry information only', async () => {
  const limited = createHandler({ pilotToken, now, writeBatch: async () => 420 });
  const result = await limited(request(surah));
  assert.equal(result.status, 429);
  assert.equal(result.headers.get('retry-after'), '420');
  const failed = createHandler({ pilotToken, now, writeBatch: async () => { throw new Error('private detail'); } });
  const response = await failed(request(surah));
  assert.equal(response.status, 503);
  assert.equal(await response.text(), '');
});
