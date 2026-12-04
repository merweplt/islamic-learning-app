import { istanbulDay } from './prayer-times';
export function dailyContentIndex(date: Date, length: number) {
  if (!Number.isSafeInteger(length) || length < 1) throw Error('A daily pool must contain at least one item.');
  const ordinal = Math.floor(Date.parse(`${istanbulDay(date)}T12:00:00Z`) / 86400000);
  return ((ordinal % length) + length) % length;
}
