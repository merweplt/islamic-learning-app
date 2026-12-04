const API = 'https://api.alquran.cloud/v1';
export type Surah = { number: number; name: string; englishName: string; numberOfAyahs: number };
export type Verse = { number: number; numberInSurah: number; arabic: string; meal: string; english?: string; audio: string };
export type Reciter = { id: string; title: string };
type Edition = { edition: { identifier: string }; ayahs: { number: number; numberInSurah: number; text: string; audio?: string }[] };

async function request(path: string, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(`${API}/${path}`, { signal });
  if (!response.ok) throw new Error('Kur’an servisine ulaşılamadı.');
  const result = await response.json();
  if (result.code !== 200 || !result.data) throw new Error('İçerik alınamadı.');
  return result.data;
}

export type BookVerse = { number: number; numberInSurah: number; surah: number; arabic: string; meal: string };
export type BookPage = { number: number; verses: BookVerse[] };
type PageEdition = { number: number; ayahs: { number: number; numberInSurah: number; text: string; page: number; surah: { number: number } }[] };
const pageCache = new Map<number, BookPage>();

export function mergeBookPage(page: number, arabic: PageEdition, translation: PageEdition): BookPage {
  if (!Number.isInteger(page) || page < 1 || page > 604 || arabic?.number !== page || translation?.number !== page
    || !Array.isArray(arabic.ayahs) || !arabic.ayahs.length || !Array.isArray(translation.ayahs) || arabic.ayahs.length !== translation.ayahs.length) throw new Error('Sayfa verisi doğrulanamadı.');
  const translations = new Map(translation.ayahs.map(ayah => [ayah.number, ayah]));
  const verses = arabic.ayahs.map((ayah, index) => {
    const meal = translations.get(ayah.number);
    if (!Number.isInteger(ayah.number) || (index > 0 && ayah.number !== arabic.ayahs[index - 1].number + 1)
      || !Number.isInteger(ayah.numberInSurah) || ayah.numberInSurah < 1 || !Number.isInteger(ayah.surah?.number) || ayah.surah.number < 1 || ayah.surah.number > 114
      || ayah.page !== page || typeof ayah.text !== 'string' || !ayah.text.trim()
      || meal?.page !== page || meal.surah?.number !== ayah.surah.number || meal.numberInSurah !== ayah.numberInSurah || typeof meal.text !== 'string' || !meal.text.trim()) throw new Error('Sayfadaki ayet ve meal eşleşmesi doğrulanamadı.');
    return { number: ayah.number, numberInSurah: ayah.numberInSurah, surah: ayah.surah.number, arabic: ayah.text, meal: meal.text };
  });
  return { number: page, verses };
}

export async function getBookPage(page: number, signal: AbortSignal): Promise<BookPage> {
  if (!Number.isInteger(page) || page < 1 || page > 604) throw new Error('Sayfa numarası 1–604 arasında olmalı.');
  const cached = pageCache.get(page);
  if (cached) return cached;
  const [arabic, translation] = await Promise.all([request(`page/${page}/quran-uthmani`, signal), request(`page/${page}/tr.diyanet`, signal)]);
  const result = mergeBookPage(page, arabic as PageEdition, translation as PageEdition);
  pageCache.set(page, result);
  if (pageCache.size > 8) pageCache.delete(pageCache.keys().next().value!);
  return result;
}

export async function getAyahPage(surah: number, ayah: number, signal: AbortSignal): Promise<number> {
  if (!Number.isInteger(surah) || surah < 1 || surah > 114 || !Number.isInteger(ayah) || ayah < 1 || ayah > 286) throw new Error('Geçersiz ayet.');
  const result = await request(`ayah/${surah}:${ayah}/quran-uthmani`, signal) as { page: number; surah: { number: number }; numberInSurah: number };
  if (result.surah?.number !== surah || result.numberInSurah !== ayah || !Number.isInteger(result.page) || result.page < 1 || result.page > 604) throw new Error('Ayetin sayfası doğrulanamadı.');
  return result.page;
}

export async function getSurahs(signal: AbortSignal): Promise<Surah[]> {
  const data = await request('surah', signal) as Surah[];
  if (!Array.isArray(data) || data.length !== 114 || data.some((s, i) => s.number !== i + 1 || !s.name || !s.englishName || !Number.isInteger(s.numberOfAyahs))) {
    throw new Error('Sure listesi doğrulanamadı.');
  }
  return data;
}

// Join by the global ayah ID, never by an edition's array position.
export function mergeEditions(data: unknown, reciter = 'ar.alafasy'): Verse[] {
  if (!Array.isArray(data)) throw new Error('Ayet verisi doğrulanamadı.');
  const editions = data as Edition[];
  const arabic = editions.find(e => e.edition?.identifier === 'quran-uthmani');
  const meal = editions.find(e => e.edition?.identifier === 'tr.diyanet');
  const audio = editions.find(e => e.edition?.identifier === reciter);
  const english = editions.find(e => e.edition?.identifier === 'en.pickthall');
  if (!arabic?.ayahs?.length || !Array.isArray(meal?.ayahs) || !Array.isArray(audio?.ayahs)) throw new Error('Arapça metin, meal veya ses eksik.');
  const translations = new Map(meal.ayahs.map(a => [a.number, a]));
  const recordings = new Map(audio.ayahs.map(a => [a.number, a]));
  return arabic.ayahs.map((a, index) => {
    const translation = translations.get(a.number);
    const recording = recordings.get(a.number);
    if (!Number.isInteger(a.number) || a.numberInSurah !== index + 1 || typeof a.text !== 'string' || !a.text.trim()
      || translation?.numberInSurah !== a.numberInSurah || typeof translation.text !== 'string' || !translation.text.trim()
      || recording?.numberInSurah !== a.numberInSurah || typeof recording.audio !== 'string' || !recording.audio.startsWith('https://')) {
      throw new Error('Ayet, meal ve ses eşleşmesi doğrulanamadı.');
    }
    const en = english?.ayahs.find(e => e.number === a.number);
    if (english && (!en?.text || en.numberInSurah !== a.numberInSurah)) throw new Error('İngilizce çeviri eşleşmesi doğrulanamadı.');
    return { number: a.number, numberInSurah: a.numberInSurah, arabic: a.text, meal: translation.text, english: en?.text, audio: recording.audio };
  });
}

export async function getVerses(surah: Surah, signal: AbortSignal, reciter = 'ar.alafasy'): Promise<Verse[]> {
  if (!/^ar\.[a-z]+$/.test(reciter)) throw new Error('Geçersiz kâri.');
  const verses = mergeEditions(await request(`surah/${surah.number}/editions/quran-uthmani,tr.diyanet,en.pickthall,${reciter}`, signal), reciter);
  if (verses.length !== surah.numberOfAyahs) throw new Error('Surenin bütün ayetleri yüklenemedi.');
  return verses;
}

export async function getAvailableReciters(signal: AbortSignal): Promise<Reciter[]> {
  const data = await request('edition?format=audio&language=ar&type=versebyverse', signal) as { identifier: string; englishName: string }[];
  if (!Array.isArray(data)) throw new Error('Kâri listesi alınamadı.');
  const candidates = [
    { id: 'ar.alafasy', title: 'Mişârî Râşid el-Afâsî' },
    { id: 'ar.abdulbasit', title: 'Abdülbâsıt Abdüssamed' },
    { id: 'ar.mahermuaiqly', title: 'Mâhir el-Muayklî' },
  ];
  return candidates.filter(candidate => data.some(d => d.identifier === candidate.id));
}
