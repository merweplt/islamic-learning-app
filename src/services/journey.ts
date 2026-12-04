import { istanbulDay } from './prayer-times';
export type JourneyTarget = { kind: 'verse' | 'book' | 'siyer' | 'story' | 'value' | 'elifba' | 'tajwid' | 'ethics' | 'beginner' | 'name' | 'course'; id: string; position?: number };
export type JourneyEvent = { id: string; kind: 'reading' | 'lesson' | 'name'; target: JourneyTarget; at: string };
export type JourneyResume = JourneyTarget & { at: string };
export type JourneyFields = { journeyEvents?: JourneyEvent[]; journeyResume?: JourneyResume };
export function isJourneyTarget(value: unknown): value is JourneyTarget {
  const v = value as JourneyTarget;
  return !!v && ['verse', 'book', 'siyer', 'story', 'value', 'elifba', 'tajwid', 'ethics', 'beginner', 'name', 'course'].includes(v.kind) && typeof v.id === 'string' && /^[a-zA-Z0-9-]{1,100}$/.test(v.id) && (v.position === undefined || (Number.isInteger(v.position) && v.position > 0 && v.position <= 604));
}
export function isJourneyFields(value: JourneyFields) {
  return (value.journeyResume === undefined || (isJourneyTarget(value.journeyResume) && Number.isFinite(Date.parse(value.journeyResume.at)))) && (value.journeyEvents === undefined || (Array.isArray(value.journeyEvents) && value.journeyEvents.every(e => !!e && typeof e.id === 'string' && ['reading', 'lesson', 'name'].includes(e.kind) && isJourneyTarget(e.target) && Number.isFinite(Date.parse(e.at))) && new Set(value.journeyEvents.map(e => e.id)).size === value.journeyEvents.length));
}
export function rememberJourney<T extends JourneyFields>(data: T, target: JourneyTarget, date = new Date()): T {
  return { ...data, journeyResume: { ...target, at: date.toISOString() } };
}
// Reading positions are saved frequently by audio/book readers. Count each target
// once per Istanbul day, never once per playback tick or repeated tap.
export function addJourneyEvent<T extends JourneyFields>(data: T, kind: JourneyEvent['kind'], target: JourneyTarget, date = new Date()): T {
  const id = `${kind}:${target.kind}:${target.id}:${istanbulDay(date)}`;
  if (data.journeyEvents?.some(event => event.id === id)) return data;
  return { ...data, journeyEvents: [...(data.journeyEvents || []), { id, kind, target, at: date.toISOString() }] };
}
export function contentTarget(key: string): JourneyTarget | null {
  const [kind, id, unit] = key.split(':');
  const candidate = kind === 'course' && unit ? { kind, id: `${id}--${unit}` } : { kind, id };
  return isJourneyTarget(candidate) ? candidate : null;
}
export function monthKey(date: Date) { return istanbulDay(date).slice(0, 7); }
type DatedReader = { lastRead?: { surah: number; ayah: number; updatedAt: string } | null };
export function datedJourneyEvents(data: JourneyFields & DatedReader): JourneyEvent[] {
  const events = [...(data.journeyEvents || [])]; const last = data.lastRead;
  // Legacy verse positions already have a real date. Other legacy completions do not.
  if (last && Number.isFinite(Date.parse(last.updatedAt))) {
    const id = `reading:verse:${last.surah}:${istanbulDay(new Date(last.updatedAt))}`;
    if (!events.some(item => item.id === id)) events.push({ id, kind: 'reading', target: { kind: 'verse', id: String(last.surah), position: last.ayah }, at: last.updatedAt });
  }
  return events;
}
export function monthlyJourney(data: JourneyFields & DatedReader & { journal: { id: string; createdAt: string }[] }, gratitude: readonly { id: number; createdAt: string }[], date = new Date()) {
  const month = monthKey(date); const inMonth = (at: string) => Number.isFinite(Date.parse(at)) && monthKey(new Date(at)) === month && Date.parse(at) <= +date;
  const events = datedJourneyEvents(data).filter(e => inMonth(e.at));
  return { reading: new Set(events.filter(e => e.kind === 'reading').map(e => e.id)).size, lesson: new Set(events.filter(e => e.kind === 'lesson').map(e => e.id)).size, note: new Set(data.journal.filter(e => inMonth(e.createdAt)).map(e => e.id)).size, gratitude: new Set(gratitude.filter(e => inMonth(e.createdAt)).map(e => e.id)).size };
}
