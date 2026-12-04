import { discoveryNames } from './discovery-names';

// Reviewed against the linked Diyanet sources on 2026-10-09.
// The scenery and reflection prompts are authored interactions, not religious quotations.
export const mercyObjects = ['gate', 'fountain', 'book', 'bird', 'flower'] as const;
export type MercyObject = typeof mercyObjects[number];
export const mercySources = {
  quran: { title: 'Diyanet · Kur’an Yolu, Fâtiha 1, cilt 1, s. 58–59', url: 'https://kuran.diyanet.gov.tr/tefsir/F%C3%A2tiha-suresi/1/1-ayet-tefsiri' },
  hadith: { title: 'Diyanet · Hadislerle İslâm, cilt 3, s. 85', url: 'https://hadislerleislam.diyanet.gov.tr/sayfa.php?CILT=3&SAYFA=85' },
} as const;
export const mercyDetails = {
  gate: {
    title: 'Er-Rahmân', arabic: 'الرَّحْمٰنُ', label: 'İSİM VE OKUNUŞ',
    body: 'Türkçe okunuşu: Er-Rahmân. Bu isim Fâtiha suresinin besmelesinde yer alır.',
    source: mercySources.quran,
  },
  fountain: {
    title: 'Rahmeti bütün yaratılmışları kuşatan', label: 'ANLAMI',
    body: 'Er-Rahmân, bütün yaratılmışlara engin rahmet ve nimetler bahşeden Allah’ın ismidir. Diyanet’in açıklamasında bu rahmetin, varlığın hak etmiş olmasına bağlı olmadığı vurgulanır.',
    source: mercySources.quran,
  },
  book: {
    title: 'Merhameti hatırlatan kaynaklar', label: 'KAYNAK KİTABI',
    body: 'Kur’an Yolu tefsiri, Rahmân ismini Fâtiha’nın ilk ayetinde açıklar. Hadislerde de müminlerin birbirlerine şefkat göstermesi, bir bedenin organlarının birbirinin acısını paylaşmasına benzetilir.',
    reference: 'Hadis kaydı: Müslim, Birr, 66; Buhârî, Edeb, 27. Yukarıdaki metin kaynak özetidir, doğrudan hadis alıntısı değildir.',
    source: mercySources.hadith,
  },
  bird: {
    title: 'Küçük bir canlıya su', label: 'BİR DÜŞÜNME ANI',
    body: 'Kuşun su kabı doldu. Bugün çevrende hangi canlının ihtiyacını fark edebilirsin?',
  },
  flower: {
    title: 'Bir çiçeğe özen', label: 'BİR DÜŞÜNME ANI',
    body: 'Çiçeğin toprağı sulandı. Birine özen göstermek bugün senin için nasıl bir davranış olabilir?',
  },
} as const;
// 99 positions are a prototype journey layout, not a claim about a canonical ordering.
export const discoveryStops = discoveryNames.map((name, index) => ({
  name, number: index + 1, x: 50 + 28 * Math.sin(index * 0.8), y: 58 + index * 86,
}));
