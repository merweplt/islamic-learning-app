// Refresh the provenance record; does not import third-party prose into the app.
const fs = require('node:fs');
const titles = ['Muhammed', 'Hatice bint Hüveylid', 'Hira Mağarası', 'Hicret', 'Akabe Biatları', 'Medine Sözleşmesi', 'Bedir Muharebesi', 'Uhud Muharebesi', 'Hendek Muharebesi', 'Hudeybiye Antlaşması', "Mekke'nin Fethi", 'Veda Haccı', 'Hüzün Senesi'];
async function main() {
  const existingTitles = fs.existsSync('docs/siyer-source-manifest.json') ? JSON.parse(fs.readFileSync('docs/siyer-source-manifest.json', 'utf8')).map(source => source.title) : [];
  const allTitles = [...new Set([...titles, ...existingTitles])];
  const query = new URLSearchParams({ action: 'query', format: 'json', prop: 'revisions', rvprop: 'ids|timestamp', redirects: '1', titles: allTitles.join('|') });
  const response = await fetch(`https://tr.wikipedia.org/w/api.php?${query}`, { headers: { 'User-Agent': 'AYETIZ-content-review/1.0' }, signal: AbortSignal.timeout(45000) });
  if (!response.ok) throw Error(`HTTP ${response.status}`);
  const result = await response.json();
  const pages = Object.values(result.query.pages);
  const manifest = [];
  for (const page of pages) {
    if ('missing' in page) { console.log(`MISSING ${page.title}`); continue; }
    const revision = page.revisions[0];
    manifest.push({ title: page.title, pageId: page.pageid, revision: revision.revid, timestamp: revision.timestamp, url: `https://tr.wikipedia.org/w/index.php?oldid=${revision.revid}`, history: `https://tr.wikipedia.org/w/index.php?title=${encodeURIComponent(page.title.replaceAll(' ', '_'))}&action=history`, license: 'CC BY-SA 4.0', retrieved: '2026-10-22' });
    console.log(`${page.title}: revision ${revision.revid}`);
  }
  fs.writeFileSync('docs/siyer-source-manifest.json', JSON.stringify(manifest, null, 2) + '\n');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
