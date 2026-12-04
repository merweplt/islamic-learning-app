import type { Devotion, DevotionType } from '@/types/devotions';
import { devotions } from '@/constants/devotions';

export const normalizeTurkish = (text: string) => text.toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').replace(/[’‘']/g, '').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
export function canPublish(item: Devotion): boolean {
  const repetition = item.recommendedRepetitions;
  return item.verificationStatus === 'verified' && item.publicationStatus === 'publishable'
    && item.license.text === 'permitted' && item.license.translation === 'permitted'
    && !!item.verifiedAt && Number.isFinite(Date.parse(item.verifiedAt))
    && [item.title, item.arabicText, item.transliteration, item.turkishMeaning,
      item.sourceReference, item.originalTextSourceUrl, item.translationSource,
      item.translator, item.transliterationSource, item.authenticitySource,
      item.license.termsUrl, item.license.note, item.attribution].every(value => !!value.trim())
    && (!repetition || (Number.isSafeInteger(repetition.count) && repetition.count > 0
      && !!repetition.context.trim() && !!repetition.sourceReference.trim()));
}
export const publishedDevotions = devotions.filter(canPublish);
export const findDevotion = (id?: string) => publishedDevotions.find(item => item.id === id);
export function searchDevotions({ type, category, query = '', favorites }: { type?: DevotionType; category?: string; query?: string; favorites?: readonly string[] }, pool: readonly Devotion[] = publishedDevotions) {
  const terms = normalizeTurkish(query).split(' ').filter(Boolean);
  return pool.filter(canPublish).filter(item => (!type || item.type === type) && (!category || item.categories.includes(category))
    && (!favorites || favorites.includes('devotion:' + item.id))
    && terms.every(term => normalizeTurkish([item.title, item.transliteration, item.turkishMeaning, item.description, ...item.tags].join(' ')).includes(term)));
}
export function devotionDateKey(date: Date) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}
export function dailyDevotion(type: DevotionType, date = new Date(), pool: readonly Devotion[] = publishedDevotions): Devotion | null {
  const items = pool.filter(item => item.type === type && canPublish(item)).slice().sort((a, b) => a.id.localeCompare(b.id));
  if (!items.length) return null;
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const value = (part: string) => Number(parts.find(p => p.type === part)?.value);
  const day = Math.floor(Date.UTC(value('year'), value('month') - 1, value('day')) / 86400000);
  return items[((day % items.length) + items.length) % items.length];
}
export const devotionMoods = [
  { title: 'Şükretmek istiyorum', tags: ['sukur'] },
  { title: 'Sabra ihtiyacım var', tags: ['sabir', 'sikinti'] },
  { title: 'İçim sıkılıyor', tags: ['sikinti', 'huzur'] },
  { title: 'Endişeliyim', tags: ['endise'] },
  { title: 'Af dilemek istiyorum', tags: ['af', 'tovbe'] },
  { title: 'Ailem için dua etmek istiyorum', tags: ['aile'] },
  { title: 'Bir konuda hayır diliyorum', tags: ['hayir', 'hidayet'] },
  { title: 'Huzur arıyorum', tags: ['huzur'] },
  { title: 'Kendimi yalnız hissediyorum', tags: ['yalnizlik'] },
  { title: 'İlim ve başarı için dua etmek istiyorum', tags: ['ilim', 'basari'] },
] as const;
const moodWords: Record<string, string[]> = {
  sukur: ['sukur', 'sukret', 'tesekkur', 'minnet', 'hamd'],
  sabir: ['sabir', 'sabret', 'dayan', 'tahammul'],
  sikinti: ['sikinti', 'sikili', 'sikiliyor', 'uzgun', 'uzuntu', 'keder', 'derdim', 'borc'],
  endise: ['endise', 'kaygi', 'korku', 'korkuy', 'tedirgin'],
  af: ['affet', 'af dile', 'affedil', 'bagislan', 'tovbe', 'gunah', 'pisman'],
  aile: ['aile', 'annem', 'babam', 'cocug', 'sevdik', 'esim'],
  hidayet: ['hidayet', 'dogru yol', 'hayir dile', 'karar'],
  huzur: ['huzur', 'sakin', 'rahatla'],
  yalnizlik: ['yalniz', 'kimsesiz'],
  ilim: ['ilim', 'bilgi', 'ogren', 'ders', 'sinav', 'basari'],
  sifa: ['sifa', 'hasta', 'hastay', 'iyiles'],
  rizik: ['rizik', 'bereket', 'gecim'],
};
export type DevotionGuideResult = { tags: string[]; items: Devotion[]; engine: 'local-archive'; };
export interface DevotionGuideService { recommend(message: string, tags?: readonly string[]): Promise<DevotionGuideResult>; }
export function matchDevotions(message: string, selectedTags: readonly string[] = [], pool: readonly Devotion[] = publishedDevotions): DevotionGuideResult {
  const input = normalizeTurkish(message).slice(0, 500);
  const tags = [...new Set([...selectedTags, ...Object.entries(moodWords).filter(([, words]) => words.some(word => input.includes(word))).map(([tag]) => tag)])];
  const items = pool.filter(canPublish).map(item => ({ item, score: item.tags.filter(tag => tags.includes(tag)).length }))
    .filter(result => result.score > 0).sort((a, b) => b.score - a.score || a.item.id.localeCompare(b.item.id)).slice(0, 6).map(result => result.item);
  return { tags, items, engine: 'local-archive' };
}
// No messages are written to storage or sent to a remote service.
export const localDevotionGuide: DevotionGuideService = { async recommend(message, tags) { return matchDevotions(message, tags); } };
