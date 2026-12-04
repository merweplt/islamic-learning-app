import { expandedSiyer } from './siyer-readings';
import sourceManifest from '../../docs/siyer-source-manifest.json';

export const siyerLicenseUrl = 'https://creativecommons.org/licenses/by-sa/4.0/';
export const siyerSource = 'https://tr.wikipedia.org/w/index.php?oldid=38106196';
export const siyerChapters = expandedSiyer.map(chapter => {
  const references = chapter.sources.map(title => {
    const source = sourceManifest.find(item => item.title === title);
    if (!source) throw new Error('Missing siyer attribution: ' + title);
    return { title, url: source.url, history: source.history };
  });
  return { ...chapter, body: chapter.sections.map(section => section.title + '\n' + section.text).join('\n\n'), references, source: references[0].url, sourceTitle: 'Vikipedi: ' + references[0].title, licenseUrl: siyerLicenseUrl, attribution: 'Kaynak metinler: aşağıda belirtilen Vikipedi maddelerine katkıda bulunanlar. İSLAM uyarlaması: seçme, yeniden anlatma, kronolojik düzenleme ve açıklayıcı bölümler eklendi. Bu metin bir kaynak kitabın tam metni veya kelimesi kelimesine alıntı değildir. Uyarlanmış siyer metni CC BY-SA 4.0 ile sunulur. Düşünme soruları uygulama için hazırlanmıştır.' };
});
