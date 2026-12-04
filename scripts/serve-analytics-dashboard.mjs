import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { promisify } from 'node:util';
import learning from './learning-content-tools.cjs';

const exec = promisify(execFile);
const remote = process.env.ANALYTICS_DASHBOARD_PROJECT;
const cli = process.env.ANALYTICS_DASHBOARD_SUPABASE_CLI;
if (remote && (!/^[a-z]{20}$/.test(remote) || !cli)) throw new Error('Set a valid project reference and Supabase CLI path');
const port = remote ? 8767 : 8766;
const origin = `http://127.0.0.1:${port}`;
const assets = new URL('../analytics-dashboard/', import.meta.url);
const sql = await readFile(new URL('report.sql', assets), 'utf8');
const load = learning.createLoader();
const { surahTitles } = load('src/constants/surah-titles.ts');
const labels = new Map(surahTitles.map((name, index) => [String(index + 1), name]));
for (const course of learning.courses(load)) {
  labels.set(course.id, course.title.tr);
  for (const unit of course.units) labels.set(`course:${course.id}:${unit.id}`, unit.title.tr);
}
const { tajwidLessons } = load('src/constants/learning-lessons.ts');
const { ethicsLessons } = load('src/constants/ethics-lessons.ts');
for (const [module, lessons] of [['tajwid', tajwidLessons], ['ethics', ethicsLessons]]) {
  for (const lesson of lessons) labels.set(module + ':' + lesson.id, lesson.title.tr);
}
for (const [key, title] of [['harfler', 'Harfler'], ['harekeler', 'Harekeler'], ['alistirma', 'Alıştırma']]) {
  labels.set('elifba:' + key, 'Elif Bâ · ' + title);
}
const pages = new Map([['/', ['index.html', 'text/html']], ['/app.js', ['app.js', 'text/javascript']],
  ['/styles.css', ['styles.css', 'text/css']]]);

async function loadReport(days) {
  const statement = sql.replace('__DAYS__', days);
  const options = { timeout: 15_000, windowsHide: true };
  if (remote) {
    const query = statement.replace(/^BEGIN READ ONLY;\s*/i, '').replace(/\s*COMMIT;\s*$/i, '');
    const { stdout } = await exec(cli, ['db', 'query', `--remote=${remote}`, '--read-only',
      '--output-format', 'json', '--agent', 'no', query], options);
    return JSON.parse(stdout)[0].report;
  }
  const { stdout } = await exec('docker', ['--host', 'npipe:////./pipe/dockerDesktopLinuxEngine',
    'exec', 'supabase_db_islamic-learning-app', 'psql', '-XqAt', '-v', 'ON_ERROR_STOP=1',
    '-U', 'postgres', '-d', 'postgres', '-c', statement], options);
  return JSON.parse(stdout);
}

const server = createServer(async (request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('Content-Security-Policy', "default-src 'self'; frame-ancestors 'none'; base-uri 'none'");
  response.setHeader('X-Content-Type-Options', 'nosniff');
  if (request.headers.host !== `127.0.0.1:${port}` || request.method !== 'GET'
    || ['cross-site', 'same-site'].includes(request.headers['sec-fetch-site'])) {
    response.writeHead(403).end();
    return;
  }
  try {
    const url = new URL(request.url, origin);
    if (url.pathname === '/api/report') {
      const days = url.searchParams.get('days') ?? '7';
      if (days !== '7' && days !== '30') { response.writeHead(400).end(); return; }
      const report = await loadReport(days);
      report.source = remote ? 'Çevrimiçi pilot' : 'Yerel pilot';
      report.labels = Object.fromEntries(report.content.filter(row => labels.has(row.name))
        .map(row => [row.name, labels.get(row.name)]));
      response.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(report));
      return;
    }
    const asset = pages.get(url.pathname);
    if (!asset) { response.writeHead(404).end(); return; }
    const contents = await readFile(new URL(asset[0], assets));
    response.writeHead(200, { 'Content-Type': asset[1] + '; charset=utf-8' }).end(contents);
  } catch {
    response.writeHead(503, { 'Content-Type': 'application/json' }).end('{"error":"report_unavailable"}');
  }
});
server.listen(port, '127.0.0.1', () => console.log('Analytics dashboard: ' + origin));
