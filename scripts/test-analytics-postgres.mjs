import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { access, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';

const host = '127.0.0.1';
const user = 'analytics_test';
const migration = new URL('../supabase/migrations/202611180001_analytics_pilot.sql', import.meta.url);
const id = n => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const localDay = "(timezone('Europe/Istanbul', clock_timestamp()))::date";
const currentMinute = 'floor(extract(epoch from clock_timestamp()) / 60)::bigint';
const content = (n, day = localDay, dimension = '114') => entry(n, day, 'surah_opened', dimension);

function entry(n, day, name, dimension) {
  return `jsonb_build_object('event_id', '${id(n)}', 'event_day', ${day}, 'event_name', '${name}', 'dimension', '${dimension}')`;
}

function ingest(stream, entries, installation = 'null') {
  return `select public.analytics_ingest_pilot('${stream}', ${installation}, jsonb_build_array(${entries.join(', ')}));`;
}

async function findBin() {
  if (process.env.ANALYTICS_PG_BIN) return path.resolve(process.env.ANALYTICS_PG_BIN);
  if (process.platform !== 'win32') return '';
  const root = path.join(process.env.ProgramFiles ?? 'C:/Program Files', 'PostgreSQL');
  const versions = await readdir(root).catch(() => []);
  for (const version of versions.filter(name => /^\d+$/.test(name)).sort((a, b) => Number(b) - Number(a))) {
    const bin = path.join(root, version, 'bin');
    if (await access(path.join(bin, 'initdb.exe')).then(() => true, () => false)) return bin;
  }
  return '';
}

function execute(command, args, { input = '', env, timeout = 40_000, detachedOutput = false } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { env, windowsHide: true, stdio: detachedOutput ? 'ignore' : 'pipe' });
    const stdout = [];
    const stderr = [];
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; child.kill(); }, timeout);
    child.stdout?.on('data', chunk => stdout.push(chunk));
    child.stderr?.on('data', chunk => stderr.push(chunk));
    child.stdin?.on('error', () => {}); // A failed process can close stdin early.
    child.on('error', error => {
      clearTimeout(timer);
      reject(error);
    });
    child.on('close', code => {
      clearTimeout(timer);
      const output = chunks => Buffer.concat(chunks).toString().replaceAll('\r\n', '\n').trim();
      resolve({ code, timedOut, stdout: output(stdout), stderr: output(stderr) });
    });
    child.stdin?.end(input);
  });
}

async function choosePort() {
  const server = createServer();
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, host, resolve);
  });
  const port = server.address().port;
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  return port;
}

function assertOk(result) {
  assert.equal(result.timedOut, false, 'PostgreSQL command timed out');
  assert.equal(result.code, 0, result.stderr || result.stdout);
  return result.stdout;
}

async function withPostgres(run) {
  const bin = await findBin();
  const executable = name => bin ? path.join(bin, name + (process.platform === 'win32' ? '.exe' : '')) : name;
  // Ignore inherited client configuration, including any hosted database target.
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^PG/i.test(key)));
  await execute(executable('initdb'), ['--version'], { env }).then(assertOk);
  const port = await choosePort();
  const tempRoot = path.resolve(tmpdir());
  const directory = await mkdtemp(path.join(tempRoot, 'analytics-pg-'));
  const data = path.join(directory, 'data');
  const passwordFile = path.join(directory, 'bootstrap-password');
  const password = randomBytes(24).toString('hex');
  const ctl = (action, args) => execute(executable('pg_ctl'), [action, '-D', data, ...args], {
    env,
    // The Windows server can inherit pg_ctl's handles and keep output pipes open.
    detachedOutput: action === 'start',
  });
  try {
    await writeFile(passwordFile, password + '\n', { mode: 0o600, flag: 'wx' });
    try {
      assertOk(await execute(executable('initdb'), [
        '-D', data, '--no-locale', '--encoding=UTF8', '--auth=scram-sha-256', '--username=' + user, '--pwfile=' + passwordFile,
      ], { env }));
    } finally {
      await rm(passwordFile, { force: true });
    }
    const log = path.join(directory, 'postgres.log');
    const started = await ctl('start', ['-w', '-t', '20', '-l', log, '-o', `-h ${host} -p ${port}`]);
    if (started.code !== 0) started.stderr = await readFile(log, 'utf8').catch(() => 'Could not start the test cluster');
    assertOk(started);

    const raw = input => execute(executable('psql'), [
      '-X', '-qAt', '-w', '-h', host, '-p', String(port), '-U', user, '-d', 'postgres',
      '-v', 'ON_ERROR_STOP=1', '-v', 'VERBOSITY=verbose', '-f', '-',
    ], { input, env: { ...env, PGPASSWORD: password, PGCONNECT_TIMEOUT: '4' } });
    const sql = async input => assertOk(await raw(input));
    await sql('create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;');
    await sql(await readFile(migration, 'utf8'));
    await run({ sql, raw });
  } finally {
    if (await access(path.join(data, 'postmaster.pid')).then(() => true, () => false)) {
      assertOk(await ctl('stop', ['-m', 'fast', '-w', '-t', '20']));
    }
    const resolved = path.resolve(directory);
    if (path.dirname(resolved) === tempRoot && path.basename(resolved).startsWith('analytics-pg-')) {
      await rm(resolved, { recursive: true, force: true, maxRetries: 3 });
    }
  }
}

