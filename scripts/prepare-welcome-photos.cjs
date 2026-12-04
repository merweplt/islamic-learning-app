// Deliberately limited to these four manually inspected source/license pages.
// This script is a developer tool; the app never downloads remote photographs.
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const photos = [
  ['kaaba', 'Kaaba_at_night.jpg'],
  ['nabawi', 'Al-Masjid_an_Nabawi.jpg'],
  ['suleymaniye', 'S%C3%BCleymaniye_cami_dron.jpg'],
  ['aqsa', 'Al-Aqsa_Mosque_by_David_Shankbone.jpg'],
];
async function main() {
  const directory = path.resolve(__dirname, '../assets/images/welcome');
  fs.mkdirSync(directory, { recursive: true });
  const records = [];
  for (const [id, file] of photos) {
    const page = 'https://commons.wikimedia.org/wiki/File:' + file;
    const response = await fetch(page);
    if (!response.ok) throw Error(`${response.status}: ${page}`);
    const html = await response.text();
    const url = html.match(/class="fullImageLink"[^>]*>[\s\S]*?<a href="([^"]+)/)?.[1]?.split('?')[0];
    if (!url?.startsWith('https://upload.wikimedia.org/')) throw Error('Missing original: ' + id);
    const destination = path.join(directory, id + '.jpg');
    let data;
    if (fs.existsSync(destination)) data = fs.readFileSync(destination);
    else {
      const image = await fetch(url);
      if (!image.ok || !image.headers.get('content-type')?.startsWith('image/jpeg')) throw Error(`Invalid photo: ${id} ${image.status} ${url} ${image.headers.get('content-type')}`);
      data = Buffer.from(await image.arrayBuffer());
      fs.writeFileSync(destination, data);
    }
    records.push({ id, page, originalUrl: url, bundledBytes: data.length, sha256: createHash('sha256').update(data).digest('hex') });
    console.log(id, data.length);
  }
  fs.writeFileSync(path.join(directory, 'sources.json'), JSON.stringify(records, null, 2) + '\n');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
