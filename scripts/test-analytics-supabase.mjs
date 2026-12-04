import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { spawn } from 'node:child_process';
import { createHmac, randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';

const api = 'http://127.0.0.1:54321';
const functionUrl = api + '/functions/v1/analytics-ingest';
const localDb = new URL(process.env.ANALYTICS_E2E_DB ?? 'postgresql://127.0.0.1:54322/postgres');
const anon = process.env.ANALYTICS_E2E_ANON;
const jwtSecret = process.env.ANALYTICS_E2E_JWT_SECRET;
const pilot = process.env.ANALYTICS_PILOT_TOKEN;
const psql = process.env.ANALYTICS_E2E_PSQL ?? 'psql';
const day = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Istanbul' }).format(new Date());
const ids = [];
const projectQuota = 'analytics_private.pilot_quota';
const dbDay = "timezone('Europe/Istanbul', clock_timestamp())::date";
const dbMinute = 'floor(extract(epoch from clock_timestamp()) / 60)::bigint';

function query(sql, { tolerateFailure = false } = {}) {
  return new Promise((resolve, reject) => {
    const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^PG/i.test(key)));
    const child = spawn(psql, ['-X', '-qAt', '-w', '-h', '127.0.0.1', '-p', '54322', '-U',
      'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-v', 'VERBOSITY=verbose', '-f', '-'], {
      windowsHide: true,
      env: { ...env, PGPASSWORD: decodeURIComponent(localDb.password), PGCONNECT_TIMEOUT: '4' },
    });
    let output = '';
    let errors = '';
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; child.kill(); }, 30_000);
    child.stdout.setEncoding('utf8').on('data', chunk => { output += chunk; });
    child.stderr.setEncoding('utf8').on('data', chunk => { errors += chunk; });
    child.stdin.on('error', () => {});
    child.on('error', () => { clearTimeout(timer); reject(new Error('Could not launch local psql')); });
    child.on('close', code => {
      clearTimeout(timer);
      const sqlState = errors.match(/\b(?:ERROR|FATAL):\s+([0-9A-Z]{5}):/)?.[1];
      if (code === 0 || tolerateFailure) resolve({ code, sqlState, text: output.trim() });
      else reject(new Error(`Local PostgreSQL query failed (${timedOut ? 'timeout' : sqlState ?? code})`));
    });
    child.stdin.end(sql);
  });
}

async function value(sql) {
  return (await query(sql)).text;
}

function batch(stream, event, installationId) {
  const id = randomUUID();
  ids.push({ id, stream, event });
  return { version: 1, stream, ...(installationId ? { installationId } : {}), entries: [{ id, day, event }] };
}

function send(payload, { bearer = anon, apiKey = anon, token = pilot, body = JSON.stringify(payload), signal } = {}) {
  return fetch(functionUrl, {
    method: 'POST', redirect: 'error', signal: signal ?? AbortSignal.timeout(30_000),
    headers: {
      'content-type': 'application/json', ...(apiKey ? { apikey: apiKey } : {}),
      ...(bearer ? { authorization: `Bearer ${bearer}` } : {}),
      ...(token ? { 'x-analytics-pilot-token': token } : {}),
    },
    body,
  });
}

function authenticatedToken() {
  const encode = object => Buffer.from(JSON.stringify(object)).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const unsigned = encode({ alg: 'HS256', typ: 'JWT' }) + '.' +
    encode({ role: 'authenticated', aud: 'authenticated', sub: randomUUID(), iat: now, exp: now + 300 });
  return unsigned + '.' + createHmac('sha256', jwtSecret).update(unsigned).digest('base64url');
}

function receipt(payload) {
  return value(`select count(*) from analytics_private.event_receipts where event_id = '${payload.entries[0].id}';`);
}

function quotaSnapshot() {
  return value(`select row_to_json(q)::text from ${projectQuota} as q;`).then(JSON.parse);
}

async function quotaCase(mode, payload) {
  const previous = await quotaSnapshot();
  const seeded = JSON.parse(await value(`
    update ${projectQuota} set event_day = ${dbDay}, minute_bucket = ${dbMinute},
      minute_requests = ${mode === 'minute' ? 60 : 0}, daily_entries = ${mode === 'day' ? 10000 : 0}
    where singleton and row_to_json(pilot_quota)::jsonb = '${JSON.stringify(previous)}'::jsonb
    returning row_to_json(pilot_quota)::text;`));
  try {
    const response = await send(payload);
    assert.equal(response.status, 429);
    const retryAfter = Number(response.headers.get('retry-after'));
    assert.ok(Number.isInteger(retryAfter) && retryAfter >= 1 && retryAfter <= (mode === 'minute' ? 60 : 86400));
    assert.equal(await receipt(payload), '0');
  } finally {
    const restored = await value(`
      update ${projectQuota} set event_day = '${previous.event_day}', minute_bucket = ${previous.minute_bucket},
        minute_requests = ${previous.minute_requests}, daily_entries = ${previous.daily_entries}
      where singleton and row_to_json(pilot_quota)::jsonb = '${JSON.stringify(seeded)}'::jsonb
      returning 1;`);
    assert.equal(restored, '1', 'Quota row changed concurrently; refusing to overwrite it');
  }
}