async function reset(sql) {
  await sql(`
    truncate analytics_private.event_receipts, analytics_private.usage_events,
      analytics_private.content_daily, analytics_private.diagnostics_daily;
    update analytics_private.pilot_quota set minute_bucket = 0, minute_requests = 0,
      event_day = '-infinity', daily_entries = 0;
  `);
}

async function waitFor(sql, query, expected) {
  for (let i = 0; i < 35; i++) {
    if (await sql(query) === expected) return;
    await delay(100);
  }
  assert.fail('Expected PostgreSQL sessions did not reach the lock barrier');
}

async function race({ sql, raw }, statements) {
  const blocker = raw(`
    set application_name = 'analytics_test_barrier';
    begin;
    select singleton from analytics_private.pilot_quota for update;
    select pg_sleep(20);
    rollback;
  `);
  let workers = [];
  try {
    await waitFor(sql, `select count(*) from pg_stat_activity
      where application_name = 'analytics_test_barrier' and wait_event = 'PgSleep';`, '1');
    workers = statements.map(statement => raw(`set application_name = 'analytics_test_worker';
      set statement_timeout = '15s'; set role service_role; ${statement}`));
    await waitFor(sql, `select count(*) from pg_stat_activity
      where application_name = 'analytics_test_worker' and wait_event_type = 'Lock';`, String(workers.length));
  } finally {
    await sql("select pg_terminate_backend(pid) from pg_stat_activity where application_name = 'analytics_test_barrier';");
    await blocker;
    await Promise.all(workers);
  }
  return (await Promise.all(workers)).map(result => Number(assertOk(result)));
}

