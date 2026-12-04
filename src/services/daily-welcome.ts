import { dailyWelcomeMessages, type DailyWelcomeMessage } from '@/constants/daily-welcome-messages';

const DAY_MS = 86_400_000;
// A fixed civil date, not a timestamp in the device's current time zone.
export const WELCOME_EPOCH_DAY = Date.UTC(2026, 0, 1) / DAY_MS;

/** Map local calendar components to a UTC ordinal. Never divide elapsed local hours. */
export function localCalendarDay(date: Date): number {
  if (!Number.isFinite(date.getTime())) throw new RangeError('Invalid calendar date');
  const civil = new Date(0);
  civil.setUTCFullYear(date.getFullYear(), date.getMonth(), date.getDate());
  civil.setUTCHours(0, 0, 0, 0);
  return civil.getTime() / DAY_MS;
}

export function welcomeForDay(day: number, messages: readonly DailyWelcomeMessage[] = dailyWelcomeMessages): DailyWelcomeMessage {
  if (!Number.isInteger(day) || !messages.length) throw new RangeError('Invalid welcome calendar or empty message pool');
  const index = ((day - WELCOME_EPOCH_DAY) % messages.length + messages.length) % messages.length;
  return messages[index];
}
export function welcomeForDate(date: Date, messages: readonly DailyWelcomeMessage[] = dailyWelcomeMessages) {
  return welcomeForDay(localCalendarDay(date), messages);
}

export type LocalDayClock = {
  now(): Date;
  isActive(): boolean;
  setTimer(callback: () => void, delay: number): ReturnType<typeof setTimeout>;
  clearTimer(timer: ReturnType<typeof setTimeout>): void;
  subscribeActivity(callback: () => void): () => void;
};
// One timer while active. A low-frequency guard catches manual clock/time-zone
// changes too; the last interval before midnight ends at local midnight itself.
export const MAX_CALENDAR_CHECK_MS = 5 * 60_000;
export function watchLocalCalendarDay(onDay: (day: number) => void, clock: LocalDayClock) {
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let previous: number | undefined;
  const refresh = () => {
    if (timer !== undefined) { clock.clearTimer(timer); timer = undefined; }
    if (stopped || !clock.isActive()) return;
    const now = clock.now();
    const day = localCalendarDay(now);
    if (day !== previous) { previous = day; onDay(day); }
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const wait = Math.max(1, Math.min(MAX_CALENDAR_CHECK_MS, midnight.getTime() - now.getTime()));
    timer = clock.setTimer(refresh, wait);
  };
  const unsubscribe = clock.subscribeActivity(refresh);
  refresh();
  return () => { stopped = true; unsubscribe(); if (timer !== undefined) clock.clearTimer(timer); };
}
