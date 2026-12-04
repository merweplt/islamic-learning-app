import { createThemedStyles, useAppTheme } from '@/hooks/use-theme';
import { AppText as Text, AppTextInput as TextInput } from '@/components/app-text';
import { appDesign as d } from '@/constants/theme';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, View, type ViewStyle, type ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuranFonts } from '@/hooks/use-quran-fonts';
import { usePilotSurah } from '@/hooks/use-analytics-pilot';
import { getQuranFont } from '@/constants/quran-fonts';
import QuranFontPicker from './quran-font-picker';
import { StatusBar } from 'expo-status-bar';
import { readerSurahs } from '@/constants/reader';
import { getAyahPage, getBookPage, type BookPage } from '@/services/quran';
import { saveBookPosition, updateReaderPreferences, useLearning } from '@/hooks/use-learning';
import { Button, goBack, useAppStyles, StorageStatus } from './app-ui';

export default function QuranBookReader() {
  const s = useAppStyles();
  const { colors: t } = useAppTheme();
  const params = useLocalSearchParams<{ sure?: string; ayet?: string; sayfa?: string }>();
  const [loaded, fontError] = useQuranFonts();
  const { ready, error } = useLearning();
  if (!loaded || fontError || !ready || error) return <SafeAreaView style={s.screen}><View style={s.page}><Button title="Geri dön" secondary onPress={goBack} /><StorageStatus />{fontError ? <Text style={s.error}>Kur’an-ı Kerim yazı tipi yüklenemedi. Yeniden açmayı dene.</Text> : <ActivityIndicator color={t.text} />}</View></SafeAreaView>;
  return <BookContent key={`${params.sure}:${params.ayet}:${params.sayfa}`} initialPage={Number(params.sayfa)} surah={Number(params.sure) || 1} ayah={Number(params.ayet) || 1} />;
}

