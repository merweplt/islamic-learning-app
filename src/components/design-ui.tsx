import { createThemedStyles, useAppTheme } from '@/hooks/use-theme';
import { AppText as Text } from '@/components/app-text';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useFonts } from 'expo-font';
import { MaterialSymbols_400Regular } from '@expo-google-fonts/material-symbols/400Regular';
import { type ComponentProps, type ReactNode, useState } from 'react';
import { Alert, Modal, Platform, Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { appDesign as d } from '@/constants/theme';

export const designIcons = {
  search: { ios: 'magnifyingglass', android: 'search', web: 'search' },
  leaf: { ios: 'leaf', android: 'spa', web: 'spa' },
  book: { ios: 'book', android: 'menu_book', web: 'menu_book' },
  garden: { ios: 'tree', android: 'yard', web: 'yard' },
  archive: { ios: 'books.vertical', android: 'local_library', web: 'local_library' },
  person: { ios: 'person.fill', android: 'person', web: 'person' },
  arrow: { ios: 'arrow.right', android: 'arrow_forward', web: 'arrow_forward' },
  moon: { ios: 'moon', android: 'nightlight', web: 'nightlight' },
  flower: { ios: 'camera.macro', android: 'local_florist', web: 'local_florist' },
  water: { ios: 'drop', android: 'water_drop', web: 'water_drop' },
  heart: { ios: 'heart', android: 'favorite_border', web: 'favorite_border' },
  lock: { ios: 'lock', android: 'lock', web: 'lock' },
  sound: { ios: 'waveform', android: 'waves', web: 'waves' },
  bell: { ios: 'bell', android: 'notifications_none', web: 'notifications_none' },
  sun: { ios: 'sun.max', android: 'light_mode', web: 'light_mode' },
  calendar: { ios: 'calendar', android: 'calendar_today', web: 'calendar_today' },
  bookmark: { ios: 'bookmark', android: 'bookmark_border', web: 'bookmark_border' },
  compass: { ios: 'location.north.circle', android: 'explore', web: 'explore' },
  edit: { ios: 'square.and.pencil', android: 'edit_square', web: 'edit_square' },
  beads: { ios: 'circle.dotted', android: 'blur_circular', web: 'blur_circular' },
  hands: { ios: 'hands.sparkles', android: 'volunteer_activism', web: 'volunteer_activism' },
  tools: { ios: 'wrench.and.screwdriver', android: 'construction', web: 'construction' },
} satisfies Record<string, ComponentProps<typeof SymbolView>['name']>;

export function DesignIcon({ name, color: explicitColor, size = 22 }: { name: keyof typeof designIcons; color?: string; size?: number }) {
  const { colors: t } = useAppTheme();
  const color = explicitColor ?? t.primary;
  if (Platform.OS === 'ios') return <SymbolView name={designIcons[name]} tintColor={color} size={size} fallback={<Text style={{ color, fontSize: size }}>◇</Text>} />;
  return <LocalDesignIcon name={name} color={color} size={size} />;
}

// The SDK SymbolView wraps its asset ID in { uri }, which can fail on native.
// Pass the bundled font source directly to expo-font; never leave an empty icon view.
const iconFonts = { AyetizSymbols: MaterialSymbols_400Regular };
const iconGlyphs = { search: 0xe8b6, leaf: 0xeb4c, book: 0xea19, garden: 0xf089, archive: 0xe54b, person: 0xe7fd, arrow: 0xe5c8, moon: 0xf03d, flower: 0xe545, water: 0xe798, heart: 0xe87e, lock: 0xe897, sound: 0xe176, bell: 0xe7f5, sun: 0xe518, calendar: 0xe935, bookmark: 0xe867, compass: 0xe87a, edit: 0xe3c9, beads: 0xe3a2, hands: 0xea70, tools: 0xea3c };
function LocalDesignIcon({ name, color, size }: { name: keyof typeof designIcons; color: string; size: number }) {
  const [loaded] = useFonts(iconFonts);
  return <Text testID={`design-icon-${name}`} accessible={false} allowFontScaling={false} style={{ fontFamily: loaded ? 'AyetizSymbols' : undefined, fontSize: size, lineHeight: size + 4, width: size + 2, height: size + 4, color, textAlign: 'center', includeFontPadding: false }}>{loaded ? String.fromCodePoint(iconGlyphs[name]) : '◇'}</Text>;
}

export function DesignScreen({ title, children }: { title: string; children: ReactNode }) {
  const ui = useDesignStyles();
  const { colors: t } = useAppTheme();
  return (
    <SafeAreaView style={ui.screen} edges={['top', 'left', 'right']}>
      <View style={ui.header}>
        <View style={ui.row}>
          <DesignIcon name="leaf" size={28} />
          <View><Text style={ui.brand}>İSLAM</Text><Text style={ui.headerTitle}>{title}</Text></View>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Profilimi aç" onPress={() => router.navigate('/profil')}
          style={({ pressed }) => [ui.avatarButton, pressed && ui.pressed]}>
          <DesignIcon name="person" color={t.onPrimary} size={20} />
        </Pressable>
      </View>
      <ScrollView showsVerticalScrollIndicator={false} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={ui.content}>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function Intro({ badge, title, description }: { badge: string; title: string; description: string }) {
  const ui = useDesignStyles();
  return <View style={ui.stack}><Text style={ui.eyebrow}>{badge}</Text><Text style={ui.title}>{title}</Text><Text style={ui.body}>{description}</Text></View>;
}

export function Pill({ children, gold = false }: { children: ReactNode; gold?: boolean }) {
  const ui = useDesignStyles();
  return <View style={[ui.pill, gold && ui.goldPill]}><Text style={[ui.pillText, gold && ui.goldText]}>{children}</Text></View>;
}

export function Surface({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const ui = useDesignStyles();
  return <View style={[ui.surface, style]}>{children}</View>;
}

export function Action({ children, onPress, secondary = false }: { children: string; onPress: () => void; secondary?: boolean }) {
  const ui = useDesignStyles();
  const { colors: t } = useAppTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [ui.action, secondary && ui.secondaryAction, pressed && ui.pressed]}>
      <Text style={[ui.actionText, secondary && ui.secondaryActionText]}>{children}</Text>
      <DesignIcon name="arrow" color={secondary ? t.primary : t.onPrimary} size={18} />
    </Pressable>
  );
}

export function Filters({ options, selected, onSelect }: { options: readonly string[]; selected: string; onSelect: (value: string) => void }) {
  const ui = useDesignStyles();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={ui.filters}>
      {options.map(option => <Pressable key={option} accessibilityRole="button" accessibilityState={{ selected: selected === option }}
        onPress={() => onSelect(option)} style={({ pressed }) => [ui.filter, selected === option && ui.filterActive, pressed && ui.pressed]}>
        <Text style={[ui.filterText, selected === option && ui.filterActiveText]}>{option}</Text>
      </Pressable>)}
    </ScrollView>
  );
}

export function DesignImage({ source, label, style }: { source: string; label: string; style: StyleProp<ViewStyle> }) {
  const ui = useDesignStyles();
  const [failed, setFailed] = useState(false);
  return <View style={[ui.imageFrame, style]}>
    {failed ? <View style={ui.imageFallback}><DesignIcon name="leaf" size={32} /></View> :
      <Image source={source} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} onError={() => setFailed(true)} accessible accessibilityLabel={label} />}
  </View>;
}

