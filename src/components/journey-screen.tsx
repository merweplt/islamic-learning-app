import { createThemedStyles, useAppTheme } from '@/hooks/use-theme';
import { MotionPressable as Pressable, MainScreenMotion } from './main-screen-motion';
import { AppText as Text } from '@/components/app-text';
import { useMainScreenLayout } from '@/hooks/use-main-screen-layout';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useLearning } from '@/hooks/use-learning';
import { useGratitudeNotes, useGratitudeStatus, retryGratitudeNotes } from '@/hooks/use-gratitude-notes';
import { useLocalProfile } from '@/hooks/use-local-profile';
import { useTodayCopy } from '@/hooks/use-today-copy';
import { useJourneyClock } from '@/hooks/use-journey-clock';
import { monthlyJourney } from '@/services/journey';
import { journeyActivities, latestJourney } from '@/services/journey-presentation';
import { JourneyActivityRows, JourneyContinue, JourneyQuote, useJourneyStyles, journeySerif } from './journey-ui';
import ProfileAvatar from './profile-avatar';
import { DesignIcon } from './design-ui';
import { StorageStatus } from './app-ui';
export default function JourneyScreen() {
  const j = useJourneyStyles();
  const s = useScreenStyles();
  const { colors: t } = useAppTheme();
  const layout = useMainScreenLayout();
  const { data, ready, error } = useLearning(); const gratitude = useGratitudeNotes(); const gratitudeStatus = useGratitudeStatus(); const { profile } = useLocalProfile(); const { language } = useTodayCopy(); const en = language === 'en'; const now = useJourneyClock();
  const stats = now ? monthlyJourney(data, gratitude, now) : null; const activities = now ? journeyActivities(data, gratitude, en, now) : [];
  const month = now ? new Intl.DateTimeFormat(en ? 'en-GB' : 'tr-TR', { month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul' }).format(now) : '—';
  const metrics = [{ id: 'reading', title: en ? 'Reading' : 'Okuma', icon: 'book', color: t.primary }, { id: 'lesson', title: en ? 'Lessons' : 'Ders', icon: 'compass', color: t.primary }, { id: 'note', title: en ? 'Notes' : 'Not', icon: 'edit', color: t.primary }, { id: 'gratitude', title: en ? 'Gratitude' : 'Şükür', icon: 'heart', color: t.primary }] as const;
  const metricValue = (id: typeof metrics[number]['id']) => ready && !error && stats && (id !== 'gratitude' || (gratitudeStatus.ready && !gratitudeStatus.error)) ? stats[id] : '—';
  return <MainScreenMotion><SafeAreaView style={s.screen} edges={['top','left','right']}><ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[s.content, layout]} testID="main-screen-scroll">
    <View style={s.header}><View style={{ flex: 1 }}><Text accessibilityRole="header" style={s.title}>{en ? 'My Journey' : 'Yolculuğum'}</Text><Text style={s.subtitle}>{en ? 'Where small steps add up.' : 'Küçük adımların biriktiği yer.'}</Text></View><Pressable accessibilityRole="button" accessibilityLabel={en ? 'Open profile and settings' : 'Profil ve ayarları aç'} onPress={() => router.push('/profil')} style={s.avatar}><ProfileAvatar profile={profile} size={44} /></Pressable></View>
    <View testID="journey-shortcuts" style={s.shortcuts}>
      <Pressable testID="journey-saved" accessibilityRole="button" onPress={() => router.push('/arsiv')} style={({ pressed }) => [s.shortcut, pressed && { opacity: 0.7 }]}>
        <DesignIcon name="bookmark" size={24} /><Text style={s.shortcutTitle}>{en ? 'Saved items' : 'Kaydettiklerim'}</Text><Text style={s.shortcutDetail}>{en ? 'Verses and readings to revisit' : 'Ayetlerin ve dönmek istediğin okumalar'}</Text>
      </Pressable>
      <Pressable testID="journey-gratitude" accessibilityRole="button" onPress={() => router.push('/sukur')} style={({ pressed }) => [s.shortcut, pressed && { opacity: 0.7 }]}>
        <DesignIcon name="heart" size={24} /><Text style={s.shortcutTitle}>{en ? 'Gratitude Jar' : 'Şükür Kavanozu'}</Text><Text style={s.shortcutDetail}>{en ? 'Keep the small joys of your day' : 'Günün küçük güzelliklerini biriktir'}</Text>
      </Pressable>
    </View>
    <JourneyQuote en={en} /><StorageStatus />{ !!gratitudeStatus.error && <Pressable accessibilityRole="button" onPress={() => { void retryGratitudeNotes().catch(() => {}); }} style={s.empty}><Text style={j.detail}>{gratitudeStatus.error} · {en ? 'Retry' : 'Yeniden dene'}</Text></Pressable> }
    <View style={j.section}><Text accessibilityRole="header" style={j.heading}>{en ? 'This Month’s Journey' : 'Bu Ayki Yolculuğum'}</Text><Pressable accessibilityRole="button" accessibilityLabel={en ? 'View this month’s activity' : 'Bu ayki etkinlikleri gör'} onPress={() => router.push({ pathname: '/etkinlikler', params: { ay: 'bu-ay' } })} style={j.seeAll}><Text style={j.detail}>{month} ›</Text></Pressable></View>
    <View testID="journey-stats" style={s.metrics}>{metrics.map(item => <Pressable key={item.id} testID={`journey-stat-${item.id}`} accessibilityRole="button" accessibilityLabel={`${item.title}: ${metricValue(item.id)}`} onPress={() => router.push({ pathname: '/etkinlikler', params: { ay: 'bu-ay', tur: item.id } })} style={s.metric}><View style={[s.metricIcon, { borderColor: item.color + '40' }]}><DesignIcon name={item.icon} color={item.color} size={23} /></View><Text style={s.count}>{metricValue(item.id)}</Text><Text style={s.metricLabel}>{item.title}</Text></Pressable>)}</View>
    <View style={j.section}><Text accessibilityRole="header" style={j.heading}>{en ? 'Continue Your Journey' : 'Kaldığın Yerden Devam Et'}</Text></View>
    <JourneyContinue destination={latestJourney(data, en)} en={en} />
    <View style={j.section}><Text accessibilityRole="header" style={j.heading}>{en ? 'Recent Activity' : 'Son Etkinliklerin'}</Text><Pressable accessibilityRole="button" accessibilityLabel={en ? 'See all activity' : 'Tüm etkinlikleri gör'} onPress={() => router.push('/etkinlikler')} style={j.seeAll}><Text style={j.detail}>{en ? 'See all' : 'Tümünü Gör'} ›</Text></Pressable></View>
    {now && activities.length ? <JourneyActivityRows items={activities.slice(0,4)} now={now} en={en} /> : <View testID="journey-empty" style={s.empty}><Text style={j.detail}>{en ? 'Your saved steps will appear here.' : 'Kaydettiğin küçük adımlar burada görünecek.'}</Text></View>}
    <View testID="journey-reflection" style={s.message}>
      <Image source={require('@/assets/images/library/arch-garden-v1.png')} contentFit="cover" contentPosition="right center" accessible={false} style={StyleSheet.absoluteFill} />
      <LinearGradient colors={[t.surfaceLow + 'f5', t.surfaceLow + 'df', t.surfaceLow + '40']} locations={[0, 0.5, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.4 }} style={StyleSheet.absoluteFill} pointerEvents="none" />
      <View style={s.messageCopy}>
        <Text style={s.messageEyebrow}>{en ? 'A MOMENT TO REFLECT' : 'YOLUNA ANLAM KAT'}</Text>
        <Text style={s.messageText}>{en ? 'Every step towards kindness lights your way.' : 'İyiliğe attığın her adım, yolunu aydınlatır.'}</Text>
        <View style={s.messageRule} />
        <Text style={s.messageDetail}>{en ? 'Learn, reflect, and bring what you discover into everyday life.' : 'Öğren, düşün ve öğrendiğin güzellikleri hayatına taşı.'}</Text>
      </View>
    </View>
  </ScrollView></SafeAreaView></MainScreenMotion>;
}
const useScreenStyles = createThemedStyles(t => StyleSheet.create({ screen: { flex: 1, backgroundColor: t.background }, content: { width: '100%', alignSelf: 'center', paddingHorizontal: 20, paddingTop: 20, paddingBottom: 12 }, header: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 18 }, title: { fontFamily: journeySerif, fontSize: 32, lineHeight: 42, letterSpacing: -0.5, color: t.text, fontWeight: '600' }, subtitle: { color: t.textMuted, fontSize: 14, lineHeight: 21 }, avatar: { minWidth: 44, minHeight: 44 }, metrics: { flexDirection: 'row', backgroundColor: t.surfaceLow, borderRadius: 12, paddingVertical: 10, borderWidth: 1, borderColor: t.border }, metric: { flex: 1, alignItems: 'center', gap: 5, paddingHorizontal: 2 }, metricIcon: { width: 45, height: 45, borderRadius: 23, alignItems: 'center', justifyContent: 'center', borderWidth: 1, backgroundColor: t.surface }, count: { fontFamily: journeySerif, fontSize: 22, lineHeight: 28, fontWeight: '600', color: t.text }, metricLabel: { fontSize: 11, lineHeight: 17, color: t.primary }, empty: { paddingVertical: 16 }, message: { minHeight: 240, justifyContent: 'center', padding: 22, borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: t.border, backgroundColor: t.surface, marginTop: 18 }, messageCopy: { width: '88%', maxWidth: 300, gap: 12 }, messageEyebrow: { fontSize: 10, lineHeight: 16, letterSpacing: 1.4, fontWeight: '600', color: t.textMuted }, messageText: { fontFamily: journeySerif, fontSize: 24, lineHeight: 32, color: t.text, fontWeight: '600' }, messageRule: { width: 34, height: 2, backgroundColor: t.primary }, messageDetail: { fontSize: 13, lineHeight: 21, color: t.textMuted }, shortcuts: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16 }, shortcut: { flex: 1, flexBasis: 140, minWidth: 0, padding: 14, gap: 7, borderRadius: 16, backgroundColor: t.surface, borderWidth: 1, borderColor: t.border }, shortcutTitle: { fontFamily: journeySerif, fontSize: 17, lineHeight: 24, fontWeight: '600', color: t.text }, shortcutDetail: { fontSize: 12, lineHeight: 19, color: t.textMuted } }));
