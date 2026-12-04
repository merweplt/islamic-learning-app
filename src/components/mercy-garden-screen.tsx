import { createThemedStyles, useAppTheme } from '@/hooks/use-theme';
import { AppText as Text } from '@/components/app-text';
import { Image } from 'expo-image';
import { Link, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, type DimensionValue } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { designImages } from '@/constants/design-images';
import { mercyDetails, mercySources, type MercyObject } from '@/constants/mercy-discovery';
import { discoverMercyObject, loadMercyDiscovery, useMercyDiscovery } from '@/hooks/use-mercy-discovery';
import { DesignIcon, useDesignStyles } from './design-ui';
import MercyGardenArt from './mercy-garden-art';

const objects: { id: MercyObject; label: string; left: DimensionValue; top: DimensionValue; width: DimensionValue; height: DimensionValue }[] = [
  { id: 'gate', label: 'Kapıdaki Er-Rahmân yazısı', left: '9%', top: '10%', width: '20%', height: '38%' },
  { id: 'fountain', label: 'Çeşme, ismin anlamını keşfet', left: '40%', top: '37%', width: '22%', height: '29%' },
  { id: 'book', label: 'Kitap, dinî kaynakları aç', left: '69%', top: '64%', width: '22%', height: '23%' },
  { id: 'bird', label: 'Kuşun su kabını doldur', left: '12%', top: '68%', width: '18%', height: '19%' },
  { id: 'flower', label: 'Çiçeği sula', left: '73%', top: '25%', width: '15%', height: '28%' },
];

