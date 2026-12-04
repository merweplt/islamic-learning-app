import { useAppTheme } from '@/hooks/use-theme';
import CourseEntry from './course-entry';
import { AppText as Text } from '@/components/app-text';
import { useState } from 'react';
import { FlatList, Linking, Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { nameDetails, namesSource } from '@/constants/name-details';
import { completeName, useLearning } from '@/hooks/use-learning';
import { useMercyDiscovery } from '@/hooks/use-mercy-discovery';
import { useQuranFonts } from '@/hooks/use-quran-fonts';
import { getQuranFont } from '@/constants/quran-fonts';
import { useHydrated } from '@/hooks/use-hydrated';
import { Button, Card, JournalComposer, Page, PageHeader, ProgressBar, RowLink, SearchField, useAppStyles, StorageStatus } from './app-ui';
export default function NamesScreen() {
  const s = useAppStyles();
  const { colors: t } = useAppTheme();
  const tones = [t.surfaceLow, t.surface];
  const { isim } = useLocalSearchParams<{ isim?: string }>(); const { data } = useLearning(); const mercy = useMercyDiscovery();
  const [fontsLoaded] = useQuranFonts(); const font = getQuranFont(data.reader.writingStyle);
  const [query, setQuery] = useState(''); const [message, setMessage] = useState('');
  const completed = new Set([...data.completedNames, ...(mercy.completed ? [1] : [])]);
  const hydrated = useHydrated();
  const detail = hydrated ? nameDetails.find(n => n.number === Number(isim)) : undefined;
  if (detail) return <Page title={detail.name} subtitle={`${detail.number}. keşif · İsim sırası uygulamanın keşif düzenidir.`}>
    <Button title="Bütün isimlere dön" secondary onPress={() => router.setParams({ isim: undefined })} /><StorageStatus />
    <Card style={{ backgroundColor: tones[Math.floor((detail.number - 1) / 11) % tones.length] }}><Text style={{ fontFamily: fontsLoaded ? font.family : undefined, fontSize: 48, lineHeight: Math.ceil(48 * font.lineHeight), textAlign: 'center', color: t.text, writingDirection: 'rtl' }}>{detail.arabic}</Text><Text style={s.heading}>{detail.meaning}</Text><Text style={s.small}>Kaynağa dayalı kısa açıklama; ayet veya hadis alıntısı değildir.</Text></Card>
    <CourseEntry courseId="esma"/>
    <Card><Text style={s.eyebrow}>GÜNLÜK HAYATTA DÜŞÜN</Text><Text style={s.heading}>{detail.question}</Text><Text style={s.small}>Bu soru uygulama için hazırlanmıştır.</Text></Card>
    <Button title={completed.has(detail.number) ? 'Keşfin kaydedildi' : 'Bu ismi keşfettim'} disabled={completed.has(detail.number)} onPress={() => { void completeName(detail.number).catch(() => setMessage('Keşfin kaydedilemedi. Yeniden dene.')); }} />
    {detail.number === 1 && <Card><RowLink title="Merhamet keşfi" detail="Önceki bahçendeki beş keşfe devam et." onPress={() => router.push('/merhamet')} /></Card>}
    {!!message && <Text accessibilityRole="alert" style={s.error}>{message}</Text>}<JournalComposer key={detail.number} context={`isim:${detail.number}`} />
    <Button title="Kaynak: Diyanet · 99 isim" secondary onPress={() => { void Linking.openURL(namesSource).catch(() => setMessage('Kaynak bağlantısı açılamadı.')); }} />
    {detail.number < 99 && <Button title="Sonraki ismi keşfet" secondary onPress={() => router.setParams({ isim: detail.number + 1 })} />}
  </Page>;
  const filtered = nameDetails.filter(n => `${n.name} ${n.number} ${n.meaning}`.toLocaleLowerCase('tr').includes(query.toLocaleLowerCase('tr')));
  return <SafeAreaView style={s.screen} edges={['top', 'bottom', 'left', 'right']}><FlatList data={filtered} keyExtractor={n => String(n.number)} contentContainerStyle={s.page} initialNumToRender={12}
    ListHeaderComponent={<View style={{ gap: 18 }}><PageHeader title="Allah’ın 99 İsmi" subtitle="Her isimde dur, anlamını düşün, günlük hayatınla bağ kur." /><Text style={s.eyebrow}>{completed.size} / 99 KEŞİF</Text><CourseEntry courseId="esma"/><ProgressBar value={completed.size} total={99} label="İsim keşiflerin" /><StorageStatus /><SearchField value={query} onChangeText={setQuery} placeholder="İsim veya anlam ara" accessibilityLabel="İsim veya anlam ara" /></View>}
    ListEmptyComponent={<Text style={s.body}>Aramana uygun isim bulunamadı.</Text>}
    renderItem={({ item }) => <Pressable accessibilityRole="button" onPress={() => router.setParams({ isim: item.number })} style={({ pressed }) => [s.card, pressed && s.dim]}>
      <View style={s.between}><Text style={s.eyebrow}>{String(item.number).padStart(2, '0')} · {completed.has(item.number) ? 'KEŞFEDİLDİ' : 'KEŞFET'}</Text><Text style={{ fontFamily: fontsLoaded ? font.family : undefined, fontSize: 26, lineHeight: Math.ceil(26 * font.lineHeight), color: t.text, writingDirection: 'rtl', maxWidth: '60%', textAlign: 'right' }}>{item.arabic}</Text></View><Text style={s.heading}>{item.name}</Text><Text style={s.body}>{item.meaning}</Text>
    </Pressable>} /></SafeAreaView>;
}