function BookContent({ initialPage, surah, ayah }: { initialPage: number; surah: number; ayah: number }) {
  const { dark } = useAppTheme();
  const s = useAppStyles();
  const styles = useScreenStyles();
  const { colors: t } = useAppTheme();
  const { data } = useLearning();
  const [page, setPage] = useState(Number.isInteger(initialPage) && initialPage >= 1 && initialPage <= 604 ? initialPage : 0);
  const [result, setResult] = useState<BookPage | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [jump, setJump] = useState('');
  const [settings, setSettings] = useState(false);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const touch = useRef({ x: 0, y: 0, at: 0 });
  const content = result?.number === page ? result : null;
  const [openedSurah, setOpenedSurah] = useState<number>();
  usePilotSurah(openedSurah);
  const { mode, fontSize } = data.reader;
  const font = getQuranFont(data.reader.writingStyle);
  const arabicSize = Math.round(fontSize * font.bookScale);
  useEffect(() => {
    const controller = new AbortController(); let alive = true;
    const timer = setTimeout(() => controller.abort(), 25000);
    (async () => {
      if (!page) { const resolved = await getAyahPage(surah, ayah, controller.signal); if (alive) setPage(resolved); return; }
      const loaded = await getBookPage(page, controller.signal);
      if (!alive) return;
      setResult(loaded);
      const first = loaded.verses[0];
      setOpenedSurah(current => current ?? (initialPage > 0 ? first.surah : surah));
      void saveBookPosition({ page, surah: first.surah, ayah: first.numberInSurah }).catch(() => { if (alive) setMessage('Sayfa konumun kaydedilemedi.'); });
    })().catch(() => { if (alive) setError('Sayfa yüklenemedi. İnternet bağlantını kontrol edip yeniden dene.'); }).finally(() => clearTimeout(timer));
    return () => { alive = false; controller.abort(); clearTimeout(timer); };
  }, [page, surah, ayah, attempt, initialPage]);
  const turn = (next: number) => { if (next < 1 || next > 604 || next === page) return; setError(''); setMessage(''); setPage(next); };
  const update = (patch: Parameters<typeof updateReaderPreferences>[0]) => { void updateReaderPreferences(patch).catch(() => setMessage('Okuma tercihin kaydedilemedi.')); };
  const first = content?.verses[0];
  const last = content?.verses[content.verses.length - 1];
  const groups = content?.verses.reduce<{ surah: number; verses: BookPage['verses'] }[]>((all, verse) => {
    if (all[all.length - 1]?.surah !== verse.surah) all.push({ surah: verse.surah, verses: [] });
    all[all.length - 1].verses.push(verse); return all;
  }, []) ?? [];
  return <SafeAreaView style={styles.screen}><StatusBar style={dark ? 'light' : 'dark'} />
    <View style={styles.header}><SmallButton title="‹ Geri" onPress={goBack} /><View style={s.flex}><Text style={styles.title}>Kur’an-ı Kerîm</Text><Text style={styles.caption}>{page ? `Kur’an-ı Kerim · ${page} / 604` : 'Sayfa hazırlanıyor'}</Text></View><SmallButton title="Dinle" disabled={!first} onPress={() => { if (first) router.replace({ pathname: '/okuyucu', params: { sure: first.surah, ayet: first.numberInSurah } }); }} /></View>
    <View style={styles.modes}>{([{ mode: 'arabic', title: 'Arapça' }, { mode: 'translation', title: 'Türkçe meal' }, { mode: 'both', title: 'Birlikte' }] as const).map(option => <SmallButton key={option.mode} title={option.title} selected={mode === option.mode} onPress={() => update({ mode: option.mode, language: 'tr' })} />)}<SmallButton title="Ayarlar" selected={settings} onPress={() => { setSettings(value => !value); scrollRef.current?.scrollTo({ y: 0, animated: false }); }} /></View>
    <ScrollView ref={scrollRef} key={page} testID="book-scroll" style={[s.flex, Platform.OS === 'web' && ({ touchAction: 'pan-y' } as ViewStyle)]} contentContainerStyle={styles.page} onTouchStart={event => { const point = event.nativeEvent.touches[0] ?? event.nativeEvent; touch.current = { x: point.pageX, y: point.pageY, at: Date.now() }; }} onTouchEnd={event => { const point = event.nativeEvent.changedTouches[0] ?? event.nativeEvent; const dx = point.pageX - touch.current.x; const dy = point.pageY - touch.current.y; if (Math.abs(dx) > 80 && Math.abs(dy) < 60 && Date.now() - touch.current.at < 700 && content) turn(page + (dx > 0 ? 1 : -1)); }}>
      {settings && <View style={{ padding: 16, marginBottom: 12, gap: 16, backgroundColor: t.surface, borderRadius: 16 }}>
        <QuranFontPicker value={data.reader.writingStyle} onChange={writingStyle => update({ writingStyle })} />
        <View style={styles.modes}><SmallButton title="A−" disabled={fontSize <= 22} onPress={() => update({ fontSize: Math.max(22, fontSize - 2) })} /><Text style={styles.caption}>Yazı boyutu</Text><SmallButton title="A+" disabled={fontSize >= 46} onPress={() => update({ fontSize: Math.min(46, fontSize + 2) })} /></View>
      </View>}
      {error ? <View style={styles.notice}><Text accessibilityRole="alert" style={s.error}>{error}</Text><Button title="Yeniden dene" onPress={() => { setError(''); setAttempt(n => n + 1); }} /></View> : !content ? <View style={styles.notice}><ActivityIndicator color={t.text} /><Text style={s.body}>Sayfa yükleniyor…</Text></View> : <View testID="book-page" style={styles.paper}>
        <Text style={styles.caption}>{mode === 'translation' ? 'TÜRKÇE MEAL · DİYANET İŞLERİ' : 'SAYFA SAYFA OKUMA'}</Text>
        {groups.map(group => <View key={group.surah} style={styles.section}>
          <Text style={styles.surah}>{readerSurahs[group.surah - 1].title}</Text>
          {mode === 'arabic' ? <Text testID="book-arabic" selectable style={[styles.arabic, { fontFamily: font.family, fontSize: arabicSize, lineHeight: Math.ceil(arabicSize * font.lineHeight), paddingVertical: 12 }]}>{group.verses.map(verse => <Text key={verse.number}>{verse.arabic}{' '}<Text style={{ fontSize: Math.round(arabicSize * 0.65) }}>﴿{String(verse.numberInSurah).replace(/\d/g, digit => '٠١٢٣٤٥٦٧٨٩'[Number(digit)])}﴾</Text>{' '}</Text>)}</Text> : group.verses.map(verse => <View key={verse.number} testID="book-verse" style={styles.verse}>
            {mode === 'both' && <Text selectable style={[styles.arabic, { fontFamily: font.family, fontSize: arabicSize, lineHeight: Math.ceil(arabicSize * font.lineHeight), paddingVertical: 10 }]}>{verse.arabic}</Text>}
            <Text selectable style={[styles.meal, { fontSize: Math.round(fontSize * 0.62), lineHeight: Math.round(fontSize * 1.08) }]}><Text style={styles.verseNumber}>{verse.numberInSurah}. </Text>{verse.meal}</Text>
          </View>)}
        </View>)}
        <Text style={styles.pageNumber}>— {page} —</Text>
      </View>}
    </ScrollView>
    <View style={styles.footer}>{!!message && <Text accessibilityRole="alert" style={s.error}>{message}</Text>}
      <Text style={styles.caption}>{first && last ? `${readerSurahs[first.surah - 1].title} ${first.numberInSurah} – ${first.surah !== last.surah ? `${readerSurahs[last.surah - 1].title} ` : ''}${last.numberInSurah}` : '604 sayfalık Kur’an-ı Kerim düzeni'}</Text>
      <View style={styles.navigation}><SmallButton title="‹ Sonraki sayfa" disabled={!page || page >= 604} onPress={() => turn(page + 1)} /><Text style={styles.counter}>{page || '…'} / 604</Text><SmallButton title="Önceki sayfa ›" disabled={page <= 1} onPress={() => turn(page - 1)} /></View>
      <View style={styles.jump}><TextInput accessibilityLabel="Sayfa numarası" placeholder="1–604" placeholderTextColor={t.text} keyboardType="number-pad" value={jump} onChangeText={setJump} style={styles.input} /><SmallButton title="Sayfaya git" onPress={() => { const target = Number(jump); if (!Number.isInteger(target) || target < 1 || target > 604) { setMessage('1–604 arasında bir sayfa numarası yaz.'); return; } turn(target); setJump(''); }} /></View>
    </View>
  </SafeAreaView>;
}

