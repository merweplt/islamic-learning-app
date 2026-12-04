// Only these manually reviewed real photographs may be downloaded.
const fs = require('node:fs'); const path = require('node:path');
const sources = [
  { id: 'lantern', page: 'https://commons.wikimedia.org/wiki/File:Lantern_in_badshahi_mosque.jpg', author: 'Maheen zafar', license: 'CC BY-SA 3.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/3.0/' },
  { id: 'window', page: 'https://commons.wikimedia.org/wiki/File:The_lattice-style_window_of_the_mosque.jpg', author: 'En Merker', license: 'CC0 1.0', licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/' },
  { id: 'ablution', page: 'https://commons.wikimedia.org/wiki/File:Mens_ablution_Ilorin_mosque.jpg', author: 'Adunni12', license: 'CC0 1.0', licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/' },
];
async function main() {
  const directory = path.resolve(__dirname, '../assets/images/library'); fs.mkdirSync(directory, { recursive: true });
  const records = [];
  for (const source of sources) {
    const file = path.join(directory, source.id + '.jpg');
    if (fs.existsSync(file)) { const previous = JSON.parse(fs.readFileSync(path.join(directory, 'sources.json'), 'utf8')).find(item => item.id === source.id); records.push(previous || source); continue; }
    const response = await fetch(source.page, { signal: AbortSignal.timeout(30000) }); if (!response.ok) throw Error('Source unavailable: ' + response.status);
    const html = await response.text(); const url = html.match(/class="fullImageLink"[^>]*>[\s\S]*?<a href="([^"]+)/)?.[1]?.split('?')[0];
    if (!url?.startsWith('https://upload.wikimedia.org/')) throw Error('Unverified image host');
    const image = await fetch(url, { signal: AbortSignal.timeout(60000) }); if (!image.ok || !image.headers.get('content-type')?.startsWith('image/')) throw Error('Invalid photograph: ' + image.status);
    fs.writeFileSync(file, Buffer.from(await image.arrayBuffer())); records.push({ ...source, originalUrl: url, checkedAt: '2026-10-25' });
    fs.writeFileSync(path.join(directory, 'sources.json'), JSON.stringify(records, null, 2)); console.log(source.id);
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
