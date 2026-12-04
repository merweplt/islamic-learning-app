export type DevotionType = 'dua' | 'zikir';
export type VerificationStatus = 'draft' | 'needs_review' | 'verified';
export type PublicationStatus = 'blocked' | 'license_pending' | 'publishable';
export type UsagePermission = 'permitted' | 'pending' | 'unavailable';
export type Devotion = {
  id: string; type: DevotionType; title: string;
  arabicText: string; transliteration: string; turkishMeaning: string; description: string;
  categories: string[]; tags: string[];
  sourceType: 'quran' | 'hadith'; sourceName: string; sourceReference: string;
  quranReference: { surah: number; ayah: number } | null;
  originalTextSourceUrl: string;
  translationSource: string; translator: string; translationSourceUrl: string | null;
  transliterationSource: string; authenticity: string; authenticitySource: string;
  recommendedRepetitions: { count: number; context: string; sourceReference: string } | null;
  audioUrl: string | null; translationAudioUrl: string | null; audioProvider: string | null;
  license: { text: UsagePermission; translation: UsagePermission; audio: UsagePermission; termsUrl: string; note: string };
  attribution: string; verificationStatus: VerificationStatus; verifiedAt: string | null;
  publicationStatus: PublicationStatus;
};
export type DevotionPractice = {
  lastContentId: string | null;
  counters: Record<string, { count: number; personalTarget: number | null }>;
  haptics: boolean;
};
export const initialDevotionPractice: DevotionPractice = { lastContentId: null, counters: {}, haptics: false };
export function isDevotionPractice(value: unknown): value is DevotionPractice {
  if (!value || typeof value !== 'object') return false;
  const d = value as DevotionPractice;
  return (d.lastContentId === null || (typeof d.lastContentId === 'string' && /^[a-z0-9-]{1,80}$/.test(d.lastContentId)))
    && typeof d.haptics === 'boolean' && !!d.counters && typeof d.counters === 'object' && !Array.isArray(d.counters)
    && Object.entries(d.counters).every(([id, item]) => /^[a-z0-9-]{1,80}$/.test(id) && !!item && Number.isSafeInteger(item.count) && item.count >= 0 && item.count <= 999999
      && (item.personalTarget === null || (Number.isSafeInteger(item.personalTarget) && item.personalTarget >= 1 && item.personalTarget <= 999999)));
}
