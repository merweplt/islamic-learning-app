import { createThemedStyles, useAppTheme } from '@/hooks/use-theme';
import { MotionPressable as Pressable, MainScreenMotion } from './main-screen-motion';
import { AppText as Text, AppTextInput as TextInput } from '@/components/app-text';
import { useMainScreenLayout } from '@/hooks/use-main-screen-layout';
import { useState } from 'react';
import { Platform, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import type { Href } from 'expo-router';
import { useTodayCopy } from '@/hooks/use-today-copy';
import { useLearning } from '@/hooks/use-learning';
import { libraryCategories, beginners, featured, recommendations, type LibraryItem } from '@/constants/library-catalog';
import { DesignIcon } from './design-ui';
import { DailySaying } from './library-daily-saying';
const normalize = (v: string) => v.toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');
export default function LibraryScreen() {
  const s = useScreenStyles();
  const { colors: t } = useAppTheme();
  const layout = useMainScreenLayout();
  const compact = useWindowDimensions().width < 360;
  const [search, setSearch] = useState(false); const [query, setQuery] = useState('');
  const { language } = useTodayCopy(); const en = language === 'en'; const { data } = useLearning();
  const label = (item: LibraryItem) => en ? item.en : item.title;
  const found = libraryCategories.filter(item => normalize(`${item.title} ${item.en}`).includes(normalize(query.trim())));
  const resume: Href | null = data.lastBookRead && data.lastReadingMode !== 'verse' ? { pathname: '/oku', params: { sayfa: data.lastBookRead.page } } : data.lastRead ? { pathname: '/okuyucu', params: { sure: data.lastRead.surah, ayet: data.lastRead.ayah, devam: '1' } } : null;
  const suggested: LibraryItem[] = resume ? [{ ...recommendations[0], title: 'Kaldığın Yerden Devam Et', en: 'Continue Your Reading', href: resume }, ...recommendations.slice(1)] : recommendations;
  return <MainScreenMotion><SafeAreaView style={s.screen} edges={['top', 'left', 'right']}><ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={[s.content, layout]} testID="main-screen-scroll">
    <View style={s.header}><View style={{ flex: 1 }}><Text accessibilityRole="header" style={s.title}>{en ? 'Library' : 'Kütüphane'}</Text><Text style={s.subtitle}>{en ? 'Learn Islam step by step, deepen your understanding, bring it into your life.' : 'İslam’ı adım adım öğren, derinleş,\nhayatına taşı.'}</Text></View><Pressable accessibilityRole="button" accessibilityLabel={search ? (en ? 'Close search' : 'Aramayı kapat') : (en ? 'Search library' : 'Kütüphanede ara')} onPress={() => { setSearch(!search); setQuery(''); }} style={s.searchButton}><DesignIcon name="search" size={25} color={t.text} /></Pressable></View>
    {search ? <View style={{ gap: 12 }}><TextInput autoFocus accessibilityLabel={en ? 'Search topics' : 'Kütüphanede konu ara'} placeholder={en ? 'Search topics…' : 'Bir konu ara…'} value={query} onChangeText={setQuery} style={s.input} />{found.map(item => <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={label(item)} onPress={() => router.push(item.href)} style={s.result}><DesignIcon name={item.icon} color={t.primary} /><Text style={s.rowTitle}>{label(item)}</Text><Arrow /></Pressable>)}{found.length === 0 && <Text style={s.subtitle}>{en ? 'No matching topics.' : 'Aradığın konu bulunamadı.'}</Text>}</View> : <>
      <DailySaying />
      <Section title={en ? 'For Beginners' : 'Yeni Başlayanlar İçin'} target="baslangic" en={en} />
      <View style={s.three}>{beginners.map(item => <Pressable key={item.id} testID={`library-${item.id}`} accessibilityRole="button" accessibilityLabel={label(item)} onPress={() => router.push(item.href)} style={({ pressed }) => [s.beginner, pressed && s.pressed]}><Image source={item.image} style={s.beginnerImage} contentFit="cover" accessible={false} /><View style={[s.beginnerCopy, compact && { paddingHorizontal: 4 }]}><Text style={s.smallTitle}>{label(item)}</Text><Text style={s.smallDetail}>{en ? item.detailEn : item.detail}</Text><View style={s.corner}><Arrow /></View></View></Pressable>)}</View>
      <Section title={en ? 'Featured Topics' : 'Öne Çıkan Konular'} target="konular" en={en} />
      <View style={{ gap: 6 }}>{featured.map(item => <Pressable key={item.id} testID={`library-${item.id}`} accessibilityRole="button" accessibilityLabel={label(item)} onPress={() => router.push(item.href)} style={({ pressed }) => [s.featured, pressed && s.pressed]}><Image source={item.image} style={s.thumb} contentFit="cover" contentPosition={item.id === 'quran' ? 'right bottom' : 'center'} accessible={false} /><View style={s.rowCopy}><Text style={s.rowTitle}>{label(item)}</Text><Text style={s.detail}>{en ? item.detailEn : item.detail}</Text></View><Arrow /></Pressable>)}</View>
      <Section title={en ? 'Suggestions for You' : 'Sana Özel Öneriler'} target="oneriler" en={en} />
      <View style={s.three}>{suggested.map(item => <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={label(item)} onPress={() => router.push(item.href)} style={({ pressed }) => [s.recommendation, pressed && s.pressed]}><Image source={item.image} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} /><LinearGradient colors={['transparent', t.imageScrim + 'E6']} style={StyleSheet.absoluteFill} /><Text style={s.overlayTitle}>{label(item)}</Text></Pressable>)}</View>
      <Section title={en ? 'All Categories' : 'Tüm Kategoriler'} target="hepsi" en={en} />
      <View style={s.categories}>{libraryCategories.slice(0, 8).map(item => <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={label(item)} onPress={() => router.push(item.href)} style={s.category}><View style={s.circle}><DesignIcon name={item.icon} size={29} color={t.text} /></View><Text style={s.categoryLabel}>{en ? item.shortEn : item.short}</Text></Pressable>)}</View>
    <Pressable accessibilityRole="button" accessibilityLabel={en?'Explore learning paths':'Öğrenme yollarını keşfet'} onPress={()=>router.push({pathname:'/kategoriler',params:{grup:'rehberler'}})} style={[s.featured,{marginTop:16,padding:14}]}><DesignIcon name="book" size={22} color={t.primary}/><View style={s.rowCopy}><Text style={s.rowTitle}>{en?'Step-by-step learning paths':'Adım adım öğrenme yolları'}</Text><Text style={s.detail}>{en?'Detailed lessons, practice and reflection.':'Ayrıntılı dersler, uygulamalar ve düşünme alanları.'}</Text></View><Arrow/></Pressable>
    </>}
  </ScrollView></SafeAreaView></MainScreenMotion>;
}
function Arrow() {
  const s = useScreenStyles();
  return (
    <View accessible={false} style={s.arrow}>
      <Text style={s.chevron}>{'\u203A'}</Text>
    </View>
  );
}
function Section({ title, target, en }: { title: string; target: string; en: boolean }) {
  const s = useScreenStyles(); return <View style={s.section}><Text accessibilityRole="header" style={s.sectionTitle}>{title}</Text><Pressable accessibilityRole="button" accessibilityLabel={`${title} · ${en ? 'See all' : 'Tümünü Gör'}`} onPress={() => router.push({ pathname: '/kategoriler', params: { grup: target } })} style={s.seeAll}><Text style={s.detail}>{en ? 'See all' : 'Tümünü Gör'}</Text></Pressable></View>; }
