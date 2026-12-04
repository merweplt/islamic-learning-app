import surahMetadata from './surah-metadata.json';
import { surahTitles } from './surah-titles';
import type { QuranWritingStyle } from './quran-fonts';

export const readerSurahs = surahMetadata.map(surah => ({ ...surah, title: surahTitles[surah.number - 1] }));
export const landscapes = [
  { id: 'forest', title: 'Orman', source: require('@/assets/images/reader/real/forest.jpg'), colors: ['#122e27', '#617963'] as const },
  { id: 'sunset', title: 'Gün batımı', source: require('@/assets/images/reader/real/sunset.jpg'), colors: ['#493c44', '#bf9065'] as const },
  { id: 'sea', title: 'Deniz', source: require('@/assets/images/reader/real/sea.jpg'), colors: ['#123e49', '#789ea1'] as const },
  { id: 'desert', title: 'Çöl', source: require('@/assets/images/reader/real/desert.jpg'), colors: ['#695241', '#c1a788'] as const },
];
export const reciterCandidates = [
  { id: 'ar.alafasy', title: 'Mişârî Râşid el-Afâsî' },
  { id: 'ar.abdulbasit', title: 'Abdülbâsıt Abdüssamed' },
  { id: 'ar.mahermuaiqly', title: 'Mâhir el-Muayklî' },
] as const;
export type ReaderPreferences = { writingStyle?: QuranWritingStyle; fontSize: number; mode: 'both' | 'arabic' | 'translation'; language: 'tr' | 'en'; landscape: number; autoLandscape: boolean; reciter: string; repeat: boolean; rate: number; muted: boolean };
export const defaultReaderPreferences: ReaderPreferences = { writingStyle: 'computer', fontSize: 30, mode: 'both', language: 'tr', landscape: 0, autoLandscape: true, reciter: 'ar.alafasy', repeat: false, rate: 1, muted: false };
