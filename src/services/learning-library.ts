/* eslint-disable @typescript-eslint/no-require-imports -- Metro static requires defer the large offline course modules until a guide is opened. */
import type { LearningCourse, LearningUnit } from '@/types/learning-content';
import { learningCourseCatalog } from '@/constants/learning-course-catalog';
// Keep long texts out of the initial execution path of the main library screen.
export function getLearningCourse(id: string): LearningCourse | undefined {
  if (!learningCourseCatalog.some(item => item.id === id)) return undefined;
  const pool: LearningCourse[] = ['giris','namaz','abdest','hadis'].includes(id)
    ? require('@/constants/beginner-curriculum').beginnerCurriculum
    : ['dua-zikir','esma','elifba-rehber','tecvid-rehber'].includes(id)
      ? require('@/constants/devotion-curriculum').devotionCurriculum
      : require('@/constants/expanded-readings').enrichmentCourses;
  return pool?.find(course => course.id === id);
}
export function learningUnitWords(unit: LearningUnit, lang: 'tr' | 'en' = 'tr') { return unit.sections.flatMap(section => section.paragraphs.map(p => p[lang])).join(' ').trim().split(/\s+/).filter(Boolean).length; }
export function learningUnitMinutes(unit: LearningUnit, lang: 'tr' | 'en' = 'tr') { return Math.max(2, Math.ceil(learningUnitWords(unit, lang) / 170)); }
export const learningUnitKey = (courseId: string, unitId: string) => `course:${courseId}:${unitId}`;
export function courseProgress(course: LearningCourse, completed: readonly string[]) { return course.units.filter(unit => completed.includes(learningUnitKey(course.id, unit.id))).length; }
export function learningTargetId(courseId: string, unitId: string) { return `${courseId}--${unitId}`; }
export function splitLearningTarget(id: string) { const index = id.indexOf('--'); return index < 1 ? null : { courseId: id.slice(0,index), unitId: id.slice(index+2) }; }
