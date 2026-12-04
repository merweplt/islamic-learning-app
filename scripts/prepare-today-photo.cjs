// Source and CC BY 2.0 license manually reviewed before download.
const fs = require('node:fs');
const path = require('node:path');
async function main() {
  const page = 'https://commons.wikimedia.org/wiki/File:Istanbul_S%C3%BCleymaniye_Mosque_(54524972163).jpg';
  const response = await fetch(page); if (!response.ok) throw Error('Source unavailable');
  const html = await response.text();
  const url = html.match(/class="fullImageLink"[^>]*>[\s\S]*?<a href="([^"]+)/)?.[1]?.split('?')[0];
  if (!url?.startsWith('https://upload.wikimedia.org/')) throw Error('Unverified image host');
  const image = await fetch(url); if (!image.ok) throw Error('Download failed: ' + image.status);
  const directory = path.resolve(__dirname, '../assets/images/today'); fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(path.join(directory, 'suleymaniye-sunset.jpg'), Buffer.from(await image.arrayBuffer()));
  fs.writeFileSync(path.join(directory, 'source.json'), JSON.stringify({ page, originalUrl: url, author: 'Jorge Franganillo', license: 'CC BY 2.0', licenseUrl: 'https://creativecommons.org/licenses/by/2.0/', checkedAt: '2026-10-24' }, null, 2));
  console.log('Downloaded reviewed photo.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