function SmallButton({ title, onPress, selected, disabled }: { title: string; onPress: () => void; selected?: boolean; disabled?: boolean }) {
  const styles = useScreenStyles();
  const { colors: t } = useAppTheme();
  return <Pressable accessibilityRole="button" accessibilityState={{ selected: !!selected, disabled: !!disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.button, selected && styles.selected, (pressed || disabled) && { opacity: 0.45 }]}><Text style={[styles.buttonText, selected && { color: t.onPrimary }]}>{title}</Text></Pressable>;
}
const useScreenStyles = createThemedStyles(t => StyleSheet.create({
  screen: { flex: 1, backgroundColor: t.background }, header: { width: '100%', maxWidth: d.width.reading, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 10, gap: 14 }, title: { fontFamily: d.type.serif, color: t.text, fontSize: 18, textAlign: 'center', fontWeight: '600' }, caption: { color: t.textMuted, fontSize: 10, lineHeight: 18, textAlign: 'center', letterSpacing: 0.5 }, modes: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', paddingHorizontal: 10, paddingBottom: 10, gap: 5 }, button: { minHeight: 44, paddingHorizontal: 10, paddingVertical: 12, borderRadius: d.radius.control, justifyContent: 'center', backgroundColor: t.surface }, selected: { backgroundColor: t.primary }, buttonText: { color: t.text, fontSize: 12, textAlign: 'center', fontWeight: '500' }, page: { paddingHorizontal: 12, paddingVertical: 10, flexGrow: 1 }, paper: { width: '100%', maxWidth: d.width.reading, alignSelf: 'center', flexGrow: 1, backgroundColor: t.surfaceLow, paddingHorizontal: 22, paddingVertical: 24, borderColor: t.border, borderWidth: 1, borderRadius: 3 }, section: { gap: 16, paddingTop: 18 }, surah: { fontFamily: d.type.serif, color: t.text, textAlign: 'center', fontSize: 18, paddingVertical: 12, borderTopWidth: 1, borderBottomWidth: 1, borderColor: t.border }, arabic: { color: t.text, fontWeight: '400', textAlign: 'right', writingDirection: 'rtl', includeFontPadding: true }, verse: { gap: 12, paddingBottom: 18 }, meal: { color: t.text, textAlign: 'left' }, verseNumber: { color: t.primary, fontWeight: '600' }, pageNumber: { color: t.primary, textAlign: 'center', fontSize: 12, paddingTop: 26 }, footer: { width: '100%', maxWidth: d.width.reading, alignSelf: 'center', paddingHorizontal: 12, paddingVertical: 8, gap: 7, borderTopWidth: 1, borderColor: t.border }, navigation: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 }, counter: { color: t.text, fontSize: 11 }, jump: { flexDirection: 'row', justifyContent: 'center', gap: 8 }, input: { backgroundColor: t.surfaceLow, borderColor: t.border, borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, minHeight: 44, width: 86, color: t.text, textAlign: 'center' }, notice: { padding: 24, gap: 20 },
}));
