import { createThemedStyles } from '@/hooks/use-theme';
import { AppText as Text } from '@/components/app-text';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { dailyNameIndex, nameDetails } from '@/constants/name-details';
import { istanbulDay } from '@/services/prayer-times';
import { useClock } from '@/hooks/use-prayer-times';
import { useHydrated } from '@/hooks/use-hydrated';
import { Button, Card, useAppStyles } from './app-ui';
export default function DailyNameCard() {
  const s = useAppStyles();
  const styles = useScreenStyles();
  const now = useClock(60000); const detail = nameDetails[dailyNameIndex(istanbulDay(new Date(now)))];
  const hydrated = useHydrated();
  if (!hydrated) return <Card style={styles.card}><Text style={s.eyebrow}>GÜNÜN İSMİ</Text><Text style={s.body}>Bugünün ismi hazırlanıyor…</Text></Card>;
  return <Card style={styles.card}><View style={s.between}><Text style={s.eyebrow}>GÜNÜN İSMİ</Text><Text style={s.small}>{detail.number} / 99</Text></View><Text style={styles.arabic}>{detail.arabic}</Text><Text style={styles.name}>{detail.name}</Text><Text style={styles.meaning}>{detail.meaning}</Text><View style={s.divider} /><Text style={styles.question}>{detail.question}</Text><Button title="Daha fazla keşfet" secondary onPress={() => router.push({ pathname: '/isimler', params: { isim: detail.number } })} /></Card>;
}
const useScreenStyles = createThemedStyles(t => StyleSheet.create({ card: { backgroundColor: t.surface, borderColor: t.border, padding: 26 }, arabic: { fontSize: 48, lineHeight: 82, color: t.text, textAlign: 'center', writingDirection: 'rtl' }, name: { textAlign: 'center', color: t.text, fontSize: 23, lineHeight: 31, fontWeight: '600' }, meaning: { textAlign: 'center', color: t.textMuted, fontSize: 14, lineHeight: 24 }, question: { fontSize: 16, lineHeight: 27, textAlign: 'center', color: t.text } }));
