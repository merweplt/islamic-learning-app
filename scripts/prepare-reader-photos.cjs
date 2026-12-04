// Only these manually reviewed real photographs may be downloaded.
const fs = require('node:fs'); const path = require('node:path');
const sources = [
  { id: 'forest', page: 'https://commons.wikimedia.org/wiki/File:Landscape_of_a_wild_forest.jpg', author: 'SpessiG', license: 'CC0 1.0', licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/' },
  { id: 'sunset', page: 'https://commons.wikimedia.org/wiki/File:Sunset_over_the_Sea.jpg', author: 'Deshna Subramanian', license: 'CC0 1.0', licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/' },
  { id: 'sea', page: 'https://commons.wikimedia.org/wiki/File:Sunset_View_on_Sea.jpg', author: 'Rifqi Ramadhan', license: 'CC0 1.0', licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/' },
  { id: 'desert', page: 'https://commons.wikimedia.org/wiki/File:Dunes_in_the_desert.jpg', author: 'Aleksandr Serebrennikov', license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/' },
];
async function request(url, timeout) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const response = await fetch(url, { signal: AbortSignal.timeout(timeout) });
    if (response.status !== 429) return response;
    await new Promise(resolve => setTimeout(resolve, 10000 * (attempt + 1)));
  }
  throw Error('Photo source rate limited; try again later.');
}
async function main() {
  const directory = path.resolve(__dirname, '../assets/images/reader/real'); fs.mkdirSync(directory, { recursive: true });
  const records = [];
  for (const source of sources) {
    const file = path.join(directory, source.id + '.jpg');
    if (fs.existsSync(file)) { const previous = JSON.parse(fs.readFileSync(path.join(directory, 'sources.json'), 'utf8')).find(item => item.id === source.id); records.push(previous || source); continue; }
    const response = await request(source.page, 30000); if (!response.ok) throw Error('Source unavailable: ' + response.status);
    const html = await response.text(); const url = html.match(/class="fullImageLink"[^>]*>[\s\S]*?<a href="([^"]+)/)?.[1]?.split('?')[0];
    if (!url?.startsWith('https://upload.wikimedia.org/')) throw Error('Unverified image host');
    const image = await request(url, 60000); if (!image.ok || !image.headers.get('content-type')?.startsWith('image/')) throw Error('Invalid photograph: ' + image.status);
    fs.writeFileSync(file, Buffer.from(await image.arrayBuffer())); records.push({ ...source, originalUrl: url, checkedAt: '2026-10-25' });
    fs.writeFileSync(path.join(directory, 'sources.json'), JSON.stringify(records, null, 2)); console.log(source.id);
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
