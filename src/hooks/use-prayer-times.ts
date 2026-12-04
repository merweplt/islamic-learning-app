import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { getPrayerSchedule, istanbulDay, type PrayerSchedule } from '@/services/prayer-times';
import { useLearning } from './use-learning';
export function useClock(interval = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), interval); const subscription = AppState.addEventListener('change', state => { if (state === 'active') setNow(Date.now()); }); return () => { clearInterval(timer); subscription.remove(); }; }, [interval]);
  return now;
}
export function usePrayerTimes() {
  const { data: { city, prayerDistrict } } = useLearning(); const now = useClock(); const day = istanbulDay(new Date(now));
  const [result, setResult] = useState<{ key: string; schedule: PrayerSchedule | null; error: string }>({ key: '', schedule: null, error: '' });
  const [attempt, setAttempt] = useState(0); const key = `${city}:${prayerDistrict ?? ''}:${day}`;
  useEffect(() => {
    if (!city) return;
    let alive = true; const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), 20000);
    getPrayerSchedule(city, day, controller.signal, prayerDistrict).then(schedule => { if (alive) setResult({ key, schedule, error: '' }); }).catch(() => { if (alive) setResult({ key, schedule: null, error: 'Vakitler yüklenemedi. İnternet bağlantını kontrol edip yeniden dene.' }); }).finally(() => clearTimeout(timer));
    return () => { alive = false; controller.abort(); clearTimeout(timer); };
  }, [city, prayerDistrict, day, key, attempt]);
  return { city, district: prayerDistrict ?? null, locationLabel: prayerDistrict ? `${city} · ${prayerDistrict}` : city, now, day, schedule: result.key === key ? result.schedule : null, error: result.key === key ? result.error : '', retry: () => { setResult({ key: '', schedule: null, error: '' }); setAttempt(n => n + 1); } };
}
