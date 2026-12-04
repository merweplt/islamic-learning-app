import { createThemedStyles, useAppTheme } from '@/hooks/use-theme';
import { MotionPressable as Pressable, JourneyProgressFill } from './main-screen-motion';
import { AppText as Text } from '@/components/app-text';
import { Platform, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { DesignIcon } from './design-ui';
import { sayings, useDailyIndex } from './library-daily-saying';
import { libraryPhotos } from '@/constants/library-catalog';
import { activityTime, type JourneyActivity, type JourneyDestination } from '@/services/journey-presentation';
export const journeySerif = Platform.OS === 'android' ? 'serif' : 'Georgia';
export function JourneyQuote({ en }: { en: boolean }) {
  const j = useJourneyStyles();
  const { colors: t } = useAppTheme();
  const index = useDailyIndex(sayings.length); const quote = sayings[index];
  return <Pressable testID="journey-quote" accessibilityRole="button" accessibilityLabel={`${en ? 'Verse meaning summary' : 'Ayet anlam özeti'} · ${quote.source}`} onPress={() => router.push({ pathname: '/okuyucu', params: { sure: quote.surah, ayet: quote.ayah } })} style={j.quote}>
    <Image source={libraryPhotos.medina} contentFit="cover" contentPosition="center" style={j.quotePhoto} accessible={false} /><LinearGradient colors={[t.surfaceLow, t.surfaceLow + 'f0', t.surfaceLow + '00']} locations={[0, 0.46, 1]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={StyleSheet.absoluteFill} />
    <View style={j.quoteCopy}><Text style={j.quoteText}>{en ? quote.en : quote.tr}</Text><Text style={j.quoteSource}>{en ? 'Verse · Meaning summary' : 'Ayet · Anlam özeti'}{ '\n' }{quote.source}</Text></View>
  </Pressable>;
}
export function JourneyContinue({ destination, en }: { destination: JourneyDestination | null; en: boolean }) {
  const j = useJourneyStyles();
  const { colors: t } = useAppTheme();
  return <Pressable testID="journey-continue" accessibilityRole="button" accessibilityLabel={en ? 'Continue where you left off' : 'Kaldığın yerden devam et'} onPress={() => router.push(destination?.href || { pathname: '/ogren/[id]', params: { id: 'giris' } })} style={({ pressed }) => [j.continue, pressed && j.pressed]}>
    <Image source={destination?.image === 'nature' ? libraryPhotos.nature : destination?.image === 'mosque' ? libraryPhotos.medina : libraryPhotos.quran} contentFit="cover" style={j.cover} accessible={false} />
    <View style={j.continueCopy}><Text style={j.continueTitle}>{destination?.title || (en ? 'Ready for your first step?' : 'İlk adımını atmaya hazır mısın?')}</Text><Text style={j.detail}>{destination?.detail || (en ? 'Begin with the basics.' : 'Temel konularla başlayabilirsin.')}</Text>{destination?.progress !== undefined && <View style={j.progressRow}><View testID="journey-reading-progress" accessibilityRole="progressbar" accessibilityLabel={en ? 'Position within the reading' : 'Okuma içindeki konum'} accessibilityValue={{ min: 0, max: 100, now: Math.round(destination.progress * 100) }} style={j.track}><JourneyProgressFill value={destination.progress} style={j.fill} /></View><Text style={j.percent}>%{Math.round(destination.progress * 100)}</Text></View>}</View><View style={j.play}><Text accessible={false} style={{ color: t.onPrimary, fontSize: 13 }}>▶</Text></View>
  </Pressable>;
}
export function JourneyActivityRows({ items, now, en }: { items: JourneyActivity[]; now: Date; en: boolean }) {
  const { colors: t } = useAppTheme();
  const j = useJourneyStyles();
  return <View>{items.map(item => <Pressable key={item.id} testID="journey-activity" accessibilityRole="button" accessibilityLabel={`${item.title} · ${activityTime(item.at, now, en)}`} onPress={() => router.push(item.href)} style={({ pressed }) => [j.activity, pressed && j.pressed]}><DesignIcon name={item.icon} size={15} color={t.primary} /><Text numberOfLines={2} style={j.activityTitle}>{item.title}</Text><Text style={j.time}>{activityTime(item.at, now, en)}</Text></Pressable>)}</View>;
}
export const useJourneyStyles = createThemedStyles(t => StyleSheet.create({
  section: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12, marginBottom: 4 }, heading: { fontFamily: journeySerif, fontSize: 20, lineHeight: 28, fontWeight: '600', color: t.text, flex: 1 }, seeAll: { minHeight: 44, justifyContent: 'center' }, detail: { color: t.textMuted, fontSize: 12, lineHeight: 18 },
  quote: { minHeight: 134, borderRadius: 12, overflow: 'hidden', backgroundColor: t.surface }, quotePhoto: { position: 'absolute', width: '62%', right: 0, top: 0, bottom: 0 }, quoteCopy: { padding: 20, width: '72%', gap: 9 }, quoteText: { fontFamily: journeySerif, fontSize: 17, lineHeight: 25, color: t.text }, quoteSource: { fontSize: 11, lineHeight: 17, color: t.textMuted },
  continue: { minHeight: 96, borderRadius: 13, backgroundColor: t.surface, borderWidth: 1, borderColor: t.border, flexDirection: 'row', alignItems: 'center', overflow: 'hidden', paddingRight: 13, gap: 12 }, cover: { width: 88, alignSelf: 'stretch', minHeight: 96 }, continueCopy: { flex: 1, paddingVertical: 10, gap: 4 }, continueTitle: { fontFamily: journeySerif, fontSize: 16, lineHeight: 23, color: t.text, fontWeight: '600' }, play: { width: 31, height: 31, borderRadius: 16, backgroundColor: t.primary, alignItems: 'center', justifyContent: 'center', paddingLeft: 2 }, progressRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 }, track: { flex: 1, height: 4, borderRadius: 2, backgroundColor: t.surfaceHigh, overflow: 'hidden' }, fill: { height: 4, backgroundColor: t.primary, borderRadius: 2 }, percent: { fontSize: 11, lineHeight: 17, color: t.primary },
  activity: { flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 43, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: t.border, paddingVertical: 7 }, activityTitle: { flex: 1, color: t.primary, fontSize: 13, lineHeight: 20 }, time: { maxWidth: '28%', color: t.textMuted, fontSize: 11, lineHeight: 17, textAlign: 'right' }, pressed: { opacity: 0.7 },
}));
