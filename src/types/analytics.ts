import { ethicsLessons } from '../constants/ethics-lessons';
import { learningCourseCatalog, type CourseId } from '../constants/learning-course-catalog';
import { tajwidLessons } from '../constants/learning-lessons';
import { getLearningCourse } from '../services/learning-library';

export const screens = [
  'home', 'library', 'journey', 'quran', 'quran_read', 'quran_listen',
  'learning', 'elifba', 'tajwid', 'ethics', 'siyer', 'stories',
  'devotions', 'names', 'tools', 'prayer_times', 'qibla',
] as const;
export const features = ['quran_audio', 'mushaf_reader', 'prayer_times', 'qibla', 'devotion_counter'] as const;
export const errorCodes = ['quran_load_failed', 'audio_playback_failed', 'progress_write_failed'] as const;
export const elifbaLessons = ['harfler', 'harekeler', 'alistirma'] as const;

export type UsageEvent =
  | { name: 'app_active' }
  | { name: 'screen_view'; screen: typeof screens[number] }
  | { name: 'feature_used'; feature: typeof features[number] };

type LessonKey =
  | { module: 'course'; courseId: CourseId; lessonId: string }
  | { module: 'elifba' | 'tajwid' | 'ethics'; lessonId: string };

export type ContentEvent =
  | { name: 'surah_opened'; surah: number }
  | { name: 'course_viewed'; courseId: CourseId }
  | ({ name: 'lesson_viewed' | 'lesson_started' | 'lesson_completed' } & LessonKey);

export type DiagnosticEvent = { name: 'app_error'; code: typeof errorCodes[number] };

export type AnalyticsBatch =
  | { version: 1; stream: 'usage'; installationId: string; entries: AnalyticsEntry<UsageEvent>[] }
  | { version: 1; stream: 'content'; entries: AnalyticsEntry<ContentEvent>[] }
  | { version: 1; stream: 'diagnostics'; entries: AnalyticsEntry<DiagnosticEvent>[] };

export type AnalyticsEntry<Event> = { id: string; day: string; event: Event };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && Object.getPrototypeOf(value) === Object.prototype;
}

function hasOnly(value: Record<string, unknown>, ...keys: string[]) {
  return Reflect.ownKeys(value).length === keys.length && keys.every(key => {
    const property = Object.getOwnPropertyDescriptor(value, key);
    return property?.enumerable === true && 'value' in property;
  });
}

function isAllowed<T extends string>(value: unknown, allowed: readonly T[]): value is T {
  return typeof value === 'string' && allowed.some(item => item === value);
}

function isCourseId(value: unknown): value is CourseId {
  return learningCourseCatalog.some(course => course.id === value);
}

export function isUsageEvent(value: unknown): value is UsageEvent {
  if (!isRecord(value)) return false;
  switch (value.name) {
    case 'app_active': return hasOnly(value, 'name');
    case 'screen_view': return hasOnly(value, 'name', 'screen') && isAllowed(value.screen, screens);
    case 'feature_used': return hasOnly(value, 'name', 'feature') && isAllowed(value.feature, features);
    default: return false;
  }
}

export function isContentEvent(value: unknown): value is ContentEvent {
  if (!isRecord(value)) return false;
  switch (value.name) {
    case 'surah_opened':
      return hasOnly(value, 'name', 'surah') && typeof value.surah === 'number'
        && Number.isInteger(value.surah) && value.surah >= 1 && value.surah <= 114;
    case 'course_viewed':
      return hasOnly(value, 'name', 'courseId') && isCourseId(value.courseId);
    case 'lesson_viewed':
    case 'lesson_started':
    case 'lesson_completed': {
      const lessonId = value.lessonId;
      if (typeof lessonId !== 'string') return false;
      if (value.module === 'course') {
        return hasOnly(value, 'name', 'module', 'courseId', 'lessonId') && isCourseId(value.courseId)
          && getLearningCourse(value.courseId)?.units.some(unit => unit.id === lessonId) === true;
      }
      if (!hasOnly(value, 'name', 'module', 'lessonId')) return false;
      switch (value.module) {
        case 'elifba': return isAllowed(lessonId, elifbaLessons);
        case 'tajwid': return tajwidLessons.some(lesson => lesson.id === lessonId);
        case 'ethics': return ethicsLessons.some(lesson => lesson.id === lessonId);
        default: return false;
      }
    }
    default: return false;
  }
}

export function isDiagnosticEvent(value: unknown): value is DiagnosticEvent {
  return isRecord(value) && hasOnly(value, 'name', 'code') && value.name === 'app_error'
    && isAllowed(value.code, errorCodes);
}