export function Stats({ items }: { items: { value: string; label: string; icon: keyof typeof designIcons }[] }) {
  const ui = useDesignStyles();
  return <View style={ui.stats}>{items.map(item => <View key={item.label} style={ui.stat}>
    <Text style={ui.statValue}>{item.value}</Text><Text style={ui.statLabel}>{item.label}</Text>
  </View>)}</View>;
}

export type PreviewItem = { title: string; description: string; image?: string; source?: string };
export function DetailPreview({ item, onClose }: { item: PreviewItem | null; onClose: () => void }) {
  const ui = useDesignStyles();
  return <Modal visible={item !== null} animationType="slide" onRequestClose={onClose}>
    <SafeAreaView style={ui.screen}>
      <ScrollView contentContainerStyle={ui.content}>
        {item && <>
          <Text style={ui.eyebrow}>İÇERİK ÖNİZLEMESİ</Text>
          {item.image && <DesignImage source={item.image} label={item.title} style={ui.previewImage} />}
          <Text style={ui.title}>{item.title}</Text>
          {item.source && <Text style={ui.source}>{item.source}</Text>}
          <Text style={ui.body}>{item.description}</Text>
          <Text style={ui.small}>Tam içerik ve etkinlikler daha sonra eklenecek.</Text>
        </>}
        <Action onPress={onClose}>Ekrana Dön</Action>
      </ScrollView>
    </SafeAreaView>
  </Modal>;
}

