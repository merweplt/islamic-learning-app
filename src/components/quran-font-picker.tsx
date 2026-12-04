import { createThemedStyles } from '@/hooks/use-theme';
import { AppText as Text } from '@/components/app-text';
import { Pressable, StyleSheet, View } from 'react-native';
import { quranFontStyles, type QuranWritingStyle } from '@/constants/quran-fonts';

export default function QuranFontPicker({ value = 'computer', onChange, dark = false }: { value?: QuranWritingStyle; onChange: (style: QuranWritingStyle) => void; dark?: boolean }) {
  const styles = useScreenStyles();
  return <View style={styles.group}>
    <Text style={styles.heading}>Yazı Stili</Text>
    {(Object.keys(quranFontStyles) as QuranWritingStyle[]).map(key => {
      const option = quranFontStyles[key]; const selected = key === value;
      return <Pressable key={key} accessibilityRole="radio" accessibilityLabel={`${option.title} — ${option.description}`} accessibilityState={{ checked: selected }} onPress={() => onChange(key)} style={({ pressed }) => [styles.option, dark && styles.darkOption, selected && styles.selected, pressed && { opacity: 0.7 }]}>
        <View style={styles.description}><Text style={[styles.title, selected && styles.light]}>{option.title}</Text><Text style={[styles.caption, selected && styles.light]}>{option.description}{key === 'computer' ? ' · Varsayılan' : ''}</Text></View>
        <Text style={[styles.indicator, selected && styles.light]}>{selected ? '●' : '○'}</Text>
      </Pressable>;
    })}
  </View>;
}

const useScreenStyles = createThemedStyles(t => StyleSheet.create({
  group: { gap: 10 }, heading: { fontSize: 16, fontWeight: '600', color: t.text }, option: { minHeight: 64, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: t.border, backgroundColor: t.surfaceLow, flexDirection: 'row', alignItems: 'center', gap: 12 }, darkOption: { borderColor: t.border, backgroundColor: t.surfaceLow }, selected: { backgroundColor: t.primary, borderColor: t.accent }, description: { flex: 1, gap: 5 }, title: { color: t.text, fontSize: 14, fontWeight: '500' }, caption: { color: t.textMuted, fontSize: 11, lineHeight: 18 }, indicator: { color: t.text, fontSize: 22 }, light: { color: t.onPrimary },
}));