test('analytics against an isolated PostgreSQL cluster', { timeout: 150_000 }, async t => {
  await withPostgres(async db => {
    const { sql, raw } = db;
    t.diagnostic(await sql('show server_version;'));
    const call = (stream, entries, installation) => sql('set role service_role; ' + ingest(stream, entries, installation));
    const selectCount = table => sql(`select count(*) from analytics_private.${table};`);
    const quota = () => sql('select minute_requests || \':\' || daily_entries from analytics_private.pilot_quota;');

    await t.test('same ID is counted once, even across streams', async () => {
      await reset(sql);
      assert.equal(await call('content', [content(1), content(2)]), '0');
      assert.equal(await call('content', [content(1)]), '0');
      assert.equal(await call('diagnostics', [entry(1, localDay, 'app_error', 'audio_playback_failed')]), '0');
      assert.equal(await call('usage', [entry(3, localDay, 'app_active', '')], `'${id(90)}'`), '0');
      assert.equal(await call('usage', [entry(3, localDay, 'app_active', '')], `'${id(90)}'`), '0');
      assert.equal(await selectCount('event_receipts'), '3');
      assert.equal(await sql('select event_count from analytics_private.content_daily;'), '2');
      assert.equal(await selectCount('diagnostics_daily'), '0');
      assert.equal(await selectCount('usage_events'), '1');
    });

    await t.test('concurrent sessions deduplicate and both distinct events survive', async () => {
      await reset(sql);
      assert.deepEqual(await race(db, [
        ingest('content', [content(1), content(2)]), ingest('content', [content(1), content(3)]),
      ]), [0, 0]);
      assert.equal(await selectCount('event_receipts'), '3');
      assert.equal(await sql('select event_count from analytics_private.content_daily;'), '3');
      assert.equal(await sql('select daily_entries from analytics_private.pilot_quota;'), '4');
    });

    await t.test('concurrent daily and minute quota checks admit exactly one worker', async () => {
      for (const limit of ['daily', 'minute']) {
        await reset(sql);
        const second = Number(await sql('select floor(extract(epoch from clock_timestamp()))::bigint % 60;'));
        if (second >= 45) await delay((60 - second) * 1000);
        await sql(`update analytics_private.pilot_quota set event_day = ${localDay}, minute_bucket = ${currentMinute},
          minute_requests = ${limit === 'minute' ? 59 : 0}, daily_entries = ${limit === 'daily' ? 9999 : 0};`);
        const results = await race(db, [ingest('content', [content(1)]), ingest('content', [content(2)])]);
        assert.equal(results.filter(result => result === 0).length, 1);
        assert.equal(results.filter(result => result > 0 && result <= (limit === 'minute' ? 60 : 86400)).length, 1);
        assert.equal(await selectCount('event_receipts'), '1');
        assert.equal(await quota(), limit === 'minute' ? '60:1' : '1:10000');
      }
    });

    await t.test('a late write failure rolls back the batch, receipts and quota', async () => {
      await reset(sql);
      await sql(`alter table analytics_private.content_daily add constraint test_reject_surah
        check (content_key <> '113');`);
      try {
        const failed = await raw('set role service_role; ' + ingest('content', [content(1), content(2, localDay, '113')]));
        assert.notEqual(failed.code, 0);
        assert.match(failed.stderr, /23514:.*test_reject_surah/);
        assert.equal(await selectCount('event_receipts'), '0');
        assert.equal(await selectCount('content_daily'), '0');
        assert.equal(await quota(), '0:0');
      } finally {
        await sql('alter table analytics_private.content_daily drop constraint test_reject_surah;');
      }
      assert.equal(await call('content', [content(1), content(2, localDay, '113')]), '0');
      assert.equal(await selectCount('event_receipts'), '2');
      assert.equal(await selectCount('content_daily'), '2');
    });

    await t.test('anon and authenticated cannot read tables or call the RPC', async () => {
      for (const role of ['anon', 'authenticated']) {
        for (const statement of [
          ...['event_receipts', 'usage_events', 'content_daily', 'diagnostics_daily', 'pilot_quota']
            .map(table => `select * from analytics_private.${table};`),
          ingest('content', [content(1)]),
        ]) {
          const denied = await raw(`set role ${role}; ${statement}`);
          assert.notEqual(denied.code, 0);
          assert.match(denied.stderr, /42501:/);
        }
      }
    });

    await t.test('daily counters group correctly and use Istanbul day independently of session timezone', async () => {
      await reset(sql);
      assert.equal(await sql(`select timezone('Europe/Istanbul', '2026-11-18 20:59:59+00'::timestamptz)::date
        || ':' || timezone('Europe/Istanbul', '2026-11-18 21:00:00+00'::timestamptz)::date;`), '2026-11-18:2026-11-19');
      await sql(`update analytics_private.pilot_quota set event_day = ${localDay} - 1, daily_entries = 10000;`);
      assert.equal(await call('content', [content(1), content(2), content(3, `${localDay} - 1`)]), '0');
      assert.equal(await call('diagnostics', [entry(4, localDay, 'app_error', 'audio_playback_failed')]), '0');
      const otherZone = await sql(`
        select set_config('TimeZone', case when timezone('Pacific/Kiritimati', now())::date <> ${localDay}
          then 'Pacific/Kiritimati' else 'Etc/GMT+12' end, false);
        select current_date <> ${localDay};
        set role service_role;
        ${ingest('diagnostics', [entry(5, localDay, 'app_error', 'audio_playback_failed')])}`);
      assert.deepEqual(otherZone.split('\n').slice(1), ['t', '0']);
      assert.equal(await sql('select event_count from analytics_private.content_daily order by event_day;'), '1\n2');
      assert.equal(await sql('select event_count from analytics_private.diagnostics_daily;'), '2');
      assert.equal(await sql(`select (event_day = ${localDay}) || ':' || daily_entries from analytics_private.pilot_quota;`), 'true:5');
      for (const invalid of [`${localDay} + 1`, `${localDay} - 9`]) {
        const rejected = await raw('set role service_role; ' + ingest('content', [content(6, invalid)]));
        assert.notEqual(rejected.code, 0);
        assert.match(rejected.stderr, /22023:/);
      }
      assert.equal(await call('content', [content(6, `${localDay} - 8`)]), '0');
    });
  });
});
