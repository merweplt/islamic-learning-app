import { createThemedStyles, useAppTheme } from '@/hooks/use-theme';
import { MotionPressable as Pressable } from './main-screen-motion';
import { AppText as Text } from '@/components/app-text';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { usePrayerTimes } from '@/hooks/use-prayer-times';
import { useTodayCopy } from '@/hooks/use-today-copy';
import { useHydrated } from '@/hooks/use-hydrated';
import { englishPrayerLabels } from '@/constants/today-copy';
import { nextPrayer, istanbulDay } from '@/services/prayer-times';
import { DesignIcon } from './design-ui';
import { useTodayStyles } from './today-ui';

export default function PrayerCard() {
  const s = useTodayStyles();
  const styles = useScreenStyles();
  const { colors: t } = useAppTheme();
  const { city, locationLabel, now, schedule, error, retry } = usePrayerTimes(); const { copy, language, locale } = useTodayCopy();
  const hydrated = useHydrated();
  const next = schedule ? nextPrayer(schedule, now) : null;
  const remaining = next ? Math.max(0, Math.floor((next.at - now) / 1000)) : 0;
  const countdown = [Math.floor(remaining / 3600), Math.floor(remaining % 3600 / 60), remaining % 60].map(n => String(n).padStart(2, '0')).join(':');
  const previous = schedule?.today.filter(item => item.key !== 'Sunrise' && item.at <= now).at(-1);
  const progress = next && previous ? Math.max(0, Math.min(1, (now - previous.at) / (next.at - previous.at))) : 0;
  const date = new Date(now);
  const dateText = date.toLocaleDateString(locale, { timeZone: 'Europe/Istanbul', day: 'numeric', month: 'short', year: 'numeric' });
  const weekday = date.toLocaleDateString(locale, { timeZone: 'Europe/Istanbul', weekday: 'long' });
  return <View testID="today-prayer-card" style={[s.card, { padding: 14 }]}>
    <Pressable accessibilityRole="button" accessibilityLabel={copy.times} onPress={() => router.push('/vakitler')} style={{ gap: 10 }}>
      <View style={s.row}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flex: 1 }}><DesignIcon name="compass" size={18} color={t.primary} /><Text style={[s.heading, { fontSize: 15, flexShrink: 1 }]}>{locationLabel || copy.city}</Text></View><View><Text style={styles.date}>{hydrated ? dateText : '…'}</Text><Text style={styles.date}>{hydrated ? weekday : '…'}</Text></View></View>
      {!city ? <Text style={s.text}>{copy.chooseCity} →</Text> : error ? <Text accessibilityRole="alert" style={s.text}>{error}</Text> : !schedule ? <View style={s.row}><ActivityIndicator color={t.primary} /><Text style={s.text}>{copy.loading}</Text></View> : <View style={styles.times}>
        {schedule.today.map(prayer => <View key={prayer.key} testID={`today-prayer-${prayer.key}`} style={[styles.time, prayer.key === next?.key && styles.active]}><Text style={styles.label}>{language === 'en' ? englishPrayerLabels[prayer.key] : prayer.label}</Text><Text style={styles.clock}>{prayer.time}</Text></View>)}
      </View>}
      {schedule && next && <><View style={styles.track}><View style={[styles.progress, { width: `${progress * 100}%` }]} /></View><View style={s.row}><Text style={[s.text, { flex: 1, fontSize: 11 }]}>{istanbulDay(new Date(next.at)) !== schedule.day ? copy.tomorrow + ' · ' : ''}{language === 'en' ? englishPrayerLabels[next.key] : next.label} · {copy.remaining} {countdown}</Text><DesignIcon name="arrow" size={16} color={t.primary} /></View></>}
    </Pressable>
    {!!error && <Pressable accessibilityRole="button" onPress={retry} style={s.discoveryLink}><Text style={s.text}>{copy.retry}</Text></Pressable>}
  </View>;
}
const useScreenStyles = createThemedStyles(t => StyleSheet.create({
  date: { color: t.text, textAlign: 'right', fontSize: 10, lineHeight: 15 }, times: { flexDirection: 'row', gap: 2 },
  time: { flex: 1, minWidth: 0, borderRadius: 11, paddingVertical: 9, alignItems: 'center', gap: 5 }, active: { backgroundColor: t.surfaceHigh },
  label: { fontSize: 10, lineHeight: 15, color: t.text }, clock: { fontSize: 12, lineHeight: 18, color: t.text, fontVariant: ['tabular-nums'] },
  track: { height: 3, backgroundColor: t.surfaceHigh, borderRadius: 3, overflow: 'hidden' }, progress: { height: 3, backgroundColor: t.primary, borderRadius: 3 },
}));
