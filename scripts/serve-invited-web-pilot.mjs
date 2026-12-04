import { createHmac, timingSafeEqual } from 'node:crypto';
import { Buffer } from 'node:buffer';
import { createReadStream } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const cookieName = '__Host-ayetiz-pilot';
const ttl = 86_400;
const types = new Map(Object.entries({
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.avif': 'image/avif',
  '.ttf': 'font/ttf', '.otf': 'font/otf', '.woff': 'font/woff', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg',
}));

const invitePage = `<!doctype html><html lang="tr"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>İSLAM · Davetli pilot</title>
<style>body{font:1rem system-ui;background:#f0f5f1;color:#16382e;margin:0;padding:2rem}
main{max-width:30rem;margin:7vh auto;background:white;padding:2rem;border-radius:1rem}label,input,button{display:block}
input,button{padding:.65rem;font:inherit;margin:.5rem 0}button{background:#176854;color:white;border:0;border-radius:.4rem}</style>
<main><h1>İSLAM davetli pilotu</h1><p>Davet kodunla uygulamayı aç. Kullanım analitiği iznini uygulamadaki Profil ekranından seçebilirsin.</p>
<form action="/invite" method="post"><label for="code">Davet kodu</label>
<input id="code" name="code" type="password" required maxlength="128" autocomplete="off"><button>Uygulamayı aç</button></form></main></html>`;

function sameSecret(a, b) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

