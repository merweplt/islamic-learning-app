import { useAppTheme } from '@/hooks/use-theme';
import { MotionPressable as Pressable } from './main-screen-motion';
import { AppText as Text } from '@/components/app-text';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { useClock } from '@/hooks/use-prayer-times';
import { useHydrated } from '@/hooks/use-hydrated';
import { useQuranFonts } from '@/hooks/use-quran-fonts';
import { useTodayCopy } from '@/hooks/use-today-copy';
import { discoveryForDay, discoveryDua, discoveryName, loadDailyVerse } from '@/services/daily-discovery';
import { readerSurahs } from '@/constants/reader';
import { DesignIcon } from './design-ui';
import { useTodayStyles } from './today-ui';

export default function DailyDiscoveryCard() {
  const s = useTodayStyles();
  const { colors: t } = useAppTheme();
  const now = useClock(30000); const hydrated = useHydrated(); const { copy, language } = useTodayCopy();
  const { day, kind, phase } = discoveryForDay(new Date(now));
  const [fontsLoaded] = useQuranFonts();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ day: string; verse: Awaited<ReturnType<typeof loadDailyVerse>> | null; error: boolean }>({ day: '', verse: null, error: false });
  useEffect(() => {
    if (kind !== 'verse' || !hydrated) return;
    let active = true; const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), 20000);
    void loadDailyVerse(new Date(`${day}T12:00:00+03:00`), controller.signal).then(verse => { if (active) setResult({ day, verse, error: false }); }).catch(() => { if (active) setResult({ day, verse: null, error: true }); }).finally(() => clearTimeout(timer));
    return () => { active = false; controller.abort(); clearTimeout(timer); };
  }, [day, kind, hydrated, attempt]);
  const date = new Date(`${day}T12:00:00+03:00`);
  const dua = kind === 'dua' ? discoveryDua(date) : null;
  const name = kind === 'name' ? discoveryName(date) : null;
  const verse = kind === 'verse' && result.day === day ? result.verse : null;
  const error = kind === 'verse' && result.day === day && result.error;
  const arabic = dua?.arabicText ?? name?.arabic ?? verse?.arabic;
  const meaning = dua?.turkishMeaning ?? name?.meaning ?? verse?.meal;
  const reference = dua?.sourceReference ?? (name ? name.name : verse ? `${readerSurahs.find(item => item.number === verse.surah)?.title ?? verse.surah} ${verse.surah}:${verse.numberInSurah}` : '');
  const href: Href | null = dua ? { pathname: '/dualar/[id]', params: { id: dua.id } } : name ? { pathname: '/isimler', params: { isim: name.number } } : verse ? { pathname: '/okuyucu', params: { sure: verse.surah, ayet: verse.numberInSurah } } : null;
  if (!hydrated) return <View testID="daily-discovery" style={s.card}><Text style={s.eyebrow}>{copy.discovery}</Text><Text style={s.text}>{copy.pending}</Text></View>;
  return <Pressable testID="daily-discovery" accessibilityRole={href ? 'button' : undefined} accessibilityLabel={href ? `${copy[kind]} · ${copy.detail}` : undefined} onPress={() => { if (href) router.push(href); }} style={({ pressed }) => [s.card, { padding: 14, gap: 6 }, pressed && href ? { opacity: 0.75 } : undefined]}>
    <View style={s.row}><Text style={s.eyebrow}>{copy.discovery}</Text><Text style={s.source}>{phase + 1} / 3</Text></View>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><DesignIcon name={kind === 'verse' ? 'book' : kind === 'dua' ? 'hands' : 'sun'} size={26} color={t.primary} /><Text style={s.heading}>{copy[kind]}</Text></View>
    {!hydrated || (kind === 'verse' && !verse && !error) ? <View style={{ padding: 14, gap: 8 }}><ActivityIndicator color={t.primary} /><Text style={s.text}>{copy.pending}</Text></View> : arabic ? <>
      {fontsLoaded && <Text numberOfLines={1} style={{ fontFamily: 'ComputerQuran', fontSize: 27, lineHeight: 58, writingDirection: 'rtl', textAlign: 'center', color: t.text, paddingVertical: 2 }}>{arabic}</Text>}
      {language === 'en' && <Text style={s.source}>{copy.turkish}</Text>}
      <Text numberOfLines={2} style={[s.text, { textAlign: 'center' }]}>{meaning}</Text><Text numberOfLines={1} style={s.source}>{reference}</Text>
    </> : <Text style={s.text}>{error ? copy.unavailable : copy.noContent}</Text>}
    {error && <Pressable accessibilityRole="button" onPress={() => { setResult({ day: '', verse: null, error: false }); setAttempt(value => value + 1); }} style={s.discoveryLink}><Text style={s.text}>{copy.retry}</Text></Pressable>}
    {href && <View style={s.discoveryLink}><Text style={[s.text, { color: t.primary, flex: 1 }]}>{copy.detail}</Text><DesignIcon name="arrow" size={17} color={t.primary} /></View>}
  </Pressable>;
}
