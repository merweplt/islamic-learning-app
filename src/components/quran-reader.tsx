import { createThemedStyles, useAppTheme } from '@/hooks/use-theme';
import { AppText as Text } from '@/components/app-text';
import { appDesign as d } from '@/constants/theme';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Switch, View, type ScrollViewInstance } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useQuranFonts } from '@/hooks/use-quran-fonts';
import { getQuranFont } from '@/constants/quran-fonts';
import QuranFontPicker from './quran-font-picker';
import { getAvailableReciters, getVerses, type Reciter, type Verse } from '@/services/quran';
import { landscapes, readerSurahs, type ReaderPreferences } from '@/constants/reader';
import { toggleVerse, updateReaderPreferences, useLearning } from '@/hooks/use-learning';
import { useReaderAudio } from '@/hooks/use-reader-audio';
import { usePilotSurah } from '@/hooks/use-analytics-pilot';
import { Button, goBack, useAppStyles, StorageStatus } from './app-ui';
import ReaderBackground from './reader-background';

type SupportedSurah = typeof readerSurahs[number];
function ReaderButton({ label, onPress, disabled, selected }: { label: string; onPress: () => void; disabled?: boolean; selected?: boolean }) {
  const styles = useScreenStyles();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled, selected: !!selected }} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.tool, selected && styles.selectedTool, (pressed || disabled) && { opacity: 0.45 }]}><Text style={styles.toolText}>{label}</Text></Pressable>;
}
export default function QuranReader() {
  const s = useAppStyles();
  const { colors: t } = useAppTheme();
  const [fontLoaded, fontError] = useQuranFonts();
  const params = useLocalSearchParams<{ sure?: string; ayet?: string; devam?: string }>();
  const { data, ready, error } = useLearning();
  const surah = readerSurahs.find(s => s.number === Number(params.sure));
  if (!fontLoaded || fontError) return <SafeAreaView style={s.screen}><View style={s.page}>
    <Button title="Geri dön" onPress={goBack} secondary />
    {fontError ? <Text accessibilityRole="alert" style={s.error}>Kur’an-ı Kerim yazı tipi yüklenemedi. Sure listesine dönüp yeniden açabilirsin.</Text> : <><ActivityIndicator color={t.text} /><Text style={s.body}>Kur’an-ı Kerim yazı tipi hazırlanıyor…</Text></>}
  </View></SafeAreaView>;
  if (!ready || error) return <SafeAreaView style={s.screen}><View style={s.page}><Button title="Geri dön" onPress={goBack} secondary /><StorageStatus /></View></SafeAreaView>;
  if (!surah) return <SafeAreaView style={s.screen}><View style={s.page}><Text style={s.heading}>Sure bulunamadı.</Text><Text style={s.body}>114 sure arasından okumak istediğini seçebilirsin.</Text><Button title="Surelere dön" onPress={() => router.replace('/kuran')} /></View></SafeAreaView>;
  const last = data.lastRead?.surah === surah.number ? data.lastRead : null;
  const initialAyah = params.devam === '1' && last ? last.ayah : Number(params.ayet) || 1;
  const initialSeconds = params.devam === '1' && last?.reciter === data.reader.reciter ? last.seconds : 0;
  return <ReaderResource key={`${surah.number}:${data.reader.reciter}`} surah={surah} initialAyah={initialAyah} initialSeconds={initialSeconds} preferences={data.reader} />;
}
function ReaderResource({ surah, initialAyah, initialSeconds, preferences }: { surah: SupportedSurah; initialAyah: number; initialSeconds: number; preferences: ReaderPreferences }) {
  const s = useAppStyles();
  const styles = useScreenStyles();
  const { colors: t } = useAppTheme();
  const [start] = useState({ initialAyah, initialSeconds });
  const [result, setResult] = useState<{ verses: Verse[]; reciters: Reciter[] } | null>(null);
  const [error, setError] = useState(''); const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true; const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), 25000);
    (async () => {
      const reciters = await getAvailableReciters(controller.signal);
      if (!reciters.some(r => r.id === preferences.reciter)) throw new Error('Seçtiğin kişinin ses kaydı şu anda kullanılamıyor.');
      const verses = await getVerses(surah, controller.signal, preferences.reciter);
      if (alive) setResult({ verses, reciters });
    })().catch(e => { if (alive) setError(e instanceof Error && e.name === 'AbortError' ? 'İçerik yüklemesi zaman aşımına uğradı.' : e instanceof TypeError ? 'Kur’an servisine ulaşılamadı. İnternet bağlantını kontrol et.' : e instanceof Error ? e.message : 'Okuma içeriği yüklenemedi.'); }).finally(() => clearTimeout(timer));
    return () => { alive = false; controller.abort(); clearTimeout(timer); };
  }, [surah, preferences.reciter, attempt]);
  if (result) return <ReaderContent surah={surah} verses={result.verses} reciters={result.reciters} initialAyah={start.initialAyah} initialSeconds={start.initialSeconds} preferences={preferences} />;
  return <View style={styles.screen}><ReaderBackground scene={preferences.landscape} automatic={false} onScene={() => {}} /><SafeAreaView style={styles.loading}><Button title="Geri dön" secondary onPress={goBack} /><View style={styles.loadingPanel}><Text style={s.heading}>{surah.title}</Text>{error ? <><Text style={s.error}>{error}</Text><Text style={s.body}>İnternet bağlantını kontrol et. Metin veya ses eksikse yerine örnek içerik gösterilmez.</Text><Button title="Yeniden dene" onPress={() => { setError(''); setAttempt(n => n + 1); }} /><Button title="Varsayılan sesi seç" secondary onPress={() => { void updateReaderPreferences({ reciter: 'ar.alafasy' }).catch(() => setError('Tercih kaydedilemedi.')); }} /></> : <><ActivityIndicator color={t.text} /><Text style={s.small}>Ayetler, meal ve ses hazırlanıyor…</Text></>}</View></SafeAreaView></View>;
}
function ReaderContent({ surah, verses, reciters, initialAyah, initialSeconds, preferences }: { surah: SupportedSurah; verses: Verse[]; reciters: Reciter[]; initialAyah: number; initialSeconds: number; preferences: ReaderPreferences }) {
  usePilotSurah(surah.number);
  const { dark, colors: t } = useAppTheme();
  const s = useAppStyles();
  const styles = useScreenStyles();
  const { data } = useLearning(); const [settings, setSettings] = useState(false); const [message, setMessage] = useState(''); const [seekWidth, setSeekWidth] = useState(280);
  const { index, status, error, select, toggle, seek } = useReaderAudio(verses, surah.number, initialAyah, initialSeconds, preferences);
  const verse = verses[index]; const favorite = data.savedVerses.some(v => v.surah === surah.number && v.ayah === verse.numberInSurah);
  const font = getQuranFont(preferences.writingStyle);
  const arabicFontSize = Math.round(preferences.fontSize * font.readerScale);
  const scroll = useCallback((view: ScrollViewInstance | null) => { view?.scrollTo({ y: 0, animated: false }); }, []);
  const update = useCallback((patch: Partial<ReaderPreferences>) => { void updateReaderPreferences(patch).catch(() => setMessage('Tercihin kaydedilemedi. Yeniden dene.')); }, []);
  const changeScene = useCallback((landscape: number) => { update({ landscape }); }, [update]);
  const progress = status.duration > 0 ? Math.min(1, status.currentTime / status.duration) : 0;
  const time = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
  return <View style={styles.screen}><StatusBar style={dark ? 'light' : 'dark'} /><ReaderBackground scene={preferences.landscape} automatic={preferences.autoLandscape} onScene={changeScene} />
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}><ReaderButton label="‹ Geri" onPress={goBack} /><View style={styles.headerTitle}><Text style={styles.surahTitle}>{surah.title}</Text><Text style={styles.caption}>{verse.numberInSurah} / {verses.length} AYET</Text></View><ReaderButton label={favorite ? 'Kaydedildi' : 'Kaydet'} selected={favorite} onPress={() => { void toggleVerse(surah.number, verse.numberInSurah).catch(() => setMessage('Ayet kaydedilemedi. Yeniden dene.')); }} /></View>
      <View style={styles.readingTools}><ReaderButton label="Sayfa sayfa oku" onPress={() => router.replace({ pathname: '/oku', params: { sure: surah.number, ayet: verse.numberInSurah } })} /></View>
      <ScrollView ref={scroll} key={index} style={s.flex} contentContainerStyle={styles.readingContent} showsVerticalScrollIndicator={false}>
        <View style={styles.verseContent}><View style={styles.verseMeta}><Text style={styles.panelCaption}>{surah.title.toLocaleUpperCase('tr')} · {verse.numberInSurah}. AYET</Text><View style={styles.panelRule} /></View>
          <Text testID="reader-arabic" selectable style={[styles.arabic, { fontFamily: font.family, fontSize: arabicFontSize, lineHeight: Math.ceil(arabicFontSize * font.lineHeight), paddingVertical: Math.ceil(arabicFontSize * 0.3) }]}>{verse.arabic}</Text>
          <View style={styles.translationRule} />
          <Text style={styles.panelCaption}>{preferences.language === 'en' ? 'ENGLISH · M. M. PICKTHALL' : 'TÜRKÇE MEAL · DİYANET İŞLERİ'}</Text>
          <Text testID="reader-meal" selectable style={[styles.translation, { fontSize: Math.round(preferences.fontSize * 0.56), lineHeight: Math.round(preferences.fontSize * 0.96) }]}>{preferences.language === 'en' ? (verse.english ?? 'English translation is currently unavailable.') : verse.meal}</Text>
        </View>
        <View style={styles.readingTools}><ReaderButton label="A−" disabled={preferences.fontSize <= 22} onPress={() => update({ fontSize: Math.max(22, preferences.fontSize - 2) })} /><ReaderButton label="A+" disabled={preferences.fontSize >= 46} onPress={() => update({ fontSize: Math.min(46, preferences.fontSize + 2) })} /><ReaderButton label="Manzara" onPress={() => changeScene((preferences.landscape + 1) % landscapes.length)} /><ReaderButton label="Ayarlar" selected={settings} onPress={() => setSettings(v => !v)} /></View>
        {settings && <View style={styles.settings}>
          <Text style={styles.settingsTitle}>Dinleme tercihleri</Text>
          <QuranFontPicker value={preferences.writingStyle} onChange={writingStyle => update({ writingStyle })} />
          <View style={s.between}><Text style={styles.settingLabel}>Manzara otomatik değişsin</Text><Switch trackColor={{ true: t.primary, false: t.surfaceHigh }} thumbColor={t.onPrimary} accessibilityLabel="Manzaraları otomatik değiştir" value={preferences.autoLandscape} onValueChange={autoLandscape => update({ autoLandscape })} /></View>
          <Text style={styles.settingNote}>Manzaralar 20 saniyede bir değişir. Hareket azaltma açıkken geçiş animasyonu kullanılmaz.</Text>
          <Text style={styles.settingsTitle}>Kur’an’ı seslendiren</Text>{reciters.map(reciter => <ReaderButton key={reciter.id} label={reciter.title} selected={preferences.reciter === reciter.id} onPress={() => { router.setParams({ ayet: index + 1, devam: '0' }); update({ reciter: reciter.id }); }} />)}
          <View style={s.wrap}><ReaderButton label={preferences.repeat ? 'Tekrar açık' : 'Ayet tekrarı'} selected={preferences.repeat} onPress={() => update({ repeat: !preferences.repeat })} /><ReaderButton label={`${preferences.rate}× hız`} onPress={() => { const rates = [0.75, 1, 1.25, 1.5]; update({ rate: rates[(rates.indexOf(preferences.rate) + 1) % rates.length] }); }} /><ReaderButton label={preferences.muted ? 'Sesi aç' : 'Sessize al'} selected={preferences.muted} onPress={() => update({ muted: !preferences.muted })} /></View>
          <Text style={styles.settingNote}>Metin: Tanzil / Al Quran Cloud. Meal: Diyanet İşleri; English: M. M. Pickthall. Ses: {reciters.find(r => r.id === preferences.reciter)?.title}. Kaynak ve kullanım bilgileri Profil → Kaynaklar ekranında.</Text>
        </View>}
      </ScrollView>
      <View style={styles.player}>
        {!!(error || message) && <Text accessibilityRole="alert" style={styles.error}>{error || message}</Text>}
        <View style={styles.progressInfo}><Text style={styles.caption}>{time(status.currentTime)}</Text><Text style={styles.caption}>{!status.isLoaded || status.isBuffering ? 'SES YÜKLENİYOR…' : 'AYETİ DİNLE'}</Text><Text style={styles.caption}>{time(status.duration)}</Text></View>
        <Pressable accessibilityRole="adjustable" accessibilityLabel="Dinleme ilerlemesi" accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }} accessibilityActions={[{ name: 'increment', label: 'Beş saniye ileri' }, { name: 'decrement', label: 'Beş saniye geri' }]} onAccessibilityAction={event => seek(Math.max(0, Math.min(status.duration, status.currentTime + (event.nativeEvent.actionName === 'increment' ? 5 : -5))))} onPress={event => { if (status.duration > 0) seek(Math.max(0, Math.min(1, event.nativeEvent.locationX / seekWidth)) * status.duration); }} onLayout={event => setSeekWidth(event.nativeEvent.layout.width)} style={styles.seekTouch}><View style={styles.seekTrack}><View style={[styles.seekFill, { width: `${progress * 100}%` }]} /></View></Pressable>
        <View style={styles.controls}><ReaderButton label="‹ Önceki" disabled={index === 0} onPress={() => select(index - 1, status.playing)} /><Pressable accessibilityRole="button" accessibilityLabel={status.playing ? 'Tilaveti duraklat' : 'Tilaveti oynat'} onPress={toggle} style={styles.play}><Text style={styles.playText}>{status.playing ? 'Duraklat' : error ? 'Tekrar dene' : 'Dinle'}</Text></Pressable><ReaderButton label="Sonraki ›" disabled={index === verses.length - 1} onPress={() => select(index + 1, status.playing)} /></View>
        <View style={styles.surahProgress}><View style={[styles.surahProgressFill, { width: `${(index + 1) / verses.length * 100}%` }]} /></View>
        <Text style={styles.footerCaption}>SURE İLERLEMESİ · {index + 1}/{verses.length} · KONUMUN OTOMATİK KAYDEDİLİR</Text>
      </View>
    </SafeAreaView>
  </View>;
}
const useScreenStyles = createThemedStyles(t => StyleSheet.create({
  screen: { flex: 1, backgroundColor: t.background }, safe: { flex: 1, width: '100%', maxWidth: d.width.reading, alignSelf: 'center' }, header: { paddingHorizontal: 18, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }, headerTitle: { flex: 1, alignItems: 'center', gap: 4, backgroundColor: t.background + 'E6', borderRadius: 16, padding: 8 }, surahTitle: { fontFamily: d.type.serif, color: t.text, fontSize: 20, lineHeight: 28, fontWeight: '500' }, caption: { color: t.text, fontSize: 9, lineHeight: 15, letterSpacing: 1.1 }, tool: { minHeight: 44, paddingHorizontal: 12, paddingVertical: 12, borderRadius: 16, backgroundColor: t.surfaceLow + 'F2', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: t.border + '25' }, selectedTool: { backgroundColor: t.surfaceHigh, borderColor: t.border + '99' }, toolText: { color: t.text, fontSize: 12, lineHeight: 18, fontWeight: '500' },
  readingContent: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 22, paddingVertical: 12, gap: 14 }, verseContent: { paddingVertical: 16, paddingHorizontal: 16, gap: 14 }, verseMeta: { alignItems: 'center', gap: 16 }, panelCaption: { fontSize: 9, lineHeight: 17, color: t.onImage, letterSpacing: 1.5, textAlign: 'center', textShadowColor: t.imageScrim, textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 2 }, panelRule: { height: 1, width: 32, backgroundColor: t.surfaceHigh }, arabic: { fontWeight: '400', fontStyle: 'normal', color: t.onImage, textAlign: 'right', writingDirection: 'rtl', includeFontPadding: true, flexShrink: 0, textShadowColor: t.imageScrim, textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 3 }, translationRule: { height: 1, backgroundColor: t.surfaceHigh + '70', marginHorizontal: 24 }, translation: { color: t.onImage, textShadowColor: t.imageScrim, textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 8, textAlign: 'center' }, readingTools: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  settings: { backgroundColor: t.surfaceLow, borderRadius: d.radius.card, padding: 20, gap: 18, borderWidth: 1, borderColor: t.border + '25' }, settingsTitle: { fontFamily: d.type.serif, color: t.primary, fontSize: 17, lineHeight: 24, fontWeight: '600' }, settingLabel: { color: t.text, fontSize: 13, lineHeight: 21, flex: 1 }, settingNote: { color: t.textMuted, fontSize: 11, lineHeight: 19 },
  player: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12, gap: 8, backgroundColor: t.surfaceLow + 'F2', borderTopWidth: 1, borderColor: t.border + '20' }, progressInfo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, seekTouch: { minHeight: 28, justifyContent: 'center', width: 280, maxWidth: '100%', alignSelf: 'center' }, seekTrack: { height: 4, borderRadius: 2, backgroundColor: t.border, overflow: 'hidden' }, seekFill: { height: 4, backgroundColor: t.primary, borderRadius: 2 }, controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14 }, play: { minHeight: 56, minWidth: 100, borderRadius: 28, paddingHorizontal: 22, backgroundColor: t.surface, alignItems: 'center', justifyContent: 'center' }, playText: { color: t.text, fontSize: 15, fontWeight: '700' }, surahProgress: { marginTop: 12, height: 2, backgroundColor: t.surfaceLow + '20' }, surahProgressFill: { height: 2, backgroundColor: t.primary }, footerCaption: { textAlign: 'center', fontSize: 8, lineHeight: 16, letterSpacing: 0.5, color: t.text }, error: { fontSize: 12, lineHeight: 19, color: t.text }, loading: { flex: 1, justifyContent: 'center', padding: 24, gap: 24 }, loadingPanel: { backgroundColor: t.surfaceLow + 'ed', borderRadius: 26, padding: 24, gap: 20 },
}));