async function readBody(request, limit) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > limit) return undefined;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export async function createInvitedPilot({ directory, origin, inviteCode, sessionSecret, send, now = Date.now }) {
  const base = new URL(origin);
  if (base.origin !== origin || base.protocol !== 'https:' || !/^[a-f0-9]{32,128}$/i.test(inviteCode)
    || !/^[a-f0-9]{64,128}$/i.test(sessionSecret)) throw new Error('HTTPS origin and strong pilot secrets are required');
  const root = await realpath(directory);
  await stat(path.join(root, 'index.html'));
  const sign = expires => createHmac('sha256', sessionSecret).update(origin + ':' + expires).digest('base64url');
  const newCookie = () => {
    const expires = Math.floor(now() / 1000) + ttl;
    return `${cookieName}=${expires}.${sign(expires)}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=${ttl}`;
  };
  function hasSession(request) {
    const cookie = request.headers.cookie?.split(';').map(part => part.trim())
      .find(part => part.startsWith(cookieName + '='));
    const match = cookie?.slice(cookieName.length + 1).match(/^(\d{1,12})\.([a-zA-Z0-9_-]{43})$/);
    return Boolean(match && Number(match[1]) > now() / 1000 && sameSecret(match[2], sign(match[1])));
  }

  let inviteWindow = -1;
  let wrongCodes = 0;
  function allowInvite() {
    const minute = Math.floor(now() / 60_000);
    if (inviteWindow !== minute) { inviteWindow = minute; wrongCodes = 0; }
    return wrongCodes < 25;
  }

  return async (request, response) => {
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Referrer-Policy', 'same-origin');
    response.setHeader('Content-Security-Policy', "frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    if (request.headers.host !== base.host || !request.url?.startsWith('/') || request.url.startsWith('//')) {
      response.writeHead(403).end(); return;
    }
    try {
      const url = new URL(request.url, origin);
      if (url.origin !== origin) { response.writeHead(403).end(); return; }
      if (request.method === 'POST' && request.headers.origin !== origin) {
        response.writeHead(403).end(); return;
      }
      if (url.pathname === '/invite') {
        if (request.method === 'GET') {
          response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(invitePage); return;
        }
        if (request.method !== 'POST'
          || request.headers['content-type']?.split(';')[0] !== 'application/x-www-form-urlencoded') {
          response.writeHead(415).end(); return;
        }
        if (!allowInvite()) { response.writeHead(429, { 'Retry-After': '60' }).end(); return; }
        const bytes = await readBody(request, 512);
        if (!bytes) { response.writeHead(413).end(); return; }
        const code = new URLSearchParams(bytes.toString('utf8')).get('code') ?? '';
        if (!allowInvite()) { response.writeHead(429, { 'Retry-After': '60' }).end(); return; }
        if (!sameSecret(code, inviteCode)) {
          wrongCodes += 1;
          response.writeHead(403, { 'Content-Type': 'text/html; charset=utf-8' })
            .end(invitePage.replace('<form', '<p role="alert">Davet kodu geçersiz.</p><form'));
          return;
        }
        response.writeHead(303, { Location: '/', 'Set-Cookie': newCookie() }).end(); return;
      }
      if (url.pathname === '/api/analytics') {
        if (request.method !== 'POST') { response.writeHead(405, { Allow: 'POST' }).end(); return; }
        if (!hasSession(request)) { response.writeHead(401).end(); return; }
        if (request.headers['content-type']?.split(';')[0] !== 'application/json') { response.writeHead(415).end(); return; }
        const bytes = await readBody(request, 8192);
        if (!bytes) { response.writeHead(413).end(); return; }
        if (response.destroyed) return;
        const controller = new AbortController();
        response.once('close', () => controller.abort());
        const result = await send(bytes, AbortSignal.any([controller.signal, AbortSignal.timeout(10_000)]));
        const retryAfter = result.headers.get('retry-after');
        if (retryAfter && /^\d{1,5}$/.test(retryAfter)) response.setHeader('Retry-After', retryAfter);
        response.writeHead(result.status).end();
        await result.body?.cancel();
        return;
      }
      if (request.method !== 'GET' && request.method !== 'HEAD') { response.writeHead(405).end(); return; }
      if (!hasSession(request)) { response.writeHead(303, { Location: '/invite' }).end(); return; }

      const relative = decodeURIComponent(url.pathname.slice(1));
      if (relative.split(/[\\/]/).some(segment => segment.startsWith('.')) || relative.includes('\\')) {
        response.writeHead(404).end(); return;
      }
      const extension = path.extname(relative);
      const candidates = extension ? [relative] : relative ? [relative + '.html', relative + '/index.html'] : ['index.html'];
      for (const candidate of candidates) {
        const mime = types.get(path.extname(candidate));
        if (!mime) continue;
        const asset = await realpath(path.resolve(root, candidate)).catch(() => '');
        if (!asset.startsWith(root + path.sep)) continue;
        const info = await stat(asset);
        if (!info.isFile()) continue;
        response.writeHead(200, { 'Content-Type': mime, 'Content-Length': info.size });
        if (request.method === 'HEAD') response.end();
        else createReadStream(asset).on('error', () => response.destroy()).pipe(response);
        return;
      }
      response.writeHead(404).end();
    } catch {
      if (!response.headersSent && !response.destroyed) response.writeHead(503).end();
    }
  };
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const host = process.env.WEB_PILOT_BIND_HOST === '0.0.0.0' ? '0.0.0.0' : '127.0.0.1';
  const port = Number(process.env.PORT ?? 8768);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid pilot port');
  const token = process.env.ANALYTICS_PILOT_TOKEN;
  const anon = process.env.WEB_PILOT_SUPABASE_ANON_JWT;
  if (!/^[a-f0-9]{64}$/.test(token ?? '') || !anon?.startsWith('eyJ')) {
    throw new Error('Frankfurt gateway credentials are required in the server environment');
  }
  const handler = await createInvitedPilot({
    directory: process.env.WEB_PILOT_DIST, origin: process.env.WEB_PILOT_ORIGIN,
    inviteCode: process.env.WEB_PILOT_INVITE_CODE, sessionSecret: process.env.WEB_PILOT_SESSION_SECRET,
    send: (body, signal) => fetch('https://tjuxjkopglwbgqyopfxg.supabase.co/functions/v1/analytics-ingest', {
      method: 'POST', redirect: 'error', body, signal,
      headers: {
        'content-type': 'application/json',
        apikey: anon,
        authorization: `Bearer ${anon}`,
        'x-analytics-pilot-token': token,
      },
    }),
  });
  createServer({ requestTimeout: 15_000 }, handler).listen(port, host, () =>
    console.log(`Invited web pilot listening on ${host}:${port}`));
}
