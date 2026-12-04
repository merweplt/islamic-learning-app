import { cityCoordinates } from '../constants/cities';
import locations from '../constants/prayer-locations.json';
export const cities = locations.map(p => p.name).sort((a, b) => a.localeCompare(b, 'tr'));
export function districtsFor(city: string) { return locations.find(p => p.name === city)?.districts ?? []; }
export function prayerCoordinates(city: string, district?: string | null) {
  const province = locations.find(p => p.name === city);
  if (!province) throw new Error('Geçerli bir il seç.');
  if (district) { const selected = province.districts.find(d => d.name === district); if (!selected) throw new Error('İlçe seçilen ile ait değil.'); return selected; }
  return cityCoordinates[city] ?? province;
}
export const prayerLabels = { Fajr: 'İmsak', Sunrise: 'Güneş', Dhuhr: 'Öğle', Asr: 'İkindi', Maghrib: 'Akşam', Isha: 'Yatsı' } as const;
export type Prayer = { key: keyof typeof prayerLabels; label: string; at: number; time: string };
export type PrayerSchedule = { city: string; day: string; today: Prayer[]; tomorrow: Prayer[]; latitude: number; longitude: number };
export const istanbulDay = (date = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
export const nextDay = (day: string) => new Date(Date.parse(`${day}T12:00:00+03:00`) + 86400000).toISOString().slice(0, 10);
export function nextPrayer(schedule: PrayerSchedule, now: number) { return [...schedule.today, ...schedule.tomorrow].find(p => p.key !== 'Sunrise' && p.at > now) ?? null; }
export function qiblaBearing(latitude: number, longitude: number) {
  const rad = Math.PI / 180; const lat = latitude * rad; const target = 21.4225 * rad; const delta = (39.8262 - longitude) * rad;
  return (Math.atan2(Math.sin(delta), Math.cos(lat) * Math.tan(target) - Math.sin(lat) * Math.cos(delta)) / rad + 360) % 360;
}
export function parsePrayerDay(data: unknown, day: string): { prayers: Prayer[]; latitude: number; longitude: number } {
  const d = data as { timings: Record<string, string>; meta: { latitude: number; longitude: number; method: { id: number }; timezone: string } };
  if (!d?.timings || d.meta?.method?.id !== 13 || d.meta.timezone !== 'Europe/Istanbul' || !Number.isFinite(d.meta.latitude) || !Number.isFinite(d.meta.longitude)
    || d.meta.latitude < 35.5 || d.meta.latitude > 42.5 || d.meta.longitude < 25.5 || d.meta.longitude > 45) throw new Error('Vakit kaynağı veya konumu doğrulanamadı.');
  const prayers = Object.entries(prayerLabels).map(([key, label]) => {
    const iso = d.timings[key];
    if (typeof iso !== 'string' || !iso.startsWith(`${day}T`) || !iso.endsWith('+03:00') || !Number.isFinite(Date.parse(iso))) throw new Error('Vakit tarihi doğrulanamadı.');
    return { key: key as keyof typeof prayerLabels, label, at: Date.parse(iso), time: iso.slice(11, 16) };
  });
  if (prayers.some((p, i) => i > 0 && p.at <= prayers[i - 1].at)) throw new Error('Vakit sıralaması doğrulanamadı.');
  return { prayers, latitude: d.meta.latitude, longitude: d.meta.longitude };
}
const cache = new Map<string, PrayerSchedule>();
export async function getPrayerSchedule(city: string, day: string, signal: AbortSignal, district?: string | null): Promise<PrayerSchedule> {
  if (!cities.includes(city)) throw new Error('Geçerli bir şehir seç.');
  const coordinates = prayerCoordinates(city, district);
  const cacheKey = `${city}:${district ?? ''}:${day}`; const saved = cache.get(cacheKey); if (saved) return saved;
  const request = async (date: string) => {
    const response = await fetch(`https://api.aladhan.com/v1/timings/${date.split('-').reverse().join('-')}?latitude=${coordinates.latitude}&longitude=${coordinates.longitude}&method=13&iso8601=true&timezonestring=Europe%2FIstanbul`, { signal });
    if (!response.ok) throw new Error('Vakit servisine ulaşılamadı.');
    const json = await response.json(); if (json.code !== 200) throw new Error('Vakitler alınamadı.');
    const parsed = parsePrayerDay(json.data, date);
    if (Math.abs(parsed.latitude - coordinates.latitude) > 0.02 || Math.abs(parsed.longitude - coordinates.longitude) > 0.02) throw new Error('Vakit yanıtının konumu seçilen konumla eşleşmiyor.');
    return parsed;
  };
  const [today, tomorrow] = await Promise.all([request(day), request(nextDay(day))]);
  const result = { city, day, today: today.prayers, tomorrow: tomorrow.prayers, latitude: today.latitude, longitude: today.longitude };
  cache.set(cacheKey, result); return result;
}
