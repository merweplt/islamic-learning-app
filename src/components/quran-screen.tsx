import { createThemedStyles, useAppTheme } from '@/hooks/use-theme';
import { AppText as Text } from '@/components/app-text';
import { appDesign as d } from '@/constants/theme';
import { useState } from 'react';
import { router } from 'expo-router';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { readerSurahs } from '@/constants/reader';
import { useLearning } from '@/hooks/use-learning';
import { useTodayCopy } from '@/hooks/use-today-copy';
import { useQuranFonts } from '@/hooks/use-quran-fonts';
import { getQuranFont } from '@/constants/quran-fonts';
import { Button, Card, Empty, PageHeader, RowLink, SearchField, useAppStyles } from './app-ui';
import { DesignIcon } from './design-ui';
const searchable = (value: string) => value.toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f’‘']/g, '').replace(/ı/g, 'i');
export default function QuranScreen() {
  const s = useAppStyles();
  const styles = useScreenStyles();
  const { colors: t } = useAppTheme();
  const { data } = useLearning(); const { language } = useTodayCopy(); const en = language === 'en';
  const [fontsLoaded] = useQuranFonts(); const font = getQuranFont(data.reader.writingStyle);
  const [query, setQuery] = useState('');
  const filtered = readerSurahs.filter(surah => searchable(`${surah.number} ${surah.title} ${surah.englishName} ${surah.name}`).includes(searchable(query.trim())));
  return <SafeAreaView style={s.screen}><FlatList data={filtered} keyExtractor={surah => String(surah.number)} contentContainerStyle={s.page} keyboardShouldPersistTaps="handled" initialNumToRender={12} ListHeaderComponent={<View style={{ gap: 18 }}>
    <PageHeader title={en ? 'The Qur’an' : 'Kur’an-ı Kerîm ve Meal'} subtitle={en ? '114 surahs · Read, reflect and listen.' : '114 sure · Arapça metin, meal ve sesli tilavet.'} />
    {data.lastBookRead && <Card style={{ backgroundColor: t.surface }}><Text style={s.eyebrow}>{en ? 'CONTINUE READING' : 'KİTABINA DEVAM ET'}</Text><RowLink title={`Kur’an-ı Kerim · ${data.lastBookRead.page}. ${en ? 'page' : 'sayfa'}`} detail={en ? 'Continue your page by page reading' : 'Arapça veya Türkçe meal ile sayfa sayfa oku'} onPress={() => router.push({ pathname: '/oku', params: { sayfa: data.lastBookRead!.page } })} /></Card>}
    {data.lastRead && <Card><Text style={s.eyebrow}>{en ? 'CONTINUE LISTENING' : 'KALDIĞIN YERDEN'}</Text><RowLink title={`${readerSurahs.find(s => s.number === data.lastRead?.surah)?.title || 'Kur’an'} · ${data.lastRead.ayah}. ${en ? 'ayah' : 'ayet'}`} onPress={() => router.push({ pathname: '/okuyucu', params: { sure: data.lastRead!.surah, devam: '1' } })} /></Card>}
    <SearchField accessibilityLabel={en ? 'Search surahs' : 'Sure ara'} placeholder={en ? 'Surah name or number' : 'Sure adı veya numarası ara'} value={query} onChangeText={setQuery} />
    <Text accessibilityLiveRegion="polite" style={s.eyebrow}>{filtered.length} / 114 {en ? 'SURAHS' : 'SURE'}</Text>
    </View>} renderItem={({ item: surah }) => <View style={styles.surah}>
      <Pressable accessibilityRole="button" accessibilityLabel={surah.title} onPress={() => router.push({ pathname: '/oku', params: { sure: surah.number, ayet: 1 } })} style={({ pressed }) => [styles.read, pressed && s.dim]}>
        <View style={styles.number}><Text style={styles.numberText}>{surah.number}</Text></View>
        <View style={styles.name}><Text style={styles.title}>{surah.title}</Text><Text style={s.small}>{surah.numberOfAyahs} {en ? 'ayahs' : 'ayet'} · {en ? 'Read' : 'Oku'}</Text></View>
        <Text style={[styles.arabic, { fontFamily: fontsLoaded ? font.family : undefined, lineHeight: Math.ceil(24 * font.lineHeight) }]}>{surah.name}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`${surah.title} · ${en ? 'Listen' : 'Dinle'}`} onPress={() => router.push({ pathname: '/okuyucu', params: { sure: surah.number, ayet: 1 } })} style={({ pressed }) => [styles.listen, pressed && s.dim]}><DesignIcon name="sound" size={18} /><Text style={styles.listenText}>{en ? 'Listen' : 'Dinle'}</Text></Pressable>
    </View>}
    ItemSeparatorComponent={() => <View style={{ height: 10 }} />} ListEmptyComponent={<Empty title={en ? 'No surahs found' : 'Aramana uygun sure bulunamadı.'} detail={en ? 'Try another name or number.' : 'Farklı bir ad veya numara deneyebilirsin.'} />}
    ListFooterComponent={<View style={{ gap: 16, paddingTop: 20 }}><Text style={s.small}>{en ? 'Text, translations and audio need an internet connection.' : 'Metin, meal ve ses internet üzerinden yüklenir.'}</Text><Button title={en ? 'Sources and usage rights' : 'İçerik kaynakları ve kullanım koşulları'} secondary onPress={() => router.push('/kaynaklar')} /></View>} /></SafeAreaView>;
}
const useScreenStyles = createThemedStyles(t => StyleSheet.create({
  surah: { borderWidth: 1, borderColor: t.border, borderRadius: d.radius.card, backgroundColor: t.surfaceLow, overflow: 'hidden' },
  read: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, minHeight: 82 },
  number: { width: 32, minHeight: 32, borderRadius: 16, backgroundColor: t.surface, alignItems: 'center', justifyContent: 'center' }, numberText: { color: t.secondary, fontSize: 12 },
  name: { flex: 1, minWidth: 0 }, title: { fontFamily: d.type.serif, color: t.primary, fontSize: 18, lineHeight: 26 },
  arabic: { maxWidth: '43%', fontSize: 24, writingDirection: 'rtl', textAlign: 'right', color: t.primary },
  listen: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderTopWidth: 1, borderColor: t.border, backgroundColor: t.surface }, listenText: { color: t.primary, fontSize: 12 },
}));
