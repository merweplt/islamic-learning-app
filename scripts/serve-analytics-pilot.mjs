import { createServer } from 'node:http';
import { Buffer } from 'node:buffer';

const anon = process.env.ANALYTICS_E2E_ANON;
const token = process.env.ANALYTICS_PILOT_TOKEN;
if (!anon || !/^[0-9a-f]{64}$/.test(token ?? '')) throw new Error('Local pilot credentials are required');
const origins = new Set(['http://localhost:8081', 'http://127.0.0.1:8081']);

const server = createServer({ requestTimeout: 15_000 }, async (request, response) => {
  const origin = request.headers.origin;
  if (!origins.has(origin) || request.headers.host !== '127.0.0.1:8765' || request.url !== '/analytics') {
    response.writeHead(403).end();
    return;
  }
  response.setHeader('Access-Control-Allow-Origin', origin);
  response.setHeader('Vary', 'Origin');
  response.setHeader('Cache-Control', 'no-store');
  if (request.method === 'OPTIONS') {
    response.writeHead(204, {
      'Access-Control-Allow-Methods': 'POST',
      'Access-Control-Allow-Headers': 'content-type',
    }).end();
    return;
  }
  if (request.method !== 'POST' || request.headers['content-type'] !== 'application/json') {
    response.writeHead(400).end();
    return;
  }
  try {
    const buffer = [];
    let size = 0;
    for await (const chunk of request) {
      size += chunk.length;
      if (size > 8192) {
        response.writeHead(413).end();
        return;
      }
      buffer.push(chunk);
    }
    if (response.destroyed) return;
    const controller = new AbortController();
    response.once('close', () => controller.abort());
    const upstream = await fetch('http://127.0.0.1:54321/functions/v1/analytics-ingest', {
      method: 'POST', redirect: 'error', body: Buffer.concat(buffer),
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10_000)]),
      headers: {
        'content-type': 'application/json',
        apikey: anon,
        authorization: `Bearer ${anon}`,
        'x-analytics-pilot-token': token,
      },
    });
    const retryAfter = upstream.headers.get('retry-after');
    if (retryAfter) response.setHeader('Retry-After', retryAfter);
    response.writeHead(upstream.status).end();
    await upstream.body?.cancel();
  } catch {
    if (!response.headersSent && !response.destroyed) response.writeHead(503).end();
  }
});
server.listen(8765, '127.0.0.1', () => console.log('Local analytics relay ready on port 8765'));
