import { dailyDevotion } from '@/services/devotions';
import { istanbulDay } from '@/services/prayer-times';
import { dailyNameIndex, nameDetails } from '@/constants/name-details';
import { getAyahPage, getBookPage } from '@/services/quran';

export type DiscoveryKind = 'verse' | 'dua' | 'name';
export function discoveryForDay(date = new Date()) {
  const day = istanbulDay(date);
  const ordinal = Math.floor(Date.parse(`${day}T12:00:00Z`) / 86400000);
  const phase = ((ordinal % 3) + 3) % 3;
  return { day, kind: (['verse', 'dua', 'name'] as const)[phase], phase, ordinal };
}
// Store references only; fetch complete texts from the existing Quran service.
const references = [{ surah: 94, ayah: 5 }, { surah: 94, ayah: 6 }, { surah: 112, ayah: 1 }, { surah: 103, ayah: 1 }] as const;
export function dailyVerseReference(date = new Date()) {
  const cycle = Math.floor(discoveryForDay(date).ordinal / 3);
  return references[((cycle % references.length) + references.length) % references.length];
}
export async function loadDailyVerse(date: Date, signal: AbortSignal) {
  const reference = dailyVerseReference(date);
  const page = await getAyahPage(reference.surah, reference.ayah, signal);
  const result = await getBookPage(page, signal);
  const verse = result.verses.find(item => item.surah === reference.surah && item.numberInSurah === reference.ayah);
  if (!verse) throw Error('Günün ayeti kaynakla eşleştirilemedi.');
  return { ...verse, page };
}
export const discoveryDua = (date: Date) => dailyDevotion('dua', date);
export const discoveryName = (date: Date) => nameDetails[dailyNameIndex(istanbulDay(date))];
