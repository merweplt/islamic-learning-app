import { getLearningCourse, splitLearningTarget } from './learning-library';
import type { Href } from 'expo-router';
import type { LearningData } from '@/hooks/use-learning';
import type { GratitudeNote } from '@/hooks/use-gratitude-notes';
import { beginnerLessons, tajwidLessons } from '@/constants/learning-lessons';
import { ethicsLessons } from '@/constants/ethics-lessons';
import { siyerChapters } from '@/constants/siyer';
import { storyReadings, valueReadings } from '@/constants/library-content';
import { surahTitles } from '@/constants/surah-titles';
import surahs from '@/constants/surah-metadata.json';
import { contentTarget, datedJourneyEvents, type JourneyTarget } from './journey';
export type JourneyDestination = { title: string; detail: string; href: Href; progress?: number; image: 'quran' | 'mosque' | 'nature' };
export function journeyDestination(target: JourneyTarget, en: boolean): JourneyDestination | null {
  const lang = en ? 'en' : 'tr'; const number = Number(target.id);
  if (target.kind === 'course') { const parts=splitLearningTarget(target.id); const course=parts && getLearningCourse(parts.courseId); const unit=course && course.units.find(item=>item.id===parts!.unitId); if(course && unit)return {title:course.title[lang],detail:unit.title[lang],href:{pathname:'/ogren/[id]',params:{id:course.id,unite:unit.id}},image:course.id==='ahlak'||course.id==='aile'?'nature':'mosque'}; return null; }
  if (target.kind === 'verse') {
    const surah = surahs.find(s => s.number === number); const ayah = target.position || 1;
    if (!surah || ayah > surah.numberOfAyahs) return null;
    return { title: en ? 'Qur’an · ' + surah.englishName : 'Kur’an-ı Kerim', detail: `${en ? surah.englishName : surahTitles[number - 1]} · ${en ? 'Verse' : 'Ayet'} ${ayah}`, href: { pathname: '/okuyucu', params: { sure: number, ayet: ayah, devam: '1' } }, progress: ayah / surah.numberOfAyahs, image: 'quran' };
  }
  if (target.kind === 'book' && Number.isInteger(number) && number >= 1 && number <= 604) return { title: en ? 'Mushaf Reading' : 'Mushaf Okumam', detail: `${en ? 'Page' : 'Sayfa'} ${number} / 604`, href: { pathname: '/oku', params: { sayfa: number } }, progress: number / 604, image: 'quran' };
  if (target.kind === 'siyer' || target.kind === 'story' || target.kind === 'value') {
    const pool = target.kind === 'siyer' ? siyerChapters : target.kind === 'story' ? storyReadings : valueReadings;
    const chapter = pool.find(item => item.id === target.id); if (!chapter) return null;
    return { title: target.kind === 'siyer' ? (en ? 'The Prophet’s Life' : 'Peygamberimizin Hayatı') : target.kind === 'story' ? (en ? 'Stories of the Prophets' : 'Peygamber Kıssaları') : (en ? 'Ethics and Life' : 'Ahlak ve Yaşam'), detail: en ? `${en ? 'Chapter' : 'Bölüm'} ${pool.indexOf(chapter) + 1}` : chapter.title, href: { pathname: target.kind === 'siyer' ? '/siyer' : target.kind === 'story' ? '/kissalar' : '/ahlak', params: { bolum: target.id } }, image: 'mosque' };
  }
  if (target.kind === 'tajwid') { const lesson = tajwidLessons.find(item => item.id === target.id); if (lesson) return { title: en ? 'Tajwid' : 'Tecvid', detail: lesson.title[lang], href: { pathname: '/tecvid', params: { bolum: target.id } }, image: 'quran' }; }
  if (target.kind === 'ethics') { const lesson = ethicsLessons.find(item => item.id === target.id); if (lesson) return { title: en ? 'Islamic Ethics' : 'İslam Ahlakı', detail: lesson.title[lang], href: { pathname: '/ahlak', params: { bolum: target.id, uygulama: '1' } }, image: 'nature' }; }
  if (target.kind === 'beginner') { const lesson = beginnerLessons[target.id as keyof typeof beginnerLessons]; if (lesson) return { title: lesson.title[lang], detail: en ? 'Learning step by step' : 'Adım adım öğreniyorum', href: { pathname: '/ogren/[id]', params: { id: target.id } }, image: 'mosque' }; }
  if (target.kind === 'elifba' && ['harfler', 'harekeler', 'alistirma'].includes(target.id)) return { title: en ? 'Arabic Alphabet' : 'Elif Bâ', detail: ({ harfler: en ? 'Letters' : 'Harfler', harekeler: en ? 'Vowels' : 'Harekeler', alistirma: en ? 'Practice' : 'Alıştırma' })[target.id] || '', href: { pathname: '/elifba', params: { bolum: target.id } }, image: 'quran' };
  if (target.kind === 'name' && Number.isInteger(number) && number >= 1 && number <= 99) return { title: en ? 'A Name Explored' : 'Bir İsim Keşfettin', detail: `${en ? 'Name' : 'İsim'} ${number}`, href: { pathname: '/isimler', params: { isim: number } }, image: 'nature' };
  return null;
}
export function latestJourney(data: LearningData, en: boolean) {
  if (data.journeyResume) { const resolved = journeyDestination(data.journeyResume, en); if (resolved) return resolved; }
  if (data.lastBookRead && data.lastReadingMode !== 'verse') return journeyDestination({ kind: 'book', id: String(data.lastBookRead.page) }, en);
  if (data.lastRead) return journeyDestination({ kind: 'verse', id: String(data.lastRead.surah), position: data.lastRead.ayah }, en);
  if (data.lastSiyer) { const resolved = journeyDestination({ kind: 'siyer', id: data.lastSiyer }, en); if (resolved) return resolved; }
  for (const key of [...data.completedContent].reverse()) { const target = contentTarget(key); const resolved = target && journeyDestination(target, en); if (resolved) return resolved; }
  return null;
}
export type JourneyActivity = { id: string; title: string; at: string; href: Href; icon: 'book' | 'edit' | 'heart' | 'leaf' };
export function journeyActivities(data: LearningData, gratitude: readonly GratitudeNote[], en: boolean, now = new Date()): JourneyActivity[] {
  const activities: JourneyActivity[] = [];
  for (const event of datedJourneyEvents(data)) { const target = journeyDestination(event.target, en); if (target) activities.push({ id: event.id, title: `${target.title} · ${event.kind === 'reading' ? (en ? 'reading saved' : 'okuma kaydedildi') : event.kind === 'lesson' ? (en ? 'lesson completed' : 'ders tamamlandı') : (en ? 'explored' : 'keşfedildi')}`, at: event.at, href: target.href, icon: event.kind === 'name' ? 'leaf' : 'book' }); }
  for (const note of data.journal) activities.push({ id: `note:${note.id}`, title: en ? 'A reflection saved' : 'Bir tefekkür notu kaydedildi', at: note.createdAt, href: '/defter', icon: 'edit' });
  for (const note of gratitude) activities.push({ id: `gratitude:${note.id}`, title: en ? 'A gratitude note added' : 'Bir şükür notu eklendi', at: note.createdAt, href: '/sukur', icon: 'heart' });
  return [...new Map(activities.filter(item => Date.parse(item.at) <= +now).map(item => [item.id, item])).values()].sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || a.id.localeCompare(b.id));
}
export function activityTime(at: string, now: Date, en: boolean) {
  const minutes = Math.max(0, Math.floor((+now - Date.parse(at)) / 60000));
  if (minutes < 1) return en ? 'Just now' : 'Az önce';
  if (minutes < 10080) {
    const unit = minutes < 60 ? 'minute' : minutes < 1440 ? 'hour' : 'day';
    const count = Math.floor(minutes / (unit === 'minute' ? 1 : unit === 'hour' ? 60 : 1440));
    // Some Expo Go/Hermes runtimes do not provide RelativeTimeFormat.
    if (typeof Intl.RelativeTimeFormat === 'function') {
      return new Intl.RelativeTimeFormat(en ? 'en' : 'tr', { numeric: 'auto' }).format(-count, unit);
    }
    if (unit === 'day' && count === 1) return en ? 'yesterday' : 'dün';
    if (unit === 'day' && count === 2 && !en) return 'evvelsi gün';
    if (en) return `${count} ${unit}${count === 1 ? '' : 's'} ago`;
    return `${count} ${unit === 'minute' ? 'dakika' : unit === 'hour' ? 'saat' : 'gün'} önce`;
  }
  return new Intl.DateTimeFormat(en ? 'en-GB' : 'tr-TR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Istanbul' }).format(new Date(at));
}