const serif = Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia' });
const useScreenStyles = createThemedStyles(t => StyleSheet.create({
  screen: { flex: 1, backgroundColor: t.background }, content: { width: '100%', alignSelf: 'center', paddingHorizontal: 20, paddingTop: 18, paddingBottom: 18 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 }, title: { fontFamily: serif, fontSize: 32, lineHeight: 42, fontWeight: '600', color: t.text, letterSpacing: -0.5 }, subtitle: { fontSize: 14, lineHeight: 21, color: t.textMuted }, searchButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: t.surface, alignItems: 'center', justifyContent: 'center' },
  section: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 13, marginBottom: 5 }, sectionTitle: { flex: 1, fontFamily: serif, fontSize: 19, lineHeight: 28, fontWeight: '600', color: t.text, letterSpacing: -0.5 }, seeAll: { minHeight: 44, justifyContent: 'center' }, detail: { color: t.textMuted, fontSize: 12, lineHeight: 18 },
  three: { flexDirection: 'row', gap: 7, alignItems: 'stretch' }, beginner: { flex: 1, borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: t.border, backgroundColor: t.surfaceLow }, beginnerImage: { height: 59, width: '100%' }, beginnerCopy: { marginTop: -5, borderTopLeftRadius: 10, borderTopRightRadius: 10, backgroundColor: t.surfaceLow, padding: 8, paddingBottom: 26, flex: 1 }, smallTitle: { fontFamily: serif, fontSize: 14, lineHeight: 19, fontWeight: '600', color: t.textMuted }, smallDetail: { marginTop: 4, fontSize: 11, lineHeight: 16, color: t.textMuted }, corner: { position: 'absolute', right: 6, bottom: 5 }, arrow: { width: 24, height: 24, borderRadius: 12, backgroundColor: t.surface, alignItems: 'center', justifyContent: 'center' }, chevron: { fontSize: 26, lineHeight: 27, color: t.text, marginTop: -2 },
  featured: { minHeight: 52, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: t.border, borderRadius: 12, overflow: 'hidden', paddingRight: 8, gap: 12 }, thumb: { width: 85, alignSelf: 'stretch', minHeight: 52 }, rowCopy: { flex: 1, paddingVertical: 6 }, rowTitle: { fontFamily: serif, fontSize: 16, lineHeight: 23, color: t.text, fontWeight: '600' },
  recommendation: { flex: 1, minHeight: 108, borderRadius: 11, overflow: 'hidden', justifyContent: 'flex-end', padding: 10, backgroundColor: t.surfaceHigh }, overlayTitle: { fontFamily: serif, fontSize: 14, lineHeight: 20, color: t.onImage, fontWeight: '600' }, categories: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 }, category: { width: '25%', alignItems: 'center', gap: 4, paddingHorizontal: 2 }, circle: { width: 48, height: 48, borderRadius: 24, backgroundColor: t.surface, alignItems: 'center', justifyContent: 'center' }, categoryLabel: { fontSize: 11, lineHeight: 17, color: t.text, textAlign: 'center' },
  pressed: { opacity: 0.7 }, input: { minHeight: 46, borderRadius: 12, borderWidth: 1, borderColor: t.border, padding: 12, color: t.text, backgroundColor: t.surfaceLow }, result: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, justifyContent: 'space-between' },
}));