export function upcomingFeature(title: string) {
  Alert.alert(title, 'Bu özellik sonraki geliştirme aşamasında eklenecek.');
}

export const useDesignStyles = createThemedStyles(t => StyleSheet.create({
  screen: { flex: 1, backgroundColor: t.background },
  header: { minHeight: 64, paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { color: t.secondary, fontSize: 12, fontWeight: '700', letterSpacing: 2 },
  headerTitle: { color: t.text, fontSize: 18, fontWeight: '500' },
  avatarButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: t.primary, alignItems: 'center', justifyContent: 'center' },
  content: { width: '100%', maxWidth: d.width.page, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 8, paddingBottom: 32, gap: 20 },
  row: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  flex: { flex: 1 }, stack: { gap: 8 },
  title: { fontFamily: d.type.serif, fontSize: 30, fontWeight: '500', lineHeight: 38, color: t.text },
  heading: { fontFamily: d.type.serif, fontSize: 21, fontWeight: '500', lineHeight: 29, color: t.text },
  label: { fontSize: 15, fontWeight: '600', lineHeight: 23, color: t.text },
  body: { fontSize: 15, lineHeight: 25, color: t.textMuted },
  small: { fontSize: 12, lineHeight: 19, color: t.textMuted },
  eyebrow: { fontSize: 11, letterSpacing: 0.8, color: t.secondary, fontWeight: '600' },
  source: { color: t.secondary, fontSize: 14, lineHeight: 23 },
  surface: { backgroundColor: t.surfaceLow, borderRadius: d.radius.card, padding: 18, gap: 14, borderWidth: 1, borderColor: t.surfaceHigh },
  pill: { alignSelf: 'flex-start', borderRadius: 4, paddingHorizontal: 8, paddingVertical: 3, backgroundColor: t.surface },
  pillText: { color: t.primary, fontSize: 11, lineHeight: 17 },
  goldPill: { backgroundColor: t.surfaceHigh }, goldText: { color: t.secondary },
  action: { backgroundColor: t.primary, borderRadius: d.radius.control, minHeight: 52, padding: 12, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
  actionText: { fontSize: 14, fontWeight: '600', color: t.onPrimary, flexShrink: 1 },
  secondaryAction: { backgroundColor: 'transparent', borderTopWidth: 1, borderTopColor: t.surfaceHigh, justifyContent: 'space-between', paddingHorizontal: 0 }, secondaryActionText: { color: t.primary },
  pressed: { opacity: 0.7 }, filters: { gap: 8, paddingVertical: 4 },
  filter: { minHeight: 44, paddingHorizontal: 12, paddingVertical: 12, borderBottomWidth: 2, borderBottomColor: 'transparent', justifyContent: 'center' },
  filterActive: { borderBottomColor: t.primary }, filterText: { fontSize: 13, color: t.textMuted }, filterActiveText: { color: t.primary, fontWeight: '600' },
  imageFrame: { overflow: 'hidden', backgroundColor: t.surfaceHigh, borderRadius: 8 },
  imageFallback: { flex: 1, alignItems: 'center', justifyContent: 'center' }, previewImage: { height: 220 },
  stats: { flexDirection: 'row', gap: 8, borderTopWidth: 1, borderBottomWidth: 1, borderColor: t.surfaceHigh }, stat: { flex: 1, paddingVertical: 18, paddingHorizontal: 6, alignItems: 'center', gap: 6 },
  statValue: { fontSize: 22, fontWeight: '500', color: t.text }, statLabel: { fontSize: 11, lineHeight: 17, textAlign: 'center', color: t.textMuted },
}));
