import { createThemedStyles, useAppTheme } from '@/hooks/use-theme';
import { AppText as Text } from '@/components/app-text';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { designImages } from '@/constants/design-images';
import { discoveryStops } from '@/constants/mercy-discovery';
import { loadMercyDiscovery, useMercyDiscovery } from '@/hooks/use-mercy-discovery';
import { DesignIcon, useDesignStyles } from './design-ui';


// Each segment meets its neighbours, making one continuous winding trail.
const trails = discoveryStops.map((stop, index) => {
  const previous = discoveryStops[index - 1]?.x ?? stop.x;
  const next = discoveryStops[index + 1]?.x ?? stop.x;
  const scenery = index % 11 === 5
    ? '<path d="M-18 8 Q0 20 18 8 L14 18 Q0 25 -14 18Z" fill="#c5d8d0" stroke="#8aa99c"/><path d="M0 8 V-10 M-10 -3 Q0 -17 10 -3" fill="none" stroke="#8aa99c" stroke-width="2"/><path d="M-6 4 Q0 9 6 4" fill="none" stroke="#9cbbb9"/>'
    : index % 4 === 2
      ? '<path d="M0 18 V0 M0 12 Q-12 1 -12 9 Q-10 16 0 16" fill="#a9bf91" stroke="#8fa476"/><g fill="#d6a17f"><circle cx="-5" cy="-5" r="5"/><circle cx="5" cy="-5" r="5"/><circle cx="0" cy="-11" r="5"/><circle cx="0" cy="0" r="5"/></g><circle cx="0" cy="-5" r="3" fill="#f2d79d"/>'
      : '<path d="M0 20 Q8 3 2 -14"/><path d="M4 8 Q-12 5 -9 -6 Q3 -5 4 8Z" fill="#c6d6ad"/><path d="M4 0 Q18 -6 13 -15 Q3 -12 4 0Z" fill="#b7c99c"/>';
  const curve = `M${(previous + stop.x) / 2} 0 Q${stop.x} 0 ${stop.x} 33 Q${stop.x} 86 ${(stop.x + next) / 2} 86`;
  return { uri: 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="440" height="86" viewBox="0 0 440 86" preserveAspectRatio="none"><g transform="scale(4.4 1)"><path d="${curve}" fill="none" stroke="#e9e3d5" stroke-width="5"/><path d="${curve}" fill="none" stroke="#c3b89e" stroke-width="0.3" stroke-dasharray="0.5 1.5"/></g><g transform="translate(${stop.x * 4.4} 64) rotate(${index % 2 === 0 ? -25 : 30})" fill="none" stroke="#aab49b" stroke-width="1.2">${scenery}</g><circle cx="${index % 2 === 0 ? 350 : 88}" cy="66" r="2" fill="#d4c6aa"/></svg>`) };
});

export default function NamesDiscoveryPath() {
  const ui = useDesignStyles();
  const styles = useScreenStyles();
  const { colors: t } = useAppTheme();
  const stopColor = (index: number) => ({ outer: index % 2 ? t.surface : t.surfaceHigh, inner: t.surfaceLow, edge: t.border, ink: t.text });
  const progress = useMercyDiscovery();
  return <SafeAreaView style={ui.screen} edges={['top', 'left', 'right']}>
    <View style={styles.header}><Pressable accessibilityRole="button" onPress={() => router.setParams({ kesif: undefined })} style={styles.back}><Text style={styles.backText}>‹ Ana Sayfa</Text></Pressable><Text style={ui.small}>{progress.ready && !progress.error ? `${progress.completed ? 1 : 0}/99` : '—/99'}</Text></View>
    <FlatList data={discoveryStops} keyExtractor={item => String(item.number)} initialNumToRender={10} windowSize={5} contentContainerStyle={styles.path}
      ListHeaderComponent={<View style={styles.intro}>
        <View style={styles.sectionLabel}><View style={styles.accent} /><Text style={ui.eyebrow}>ALLAH’I TANIYALIM</Text></View>
        <Text style={styles.title}>Her durakta bir keşif.</Text>
        <Text style={styles.introText}>Allah’ın güzel isimlerini tanımak için küçük bir adım.</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Er-Rahmân, Merhamet Bahçesi’ne gir" onPress={() => router.setParams({ kesif: 'bahce' })} style={({ pressed }) => [styles.entrance, pressed && ui.pressed]}>
          <Image source={designImages.garden[0]} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} />
          <View style={styles.entranceShade} />
          <View style={styles.entranceTop}><Text style={styles.badge}>İLK DURAK</Text><Text style={styles.status}>{progress.completed ? 'Keşfedildi ✦' : 'Keşfe açık'}</Text></View>
          <View style={styles.entranceContent}><Text style={styles.name}>Er-Rahmân</Text><Text style={styles.gardenTitle}>Merhamet Bahçesi</Text><View style={styles.enterButton}><Text style={styles.enterText}>{progress.completed ? 'Bahçeye Yeniden Gir' : 'Kapıyı Arala'}</Text><DesignIcon name="arrow" size={18} color={t.onImage} /></View></View>
        </Pressable>
        <View style={styles.routeLabel}><Text style={styles.routeTitle}>İsimlerin izinde</Text><Text style={styles.routeCount}>01 — 99</Text></View>
        <Text style={styles.prototypeNote}>Şimdilik ilk bahçe açık. Diğer duraklar hazırlanıyor.</Text>
        {progress.error && <><Text style={ui.small}>{progress.error}</Text><Pressable accessibilityRole="button" onPress={() => void loadMercyDiscovery()} style={styles.back}><Text style={styles.backText}>Kaydı yeniden yükle</Text></Pressable></>}
      </View>}
      renderItem={({ item, index }) => <View style={styles.stopRow}>
        <Image source={trails[index]} style={StyleSheet.absoluteFill} contentFit="fill" accessible={false} />
        <Pressable disabled={item.number !== 1} accessibilityRole="button" accessibilityLabel={item.number === 1 ? `Birinci durak, Er-Rahmân, Merhamet Bahçesi${progress.completed ? ', keşfedildi' : ''}` : `${item.number}. durak, ${item.name}, hazırlanıyor`} accessibilityState={{ disabled: item.number !== 1 }} onPress={() => router.setParams({ kesif: 'bahce' })}
          style={({ pressed }) => [styles.stop, { left: `${item.x}%`, backgroundColor: stopColor(index).outer, borderColor: stopColor(index).edge }, item.number === 1 && styles.firstStop, item.number === 1 && progress.completed && styles.glowingStop, pressed && ui.pressed]}>
          <View style={[styles.stopInset, { backgroundColor: stopColor(index).inner, borderColor: stopColor(index).edge }, item.number === 1 && styles.firstInset]}>{item.number === 1 ? <DesignIcon name="garden" size={25} color={t.primary} /> : <Text style={[styles.number, { color: stopColor(index).ink }]}>{String(item.number).padStart(2, '0')}</Text>}</View>
        </Pressable>
        <View style={[styles.stopLabel, item.x > 50
          ? { left: 16, width: `${item.x - 14}%`, alignItems: 'flex-end' }
          : { right: 16, width: `${86 - item.x}%` }]}>
          {index % 11 === 0 && <Text style={[styles.groupLabel, { color: stopColor(index).ink }]}>{String(item.number).padStart(2, '0')} — {Math.min(item.number + 10, 99)}</Text>}
          <Text style={[styles.stopName, { color: stopColor(index).ink }, item.x > 50 && styles.nameAlignRight]}>{item.name}</Text>
          <Text style={styles.stopCaption}>{item.number === 1 ? (progress.completed ? 'Keşfedildi · Yeniden gez' : 'Merhamet Bahçesi') : 'Hazırlanıyor'}</Text>
        </View>
      </View>} ListFooterComponent={<Text style={styles.end}>99 duraklık yolun ilk adımı.</Text>} />
  </SafeAreaView>;
}
const useScreenStyles = createThemedStyles(t => StyleSheet.create({
  header: { minHeight: 56, paddingHorizontal: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, back: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 }, backText: { color: t.primary, fontSize: 14, fontWeight: '500' },
  path: { width: '100%', maxWidth: 480, alignSelf: 'center', paddingBottom: 32 }, intro: { padding: 24, gap: 16 },
  sectionLabel: { flexDirection: 'row', gap: 10, alignItems: 'center' }, accent: { width: 24, height: 1, backgroundColor: t.primary },
  title: { fontSize: 25, lineHeight: 36, color: t.text, fontWeight: '500' },
  introText: { fontSize: 14, lineHeight: 23, color: t.textMuted, marginTop: -8, maxWidth: 280 },
  entrance: { minHeight: 330, borderRadius: 22, overflow: 'hidden', backgroundColor: t.primary, justifyContent: 'space-between' },
  entranceShade: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: t.imageScrim + 'B3' },
  entranceTop: { padding: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  badge: { fontSize: 10, lineHeight: 16, letterSpacing: 1, color: t.onImage, backgroundColor: t.imageScrim + 'E6', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12 },
  status: { fontSize: 11, color: t.onImage },
  entranceContent: { padding: 22, gap: 6, backgroundColor: 'rgba(47,35,20,0.5)' },
  name: { fontSize: 29, lineHeight: 40, color: t.onImage, fontWeight: '500' }, gardenTitle: { fontSize: 14, lineHeight: 24, color: t.onImage },
  enterButton: { minHeight: 48, marginTop: 12, borderTopWidth: 1, borderColor: t.border + '40', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, enterText: { fontSize: 14, fontWeight: '500', color: t.onImage },
  routeLabel: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 8 }, prototypeNote: { fontSize: 11, lineHeight: 18, color: t.textMuted },
  routeTitle: { fontSize: 21, lineHeight: 28, color: t.primary },
  routeCount: { fontSize: 11, letterSpacing: 2, color: t.secondary, alignSelf: 'center' },
  stopLabel: { position: 'absolute', top: 8, gap: 3 },
  stopName: { fontSize: 17, lineHeight: 23 },
  nameAlignRight: { textAlign: 'right' },
  stopCaption: { fontSize: 10, lineHeight: 16, color: t.textMuted },
  groupLabel: { fontSize: 9, lineHeight: 12, letterSpacing: 1.5 },
  stopRow: { minHeight: 110 },
  stop: { position: 'absolute', top: 8, marginLeft: -25, width: 50, height: 50, borderRadius: 25, backgroundColor: t.surface, borderWidth: 1, borderColor: t.border, alignItems: 'center', justifyContent: 'center', boxShadow: '0px 3px 0px 0px #ddd6c5' },
  stopInset: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, borderColor: t.border, backgroundColor: t.surface, alignItems: 'center', justifyContent: 'center' },
  firstInset: { width: 46, height: 46, borderRadius: 23, borderColor: t.border, backgroundColor: 'transparent' },
  firstStop: { marginLeft: -30, width: 60, height: 60, borderRadius: 30, backgroundColor: t.primaryLight, borderWidth: 2, borderColor: t.primary },
  glowingStop: { backgroundColor: t.surfaceHigh, borderColor: t.border, boxShadow: '0px 0px 22px 7px rgba(214,177,90,0.45)' },
  number: { fontSize: 13, color: t.primary }, firstLabel: { position: 'absolute', top: 6, left: '63%', width: '35%', gap: 2 }, discovered: { fontSize: 11, color: t.secondary }, end: { padding: 24, textAlign: 'center', color: t.textMuted, fontSize: 12 },
}));
