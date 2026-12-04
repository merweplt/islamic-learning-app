// Explicit allowlist: source/license pages reviewed before downloading.
const fs = require('node:fs');
const path = require('node:path');
const sources = [
  { id: 'quran', page: 'https://commons.wikimedia.org/wiki/File:Quran_karim_historical.jpg', author: 'امیرحسین84', license: 'CC BY-SA 4.0' },
  { id: 'beads', page: 'https://commons.wikimedia.org/wiki/File:Tasbih_or_prayer_beads.jpg', author: 'Fauwaz Alhassan', license: 'CC0 1.0' },
];
async function main() {
  const directory = path.resolve(__dirname, '../assets/images/explore'); fs.mkdirSync(directory, { recursive: true });
  const records = [];
  for (const source of sources) {
    const destination = path.join(directory, source.id + '.jpg');
    if (fs.existsSync(destination)) {
      const previous = JSON.parse(fs.readFileSync(path.join(directory, 'sources.json'), 'utf8')).find(item => item.id === source.id);
      if (previous) { records.push(previous); continue; }
    }
    const response = await fetch(source.page, { signal: AbortSignal.timeout(30000) });
    if (!response.ok) throw Error('Source unavailable: ' + response.status);
    const html = await response.text();
    const url = html.match(/class="fullImageLink"[^>]*>[\s\S]*?<a href="([^"]+)/)?.[1]?.split('?')[0];
    if (!url || !/^https:\/\/(upload.wikimedia.org|www.publicdomainpictures.net)\//.test(url)) throw Error('Unverified image URL for ' + source.id);
    const image = await fetch(url, { signal: AbortSignal.timeout(60000) });
    if (!image.ok || !image.headers.get('content-type')?.startsWith('image/')) throw Error('Invalid photo: ' + image.status);
    fs.writeFileSync(destination, Buffer.from(await image.arrayBuffer()));
    records.push({ ...source, originalUrl: url, checkedAt: '2026-10-24' });
    fs.writeFileSync(path.join(directory, 'sources.json'), JSON.stringify(records, null, 2));
    console.log(source.id);
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