async function waitFor(queryText, predicate) {
  for (let attempt = 0; attempt < 30; attempt++) {
    if (predicate(await value(queryText))) return;
    await delay(100);
  }
  assert.fail('PostgreSQL lock checkpoint was not observed');
}

async function blockedRequest(run) {
  const application = 'analytics_e2e_' + randomUUID().replaceAll('-', '').slice(0, 20);
  const holder = query(`set application_name = '${application}'; begin;
    select singleton from ${projectQuota} for update; select pg_sleep(12); rollback;`, { tolerateFailure: true });
  try {
    await waitFor(`select count(*) from pg_stat_activity where application_name = '${application}'
      and wait_event = 'PgSleep';`, result => result === '1');
    await run(() => waitFor(`select count(*) from pg_stat_activity where wait_event_type = 'Lock'
      and query like '%analytics_ingest_pilot%';`, result => Number(result) > 0));
  } finally {
    await value(`select pg_terminate_backend(pid) from pg_stat_activity where application_name = '${application}';`);
    await holder;
  }
}

async function cleanup() {
  if (!ids.length) return;
  const rows = ids.map(({ id, stream, event }) => `('${id}'::uuid, '${stream}', '${event.surah ?? event.code ?? ''}')`).join(',');
  await query(`begin;
    select singleton from ${projectQuota} for update;
    create temporary table e2e_test_rows on commit drop as
      select tested.* from (values ${rows}) as tested(id, stream, dimension)
        join analytics_private.event_receipts on event_id = tested.id;
    delete from analytics_private.usage_events where event_id in (select id from e2e_test_rows);
    delete from analytics_private.content_daily where event_day = '${day}' and event_name = 'surah_opened'
      and content_key in (select dimension from e2e_test_rows where stream = 'content')
      and event_count = (select count(*) from e2e_test_rows where stream = 'content' and dimension = content_key);
    update analytics_private.content_daily set event_count = event_count -
      (select count(*) from e2e_test_rows where stream = 'content' and dimension = content_key)
      where event_day = '${day}' and event_name = 'surah_opened'
        and content_key in (select dimension from e2e_test_rows where stream = 'content');
    delete from analytics_private.diagnostics_daily where event_day = '${day}'
      and error_code in (select dimension from e2e_test_rows where stream = 'diagnostics')
      and event_count = (select count(*) from e2e_test_rows where stream = 'diagnostics' and dimension = error_code);
    update analytics_private.diagnostics_daily set event_count = event_count -
      (select count(*) from e2e_test_rows where stream = 'diagnostics' and dimension = error_code)
      where event_day = '${day}' and error_code in (select dimension from e2e_test_rows where stream = 'diagnostics');
    delete from analytics_private.event_receipts where event_id in (select id from e2e_test_rows);
    commit;`);
}

