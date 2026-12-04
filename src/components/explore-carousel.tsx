import { createThemedStyles, useAppTheme } from '@/hooks/use-theme';
import { MotionPressable as Pressable } from './main-screen-motion';
import { AppText as Text } from '@/components/app-text';
import { Platform, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { dailyExplore } from '@/constants/daily-explore';
import { useTodayCopy } from '@/hooks/use-today-copy';
import { useDailyIndex } from './library-daily-saying';
import { DesignIcon } from './design-ui';
export default function ExploreCarousel() {
  const s = useScreenStyles();
  const { colors: t } = useAppTheme();
  const { language } = useTodayCopy(); const en = language === 'en'; const index = useDailyIndex(dailyExplore.length); const item = dailyExplore[index];
  return <View testID="explore-carousel" style={s.section}><Text accessibilityRole="header" style={s.heading}>{en ? 'What Shall We Explore Today?' : 'Bugün Ne Keşfedelim?'}</Text><Pressable testID={`explore-card-${item.id}`} accessibilityRole="button" accessibilityLabel={`${en ? item.en : item.title} · ${en ? 'Explore' : 'Keşfet'}`} onPress={() => router.push(item.href)} style={({ pressed }) => [s.card, pressed && { opacity: 0.8 }]}>
    <Image source={item.image} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="right center" accessible={false} /><LinearGradient colors={[t.primary, t.primary + 'ec', t.primary + '55', t.primary + '00']} locations={[0, 0.28, 0.68, 1]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={StyleSheet.absoluteFill} />
    <View style={s.copy}><Text style={s.eyebrow}>{en ? 'FEATURED' : 'ÖNE ÇIKAN'}</Text><Text style={s.title}>{en ? item.en : item.title}</Text><Text style={s.detail}>{en ? item.detailEn : item.detail}</Text><View style={s.button}><Text style={s.buttonText}>{en ? 'Explore' : 'Keşfet'}</Text><DesignIcon name="arrow" size={14} color={t.text} /></View></View>
  </Pressable><View accessible={false} style={s.dots}>{dailyExplore.map((entry, n) => <View key={entry.id} style={[s.dot, n === index && { backgroundColor: t.primary }]} />)}</View></View>;
}
const useScreenStyles = createThemedStyles(t => StyleSheet.create({ section: { gap: 8 }, heading: { fontFamily: Platform.OS === 'android' ? 'serif' : 'Georgia', color: t.text, fontSize: 20, lineHeight: 28, fontWeight: '600' }, card: { minHeight: 176, borderRadius: 16, overflow: 'hidden', backgroundColor: t.primary }, copy: { width: '65%', padding: 18, gap: 5 }, eyebrow: { fontSize: 10, lineHeight: 16, letterSpacing: 0.8, color: t.onPrimary }, title: { fontFamily: Platform.OS === 'android' ? 'serif' : 'Georgia', fontSize: 20, lineHeight: 27, fontWeight: '600', color: t.onPrimary }, detail: { color: t.onPrimary, fontSize: 12, lineHeight: 19 }, button: { flexDirection: 'row', alignItems: 'center', gap: 18, minHeight: 36, paddingHorizontal: 14, borderRadius: 20, backgroundColor: t.surface, alignSelf: 'flex-start', marginTop: 6 }, buttonText: { color: t.text, fontSize: 12 }, dots: { flexDirection: 'row', gap: 5, alignSelf: 'center' }, dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: t.surfaceHigh } }));