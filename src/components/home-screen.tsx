import { useAppTheme } from '@/hooks/use-theme';
import { MotionPressable as Pressable, MainScreenMotion } from './main-screen-motion';
import { AppText as Text } from '@/components/app-text';
import { useMainScreenLayout } from '@/hooks/use-main-screen-layout';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useLearning } from '@/hooks/use-learning';
import { useTodayCopy } from '@/hooks/use-today-copy';
import { useDailyWelcome } from '@/hooks/use-daily-welcome';
import { DesignIcon } from './design-ui';
import { StorageStatus } from './app-ui';
import DailyDiscoveryCard from './daily-discovery-card';
import ExploreCarousel from './explore-carousel';
import { TodayAction, useTodayStyles } from './today-ui';
import PrayerCard from './prayer-card';
export default function HomeScreen() {
  const s = useTodayStyles();
  const { colors: t } = useAppTheme();
  const layout = useMainScreenLayout();
  const { data, ready } = useLearning(); const { copy, language } = useTodayCopy();
  const welcome = useDailyWelcome(language);
  const resume = () => {
    if (data.lastBookRead && data.lastReadingMode !== 'verse') { router.push({ pathname: '/oku', params: { sayfa: data.lastBookRead.page } }); return; }
    if (data.lastRead) { router.push({ pathname: '/okuyucu', params: { sure: data.lastRead.surah, ayet: data.lastRead.ayah, devam: '1' } }); return; }
    router.push('/kuran');
  };
  return <MainScreenMotion><SafeAreaView edges={['top', 'left', 'right']} style={[s.screen, layout]} testID="main-screen-content">
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.content}>
      <View style={s.hero}><Image source={require('@/assets/images/today/suleymaniye-sunset.jpg')} style={[StyleSheet.absoluteFill, { left: 32, right: -64 }]} contentFit="cover" contentPosition="top" accessible={false} />
        <LinearGradient colors={[t.surfaceLow, t.surfaceLow + 'F5', t.surfaceLow + '60']} locations={[0, 0.68, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.3 }} style={StyleSheet.absoluteFill} />
        <View style={s.heroCopy}><View style={s.heroText}><Text accessibilityRole="header" style={s.title}>{copy.today}</Text><Text testID="daily-welcome-message" accessibilityLiveRegion="polite" style={s.greeting}>{welcome.text}</Text></View><Pressable accessibilityRole="button" accessibilityLabel={copy.notifications} onPress={() => router.push('/profil')} style={({ pressed }) => [s.bell, pressed && { opacity: 0.7 }]}><DesignIcon name="bell" color={t.onPrimary} size={23} /></Pressable></View>
      </View>
      <View style={s.body}><StorageStatus /><PrayerCard /><ExploreCarousel /><DailyDiscoveryCard />
        <View testID="today-actions" style={s.grid}>
          <TodayAction title={copy.continue} detail={copy.continueHint} icon="book" disabled={!ready} onPress={resume} />
          <TodayAction title={copy.gratitude} detail={copy.gratitudeHint} icon="heart" onPress={() => router.push('/sukur')} />
          <TodayAction title={copy.qibla} detail={copy.qiblaHint} icon="compass" onPress={() => router.push('/kible')} />
          <TodayAction title={copy.dhikr} detail={copy.dhikrHint} icon="beads" onPress={() => router.push({ pathname: '/dualar/liste', params: { tur: 'zikir' } })} />
        </View>
        <Pressable testID="today-tools-link" accessibilityRole="button" accessibilityLabel={copy.tools} onPress={() => router.push('/araclar')} style={({ pressed }) => [s.toolsLink, pressed && { opacity: 0.65 }]}><DesignIcon name="tools" size={18} color={t.primary} /><Text style={s.toolsLabel}>{copy.tools}</Text><DesignIcon name="arrow" size={16} color={t.primary} /></Pressable>
      </View>
    </ScrollView>
  </SafeAreaView></MainScreenMotion>;
}
