import { createThemedStyles, useAppTheme } from '@/hooks/use-theme';
import { MotionPressable as Pressable } from './main-screen-motion';
import { AppText as Text } from '@/components/app-text';
import { useEffect, useState } from 'react';
import { AppState, Platform, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useHydrated } from '@/hooks/use-hydrated';
import { useTodayCopy } from '@/hooks/use-today-copy';
import { libraryPhotos } from '@/constants/library-catalog';
import { dailyContentIndex } from '@/services/content-day';

// Original concise meaning summaries; never labelled as a verbatim translation.
export const sayings = [
  { tr: 'Sabır ve namazla yardım isteyin; Allah sabredenlerle beraberdir.', en: 'Seek help through patience and prayer; Allah is with those who are patient.', source: 'Bakara, 2/153', surah: 2, ayah: 153 },
  { tr: 'Güçlükle birlikte bir kolaylık vardır.', en: 'Alongside hardship, there is ease.', source: 'İnşirah, 94/5', surah: 94, ayah: 5 },
  { tr: 'Rabbim, ilmimi artır diye dua et.', en: 'Pray: My Lord, increase my knowledge.', source: 'Tâhâ, 20/114', surah: 20, ayah: 114 },
];
export function useDailyIndex(length: number) {
  const hydrated = useHydrated(); const [date, setDate] = useState(() => new Date());
  useEffect(() => { const update = () => setDate(new Date()); const timer = setInterval(update, 60000); const subscription = AppState.addEventListener('change', state => { if (state === 'active') update(); }); return () => { clearInterval(timer); subscription.remove(); }; }, []);
  return hydrated ? dailyContentIndex(date, length) : 0;
}
export function DailySaying() {
  const s = useScreenStyles();
  const { colors: t } = useAppTheme();
  const { language } = useTodayCopy(); const en = language === 'en'; const index = useDailyIndex(sayings.length); const item = sayings[index];
  return <Pressable testID="library-daily-saying" accessibilityRole="button" accessibilityLabel={`${en ? 'Daily reflection' : 'Günün sözü'} · ${item.source}`} onPress={() => router.push({ pathname: '/okuyucu', params: { sure: item.surah, ayet: item.ayah } })} style={s.card}>
    <Image source={libraryPhotos.lantern} contentFit="cover" style={s.image} accessible={false} /><LinearGradient colors={[t.surfaceLow, t.surfaceLow + 'e8', t.surfaceLow + '00']} locations={[0, 0.48, 1]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={StyleSheet.absoluteFill} />
    <View style={s.copy}><Text style={s.badge}>{en ? 'DAILY REFLECTION' : 'GÜNÜN SÖZÜ'}</Text><Text style={s.quote}>{en ? item.en : item.tr}</Text><Text style={s.source}>{item.source} · {en ? 'Meaning summary' : 'Anlam özeti'}</Text><View style={s.dots}>{sayings.map((_, n) => <View key={n} style={[s.dot, n === index && { backgroundColor: t.primary }]} />)}</View></View>
  </Pressable>;
}
const useScreenStyles = createThemedStyles(t => StyleSheet.create({ card: { minHeight: 130, borderRadius: 15, overflow: 'hidden', backgroundColor: t.surfaceHigh }, image: { position: 'absolute', right: 0, top: 0, bottom: 0, width: '65%' }, copy: { width: '76%', padding: 15, gap: 6 }, badge: { alignSelf: 'flex-start', color: t.text, borderWidth: 1, borderColor: t.border, borderRadius: 13, paddingHorizontal: 9, paddingVertical: 4, fontSize: 10, lineHeight: 16, fontWeight: '600', letterSpacing: 0.6, backgroundColor: t.surface + '90' }, quote: { fontFamily: Platform.OS === 'android' ? 'serif' : 'Georgia', color: t.text, fontSize: 16, lineHeight: 24 }, source: { color: t.textMuted, fontSize: 11, lineHeight: 17 }, dots: { flexDirection: 'row', gap: 7, paddingTop: 4 }, dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: t.surfaceHigh } }));