export default function MercyGardenScreen() {
  const ui = useDesignStyles();
  const styles = useScreenStyles();
  const { colors: t } = useAppTheme();
  const progress = useMercyDiscovery();
  const [viewportWidth, setViewportWidth] = useState(360);
  const [selected, setSelected] = useState<MercyObject | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [imageFailed, setImageFailed] = useState(false);
  const sceneWidth = Math.max(720, Math.min(viewportWidth, 1000));
  const detail = selected ? mercyDetails[selected] : null;

  async function touch(object: MercyObject) {
    if (saving) return;
    setSelected(object);
    setSaveError('');
    setSaving(true);
    try { await discoverMercyObject(object); }
    catch { setSaveError('Bu keşif kaydedilemedi. Nesneye yeniden dokunarak deneyebilirsin.'); }
    finally { setSaving(false); }
  }

  return <SafeAreaView style={ui.screen} edges={['top', 'left', 'right']}>
    <View style={styles.header}>
      <Pressable accessibilityRole="button" onPress={() => router.setParams({ kesif: 'yol' })} style={styles.back}><Text style={styles.backText}>‹ Keşif yolu</Text></Pressable>
      <Text style={styles.progress}>{progress.ready && !progress.error ? `${progress.completed ? 1 : 0}/99` : '—/99'}</Text>
    </View>
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.intro}><Text style={ui.eyebrow}>ER-RAHMÂN</Text><Text style={ui.title}>Merhamet Bahçesi</Text><Text style={ui.small}>Bahçeyi yana kaydır. Merak ettiğin nesneye dokun.</Text></View>
      <View onLayout={event => setViewportWidth(event.nativeEvent.layout.width)} style={styles.viewport}>
        <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={styles.sceneScroll}>
          <View style={[styles.scene, { width: sceneWidth, height: sceneWidth * 0.7 }]}>
            {!imageFailed && <Image source={designImages.garden[0]} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} cachePolicy="disk" onError={() => setImageFailed(true)} />}
            <View pointerEvents="none" style={styles.atmosphere} />
            <MercyGardenArt wateredBird={progress.visited.includes('bird')} wateredFlower={progress.visited.includes('flower')} />
            <Text pointerEvents="none" style={styles.gateName}>Er-Rahmân</Text>
            {objects.map(object => <Pressable key={object.id} disabled={saving || !progress.ready || !!progress.error} accessibilityRole="button" accessibilityLabel={object.label} accessibilityState={{ disabled: saving || !progress.ready || !!progress.error }} onPress={() => void touch(object.id)}
              style={({ pressed }) => [styles.object, { left: object.left, top: object.top, width: object.width, height: object.height }, selected === object.id && styles.selected, pressed && styles.touched]}>
              <View style={[styles.spark, progress.visited.includes(object.id) && styles.discoveredSpark]} />
            </Pressable>)}
            {progress.completed && <View pointerEvents="none" style={styles.fireflies}><Text style={styles.firefly}>✦</Text><Text style={styles.firefly}>✧</Text><Text style={styles.firefly}>✦</Text></View>}
          </View>
        </ScrollView>
      </View>
      {!progress.ready && <Text style={ui.small}>Bahçedeki keşfin yükleniyor…</Text>}
      {progress.error && <View style={styles.feedback}><Text style={ui.small}>{progress.error}</Text><Pressable accessibilityRole="button" onPress={() => void loadMercyDiscovery()} style={styles.back}><Text style={styles.backText}>Yeniden yükle</Text></Pressable></View>}
      {progress.completed && <View style={styles.feedback} accessibilityLiveRegion="polite"><DesignIcon name="garden" color={t.secondary} /><View style={ui.flex}><Text style={ui.label}>İlk durağın ışıldıyor.</Text><Text style={ui.small}>Keşfin kaydedildi · 1/99. Işık yalnızca oyun ilerlemeni gösterir.</Text></View></View>}
      <Text style={styles.caption}>Bu bahçe bir keşif mekânıdır. Allah’ı veya ilahî sıfatları görsel olarak temsil etmez. Kuş ve çiçek soruları dinî alıntı değildir.</Text>
    </ScrollView>
    {detail && <View style={styles.sheetLayer}>
      <Pressable accessibilityRole="button" accessibilityLabel="Bilgi penceresini kapat" onPress={() => setSelected(null)} style={StyleSheet.absoluteFill} />
      <View style={styles.sheet} accessibilityViewIsModal>
        <View style={styles.sheetHeader}><Text style={[ui.eyebrow, ui.flex]}>{detail.label}</Text><Pressable accessibilityRole="button" accessibilityLabel="Bahçeye dön" onPress={() => setSelected(null)} style={styles.close}><Text style={styles.backText}>Kapat</Text></Pressable></View>
        <ScrollView contentContainerStyle={styles.sheetContent}>
          {'arabic' in detail && <Text style={styles.arabic} accessibilityLabel="Er-Rahmân, Arapça yazılışı">{detail.arabic}</Text>}
          <Text style={ui.heading}>{detail.title}</Text><Text style={ui.body}>{detail.body}</Text>
          {'reference' in detail && <Text style={ui.small}>{detail.reference}</Text>}
          {'source' in detail ? <>
            <Link href={detail.source.url} target="_blank" style={styles.sourceLink}>{detail.source.title} ↗</Link>
            {selected === 'book' && <Link href={mercySources.quran.url} target="_blank" style={styles.sourceLink}>{mercySources.quran.title} ↗</Link>}
          </> : <Text style={ui.small}>Bu soru uygulama için hazırlanmış bir düşünme davetidir.</Text>}
          {saving && <Text style={ui.small}>Keşfin kaydediliyor…</Text>}
          {saveError !== '' && <Text accessibilityLiveRegion="polite" style={ui.body}>{saveError}</Text>}
          {progress.completed && <Text style={styles.success} accessibilityLiveRegion="polite">Merhamet Bahçesi’ndeki keşfin kaydedildi. Yolunda ilk durak ışıldıyor.</Text>}
          <Pressable accessibilityRole="button" onPress={() => setSelected(null)} style={ui.action}><Text style={ui.actionText}>Bahçeye Dön</Text></Pressable>
        </ScrollView>
      </View>
    </View>}
  </SafeAreaView>;
}
const useScreenStyles = createThemedStyles(t => StyleSheet.create({
  header: { minHeight: 56, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, back: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 }, backText: { fontSize: 14, fontWeight: '500', color: t.primary }, progress: { fontSize: 13, color: t.secondary },
  content: { paddingBottom: 28, gap: 16 }, intro: { paddingHorizontal: 24, gap: 6 },
  viewport: { backgroundColor: t.surfaceHigh, overflow: 'hidden' }, sceneScroll: { flexGrow: 1, justifyContent: 'center' }, scene: { backgroundColor: t.surfaceHigh }, atmosphere: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(213,223,182,0.38)' },
  gateName: { position: 'absolute', left: '14.3%', top: '26.3%', width: '9.4%', textAlign: 'center', fontSize: 11, lineHeight: 18, fontWeight: '600', color: t.text },
  object: { position: 'absolute', borderRadius: 24, borderWidth: 2, borderColor: 'transparent' }, selected: { borderColor: t.border + '80', backgroundColor: t.surface + '15' }, touched: { backgroundColor: t.surfaceHigh + '30' }, spark: { position: 'absolute', right: 8, top: 8, width: 8, height: 8, borderRadius: 4, backgroundColor: t.surface, boxShadow: '0px 0px 10px 3px rgba(255,234,170,0.5)' }, discoveredSpark: { backgroundColor: t.surfaceHigh, boxShadow: 'none' },
  fireflies: { position: 'absolute', left: '32%', right: '30%', top: '16%', flexDirection: 'row', justifyContent: 'space-between' }, firefly: { fontSize: 28, color: t.onPrimary }, feedback: { marginHorizontal: 24, flexDirection: 'row', gap: 12, alignItems: 'center' }, caption: { marginHorizontal: 24, fontSize: 11, lineHeight: 18, color: t.textMuted },
  sheetLayer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(18,31,23,0.28)', justifyContent: 'flex-end' }, sheet: { width: '100%', maxWidth: 520, maxHeight: '75%', alignSelf: 'center', borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: t.background, overflow: 'hidden' }, sheetHeader: { paddingHorizontal: 24, paddingTop: 8, flexDirection: 'row', alignItems: 'center', gap: 12 }, close: { minHeight: 44, minWidth: 52, justifyContent: 'center', alignItems: 'center' }, sheetContent: { padding: 24, paddingTop: 8, gap: 16 }, arabic: { fontSize: 40, lineHeight: 68, textAlign: 'center', color: t.primary, writingDirection: 'rtl' }, sourceLink: { fontSize: 12, lineHeight: 20, color: t.secondary, textDecorationLine: 'underline', paddingVertical: 8 }, success: { fontSize: 13, lineHeight: 22, color: t.primary },
}));
