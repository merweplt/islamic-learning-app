import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { watchLocalCalendarDay, welcomeForDay } from '@/services/daily-welcome';

export function useDailyWelcome(language: 'tr' | 'en') {
  // No server-time choice: SSR and the first hydration frame agree. Selection is
  // made only after mounting, using the device's local calendar and existing language.
  const [day, setDay] = useState<number | null>(null);
  useEffect(() => watchLocalCalendarDay(setDay, {
    now: () => new Date(),
    isActive: () => Platform.OS === 'web' && typeof document !== 'undefined'
      ? document.visibilityState !== 'hidden'
      : AppState.currentState !== 'background' && AppState.currentState !== 'inactive',
    setTimer: (callback, delay) => setTimeout(callback, delay),
    clearTimer: timer => clearTimeout(timer),
    subscribeActivity: refresh => {
      const sub = AppState.addEventListener('change', refresh);
      if (Platform.OS !== 'web' || typeof window === 'undefined') return () => sub.remove();
      document.addEventListener('visibilitychange', refresh);
      window.addEventListener('focus', refresh);
      window.addEventListener('pageshow', refresh);
      return () => {
        sub.remove();
        document.removeEventListener('visibilitychange', refresh);
        window.removeEventListener('focus', refresh);
        window.removeEventListener('pageshow', refresh);
      };
    },
  }), []);
  const message = day === null ? null : welcomeForDay(day);
  return { id: message?.id, text: message?.[language] ?? '' };
}
