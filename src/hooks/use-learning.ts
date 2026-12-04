import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';
import { defaultReaderPreferences, type ReaderPreferences } from '@/constants/reader';
import { createLocalStore } from '@/services/local-store';
import { isDevotionPractice, type DevotionPractice } from '@/types/devotions';
import { addJourneyEvent, contentTarget, isJourneyFields, rememberJourney, type JourneyFields, type JourneyTarget } from '@/services/journey';

export type ReadingPosition = { surah: number; ayah: number; seconds: number; reciter: string; updatedAt: string };
export type JournalEntry = { id: string; text: string; context: string; createdAt: string };
export type LearningData = JourneyFields & {
  version: 1; city: string | null; prayerDistrict?: string | null; reader: ReaderPreferences; lastRead: ReadingPosition | null;
  lastBookRead?: { page: number; surah: number; ayah: number };
  lastReadingMode?: 'book' | 'verse';
  savedVerses: { surah: number; ayah: number }[]; savedContent: string[]; completedContent: string[];
  lastSiyer: string | null; completedNames: number[]; journal: JournalEntry[]; reminderId: string | null;
  devotions?: DevotionPractice;
};
const initial: LearningData = { version: 1, city: null, reader: defaultReaderPreferences, lastRead: null, savedVerses: [], savedContent: [], completedContent: [], lastSiyer: null, completedNames: [], journal: [], reminderId: null };
const validVerse = (v: { surah: number; ayah: number }) => Number.isInteger(v?.surah) && v.surah >= 1 && v.surah <= 114 && Number.isInteger(v.ayah) && v.ayah >= 1 && v.ayah <= 286;
export function isLearningData(value: unknown): value is LearningData {
  if (!value || typeof value !== 'object') return false;
  const d = value as LearningData;
  return d.version === 1 && (d.city === null || typeof d.city === 'string') && !!d.reader
    && (d.prayerDistrict === undefined || d.prayerDistrict === null || typeof d.prayerDistrict === 'string')
    && isJourneyFields(d)
    && (d.devotions === undefined || isDevotionPractice(d.devotions))
    && (d.lastBookRead === undefined || (validVerse(d.lastBookRead) && Number.isInteger(d.lastBookRead.page) && d.lastBookRead.page >= 1 && d.lastBookRead.page <= 604))
    && Number.isFinite(d.reader.fontSize) && d.reader.fontSize >= 22 && d.reader.fontSize <= 46
    && (d.reader.writingStyle === undefined || ['computer', 'classic'].includes(d.reader.writingStyle))
    && ['both', 'arabic', 'translation'].includes(d.reader.mode) && ['tr', 'en'].includes(d.reader.language)
    && Number.isInteger(d.reader.landscape) && d.reader.landscape >= 0 && d.reader.landscape < 4
    && typeof d.reader.autoLandscape === 'boolean' && typeof d.reader.repeat === 'boolean' && typeof d.reader.muted === 'boolean'
    && typeof d.reader.reciter === 'string' && [0.75, 1, 1.25, 1.5].includes(d.reader.rate)
    && (d.lastRead === null || (validVerse(d.lastRead) && Number.isFinite(d.lastRead.seconds) && d.lastRead.seconds >= 0 && typeof d.lastRead.reciter === 'string' && Number.isFinite(Date.parse(d.lastRead.updatedAt))))
    && Array.isArray(d.savedVerses) && d.savedVerses.every(validVerse)
    && [d.savedContent, d.completedContent].every(a => Array.isArray(a) && a.every(s => typeof s === 'string'))
    && (d.lastSiyer === null || typeof d.lastSiyer === 'string')
    && Array.isArray(d.completedNames) && d.completedNames.every(n => Number.isInteger(n) && n >= 1 && n <= 99)
    && Array.isArray(d.journal) && d.journal.every(n => typeof n.id === 'string' && typeof n.context === 'string' && typeof n.text === 'string' && n.text.trim().length > 0 && n.text.length <= 2000 && Number.isFinite(Date.parse(n.createdAt)))
    && (d.lastReadingMode === undefined || d.lastReadingMode === 'book' || d.lastReadingMode === 'verse')
    && (d.reminderId === null || typeof d.reminderId === 'string');
}
export const learningStore = createLocalStore(AsyncStorage, '@ayetiz/learning/v1', initial, isLearningData);
export function useLearning() {
  useEffect(() => { void learningStore.load(); }, []);
  return useSyncExternalStore(learningStore.subscribe, learningStore.getSnapshot, learningStore.getServerSnapshot);
}
export const updateReaderPreferences = (patch: Partial<ReaderPreferences>) => learningStore.update(d => ({ ...d, reader: { ...d.reader, ...patch } }));
export const saveReadingPosition = (lastRead: ReadingPosition) => learningStore.update(d => addJourneyEvent(rememberJourney({ ...d, lastRead, lastReadingMode: 'verse' as const }, { kind: 'verse', id: String(lastRead.surah), position: lastRead.ayah }), 'reading', { kind: 'verse', id: String(lastRead.surah), position: lastRead.ayah }));
export const saveBookPosition = (lastBookRead: NonNullable<LearningData['lastBookRead']>) => learningStore.update(d => addJourneyEvent(rememberJourney({ ...d, lastBookRead, lastReadingMode: 'book' as const }, { kind: 'book', id: String(lastBookRead.page), position: lastBookRead.ayah }), 'reading', { kind: 'book', id: String(lastBookRead.page), position: lastBookRead.ayah }));
export const toggleVerse = (surah: number, ayah: number) => learningStore.update(d => { const removing = d.savedVerses.some(v => v.surah === surah && v.ayah === ayah); const next = { ...d, savedVerses: removing ? d.savedVerses.filter(v => v.surah !== surah || v.ayah !== ayah) : [...d.savedVerses, { surah, ayah }] }; return removing ? next : addJourneyEvent(next, 'reading', { kind: 'verse', id: String(surah), position: ayah }); });
export const toggleContent = (key: string) => learningStore.update(d => { const removing = d.savedContent.includes(key); const next = { ...d, savedContent: removing ? d.savedContent.filter(k => k !== key) : [...d.savedContent, key] }; const target = contentTarget(key); return !removing && target && ['siyer', 'story', 'value'].includes(target.kind) ? addJourneyEvent(next, 'reading', target) : next; });
export async function completeContent(key: string) {
  let newlyCompleted = false;
  await learningStore.update(data => {
    if (data.completedContent.includes(key)) return data;
    newlyCompleted = true;
    const next = { ...data, completedContent: [...data.completedContent, key] };
    const target = contentTarget(key);
    return target ? addJourneyEvent(rememberJourney(next, target),
      ['siyer', 'story', 'value'].includes(target.kind) ? 'reading' : 'lesson', target) : next;
  });
  return newlyCompleted;
}
export const completeName = (number: number) => learningStore.update(d => d.completedNames.includes(number) ? d : addJourneyEvent({ ...d, completedNames: [...d.completedNames, number] }, 'name', { kind: 'name', id: String(number) }));
export const saveJourneyResume = (target: JourneyTarget) => learningStore.update(d => rememberJourney(d, target));
export const addJournalEntry = (text: string, context: string) => learningStore.update(d => ({ ...d, journal: [{ id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`, text: text.trim(), context, createdAt: new Date().toISOString() }, ...d.journal] }));
