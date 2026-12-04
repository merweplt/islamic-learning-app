import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import { Buffer } from 'node:buffer';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { createInvitedPilot } from './serve-invited-web-pilot.mjs';

test('invited web and analytics require a valid server-side session and trusted origin', async t => {
  const root = path.resolve(tmpdir());
  const directory = await mkdtemp(path.join(root, 'ayetiz-invite-test-'));
  t.after(async () => {
    if (path.dirname(directory) === root && path.basename(directory).startsWith('ayetiz-invite-test-')) {
      await rm(directory, { recursive: true, force: true });
    }
  });
  await writeFile(path.join(directory, 'index.html'), '<title>Pilot application</title>');
  await writeFile(path.join(directory, '.env'), 'excluded=true');
  const origin = 'https://pilot.example.test';
  const inviteCode = 'a'.repeat(32);
  let time = Date.now();
  const requests = [];
  const handler = await createInvitedPilot({
    directory, origin, inviteCode, sessionSecret: 'b'.repeat(64),
    now: () => time,
    async send(bytes) { requests.push(bytes.toString()); return new Response(null, { status: 204 }); },
  });
  const server = createServer(handler);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = 'http://127.0.0.1:' + server.address().port;
  const get = (url, options = {}) => new Promise((resolve, reject) => {
    const outgoing = request(base + url, {
      method: options.method ?? 'GET',
      headers: { host: 'pilot.example.test', ...options.headers },
    }, incoming => {
      const chunks = [];
      incoming.on('data', chunk => chunks.push(chunk));
      incoming.on('error', reject);
      incoming.on('end', () => resolve(new Response(chunks.length ? Buffer.concat(chunks) : null, {
        status: incoming.statusCode,
        headers: incoming.headers,
      })));
    });
    outgoing.on('error', reject);
    outgoing.end(options.body);
  });
  const redeem = (code, requestOrigin = origin) => get('/invite', { method: 'POST',
    headers: { origin: requestOrigin, 'content-type': 'application/x-www-form-urlencoded' }, body: 'code=' + code,
  });
  const forward = (cookie, requestOrigin = origin, body = '{}') => get('/api/analytics', { method: 'POST',
    headers: { origin: requestOrigin, cookie, 'content-type': 'application/json' }, body,
  });

  assert.equal((await get('/')).headers.get('location'), '/invite');
  assert.equal((await redeem('invalid')).status, 403);
  assert.equal((await redeem(inviteCode, 'https://other.example.test')).status, 403);
  assert.equal((await forward('')).status, 401);
  assert.equal(requests.length, 0);

  const grant = await redeem(inviteCode);
  assert.equal(grant.status, 303);
  const setCookie = grant.headers.get('set-cookie');
  assert.match(setCookie, /^__Host-ayetiz-pilot=/);
  assert.match(setCookie, /Secure; HttpOnly; SameSite=Strict/);
  const cookie = setCookie.split(';')[0];
  assert.equal(await (await get('/', { headers: { cookie } })).text(), '<title>Pilot application</title>');
  assert.equal((await get('/.env', { headers: { cookie } })).status, 404);
  assert.equal((await forward(cookie, 'https://other.example.test')).status, 403);
  assert.equal((await forward(cookie.slice(0, -3))).status, 401);
  assert.equal((await forward(cookie, origin, 'x'.repeat(8193))).status, 413);
  assert.equal((await forward(cookie)).status, 204);
  assert.deepEqual(requests, ['{}']);
  time += 86_401_000;
  assert.equal((await forward(cookie)).status, 401);
  assert.equal((await get('/', { headers: { cookie } })).headers.get('location'), '/invite');
});
