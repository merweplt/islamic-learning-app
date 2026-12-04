import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { useFocusEffect, usePathname } from 'expo-router';
import { isContentEvent, isUsageEvent } from '@/types/analytics';
import { analytics, isAnalyticsPilotEnabled } from '@/services/app-analytics';
import { completeContent } from './use-learning';

const categories: Readonly<Record<string, string>> = {
  gunum: 'home', kutuphane: 'library', yolculugum: 'journey', kuran: 'quran',
  oku: 'quran_read', okuyucu: 'quran_listen', ogren: 'learning', elifba: 'elifba',
  tecvid: 'tajwid', ahlak: 'ethics', siyer: 'siyer', kissalar: 'stories', dualar: 'devotions',
  isimler: 'names', araclar: 'tools', vakitler: 'prayer_times', kible: 'qibla',
};

function usePilotConsent() {
  const { enabled } = useSyncExternalStore(analytics.subscribe, analytics.getSnapshot, analytics.getServerSnapshot);
  return enabled && isAnalyticsPilotEnabled();
}

export function useAnalyticsPilot() {
  const allowed = usePilotConsent();
  const pathname = usePathname();
  const activeDay = useRef('');
  const lastPath = useRef('');
  useEffect(() => {
    if (!allowed) {
      activeDay.current = '';
      lastPath.current = '';
      return;
    }
    const flush = () => {
      if (document.visibilityState !== 'visible') return;
      const day = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Istanbul' }).format(new Date());
      if (activeDay.current !== day) {
        activeDay.current = day;
        void analytics.recordUsage({ name: 'app_active' }).then(saved => {
          if (!saved && activeDay.current === day) activeDay.current = '';
          return analytics.flush();
        });
      } else {
        void analytics.flush();
      }
    };
    flush();
    const timer = setInterval(flush, 15_000);
    window.addEventListener('online', flush);
    document.addEventListener('visibilitychange', flush);
    return () => {
      clearInterval(timer);
      window.removeEventListener('online', flush);
      document.removeEventListener('visibilitychange', flush);
    };
  }, [allowed]);

  useEffect(() => {
    if (!allowed || lastPath.current === pathname) return;
    lastPath.current = pathname;
    const route = pathname.split('/')[1];
    const event = { name: 'screen_view', screen: categories[route] };
    if (isUsageEvent(event)) void analytics.recordUsage(event).then(() => analytics.flush());
  }, [allowed, pathname]);
}

export function usePilotSurah(surah: number | undefined) {
  const allowed = usePilotConsent();
  useFocusEffect(useCallback(() => {
    if (!allowed || surah === undefined) return;
    void analytics.recordContent({ name: 'surah_opened', surah }).then(() => analytics.flush());
  }, [allowed, surah]));
}

type LessonModule = 'course' | 'elifba' | 'tajwid' | 'ethics';

function recordLearningEvent(event: unknown) {
  if (isAnalyticsPilotEnabled() && analytics.getSnapshot().enabled && isContentEvent(event)) {
    void analytics.recordContent(event).then(saved => { if (saved) return analytics.flush(); });
  }
}

export function usePilotCourse(courseId: string | undefined) {
  const allowed = usePilotConsent();
  useFocusEffect(useCallback(() => {
    if (allowed && courseId) recordLearningEvent({ name: 'course_viewed', courseId });
  }, [allowed, courseId]));
}

export function usePilotLesson(module: LessonModule, lessonId: string | undefined, courseId?: string) {
  const allowed = usePilotConsent();
  const started = useRef(false);
  const eventFields = useCallback(() => ({ module, lessonId, ...(courseId ? { courseId } : {}) }), [module, lessonId, courseId]);
  useFocusEffect(useCallback(() => {
    if (!allowed || !lessonId) return;
    recordLearningEvent({ name: 'lesson_viewed', ...eventFields() });
    return () => { started.current = false; };
  }, [allowed, lessonId, eventFields]));

  return useCallback(() => {
    if (!allowed || !lessonId || started.current || !analytics.getSnapshot().enabled) return;
    started.current = true;
    recordLearningEvent({ name: 'lesson_started', ...eventFields() });
  }, [allowed, lessonId, eventFields]);
}

export async function completePilotLesson(key: string, module: LessonModule, lessonId: string, courseId?: string) {
  const consent = analytics.getSnapshot();
  const allowed = isAnalyticsPilotEnabled() && consent.enabled;
  const completed = await completeContent(key);
  if (completed && allowed && analytics.getSnapshot() === consent) {
    recordLearningEvent({ name: 'lesson_completed', module, lessonId, ...(courseId ? { courseId } : {}) });
  }
}