test('synthetic HTTP requests through the local Supabase stack', { timeout: 240_000 }, async t => {
  assert.ok(anon && jwtSecret && /^[0-9a-f]{64}$/.test(pilot ?? ''), 'Local E2E credentials are required');
  assert.ok(localDb.protocol === 'postgresql:' && localDb.hostname === '127.0.0.1' && localDb.port === '54322'
    && localDb.username === 'postgres' && localDb.pathname === '/postgres' && localDb.password,
  'Only the local Supabase PostgreSQL database is allowed');
  const migration = await value("select to_regprocedure('public.analytics_ingest_pilot(text,uuid,jsonb)') is not null;");
  assert.equal(migration, 't', 'Analytics migration is required in the local test database');
  t.after(cleanup);

  await t.test('gateway JWT and pilot token are independently required', async () => {
    const payload = batch('usage', { name: 'app_active' }, randomUUID());
    for (const [scenario, options] of [
      ['no JWT or API key', { bearer: null, apiKey: null }],
      ['invalid bearer', { bearer: 'invalid', apiKey: null }],
      ['missing pilot token', { token: null }],
      ['wrong pilot token', { token: randomUUID().replaceAll('-', '').repeat(2) }],
    ]) {
      assert.equal((await send(payload, options)).status, 401, scenario);
    }
    assert.equal(await receipt(payload), '0');
  });

  await t.test('all streams persist and a concurrent replay leaves one receipt and one increment', async () => {
    const content = batch('content', { name: 'surah_opened', surah: 114 });
    const diagnostics = batch('diagnostics', { name: 'app_error', code: 'audio_playback_failed' });
    const usage = batch('usage', { name: 'app_active' }, randomUUID());
    const counter = async (table, column, dimension) => Number(await value(`select coalesce(sum(event_count), 0)
      from analytics_private.${table} where event_day = '${day}' and ${column} = '${dimension}';`));
    const before = await counter('content_daily', 'content_key', '114');
    const diagnosticBefore = await counter('diagnostics_daily', 'error_code', 'audio_playback_failed');
    const requests = await Promise.all([send(content), send(content), send(diagnostics), send(usage)]);
    assert.deepEqual(requests.map(response => response.status), [204, 204, 204, 204]);
    assert.equal(await receipt(content), '1');
    assert.equal(await receipt(diagnostics), '1');
    assert.equal(await receipt(usage), '1');
    assert.equal(await counter('content_daily', 'content_key', '114'), before + 1);
    assert.equal(await counter('diagnostics_daily', 'error_code', 'audio_playback_failed'), diagnosticBefore + 1);
    assert.equal(await value(`select installation_id from analytics_private.usage_events
      where event_id = '${usage.entries[0].id}';`), usage.installationId);
  });

  await t.test('malformed JSON and illegal fields never reach PostgreSQL', async () => {
    const payload = batch('content', { name: 'surah_opened', surah: 114 });
    const invalidEvent = { ...payload.entries[0], event: { name: 'surah_opened', surah: 115 } };
    const privateEvent = { ...payload.entries[0], event: { ...payload.entries[0].event, note: 'synthetic' } };
    assert.equal((await send(payload, { body: '{' })).status, 400);
    for (const invalid of [
      { ...payload, version: 2 }, { ...payload, installationId: randomUUID() },
      { ...payload, entries: [invalidEvent] }, { ...payload, entries: [privateEvent] },
    ]) assert.equal((await send(invalid)).status, 400);
    assert.equal(await receipt(payload), '0');
  });

  await t.test('daily and minute quota issue Retry-After and accept a later retry', async () => {
    const payload = batch('usage', { name: 'app_active' }, randomUUID());
    const seconds = Number(await value('select floor(extract(epoch from clock_timestamp()))::bigint % 60;'));
    if (seconds >= 50) await delay((60 - seconds) * 1000);
    await quotaCase('minute', payload);
    await quotaCase('day', payload);
    assert.equal((await send(payload)).status, 204);
    assert.equal(await receipt(payload), '1');
  });

  await t.test('both client roles lack SQL and Data API access', async () => {
    const payload = batch('content', { name: 'surah_opened', surah: 114 });
    for (const [role, bearer] of [['anon', anon], ['authenticated', authenticatedToken()]]) {
      const auth = { apikey: anon, authorization: `Bearer ${bearer}` };
      const publicResponse = await fetch(api + '/rest/v1/', { headers: auth, redirect: 'error' });
      assert.equal(publicResponse.status, 200, role + ' token must be accepted');
      await publicResponse.body?.cancel();
      for (const table of ['event_receipts', 'usage_events', 'content_daily', 'diagnostics_daily', 'pilot_quota']) {
        const response = await fetch(api + '/rest/v1/' + table + '?select=*', {
          redirect: 'error', headers: { ...auth, 'accept-profile': 'analytics_private' },
        });
        assert.equal(response.status, 406);
        assert.equal((await response.json()).code, 'PGRST106');
        assert.equal((await query(`set role ${role}; select * from analytics_private.${table};`, {
          tolerateFailure: true,
        })).sqlState, '42501');
      }
      const direct = await fetch(api + '/rest/v1/rpc/analytics_ingest_pilot', {
        method: 'POST', redirect: 'error', headers: { ...auth, 'content-type': 'application/json' },
        body: JSON.stringify({ p_stream: 'content', p_installation: null, p_entries: [{
          event_id: payload.entries[0].id, event_day: day, event_name: 'surah_opened', dimension: '114',
        }] }),
      });
      assert.ok([401, 403].includes(direct.status));
      assert.equal(await receipt(payload), '0');
    }
  });

  await t.test('client abort after dispatch can be retried without a duplicate', async () => {
    const payload = batch('usage', { name: 'app_active' }, randomUUID());
    await blockedRequest(async waiting => {
      const controller = new AbortController();
      const sent = send(payload, { signal: controller.signal });
      const aborted = assert.rejects(sent, { name: 'AbortError' });
      try { await waiting(); } finally { controller.abort(); }
      await aborted;
    });
    assert.equal((await send(payload)).status, 204);
    assert.equal(await receipt(payload), '1');
  });

  await t.test('upstream timeout returns an empty 503 and the same UUID can be retried', async () => {
    const payload = batch('usage', { name: 'app_active' }, randomUUID());
    await blockedRequest(async waiting => {
      const pending = send(payload);
      await waiting();
      const response = await pending;
      assert.equal(response.status, 503);
      assert.equal(await response.text(), '');
    });
    assert.equal((await send(payload)).status, 204);
    assert.equal(await receipt(payload), '1');
  });
});
