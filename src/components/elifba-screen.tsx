import { createThemedStyles, useAppTheme } from '@/hooks/use-theme';
import CourseEntry from './course-entry';
import { AppText as Text } from '@/components/app-text';
import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { useHydrated } from '@/hooks/use-hydrated';
import { useJourneyVisit } from '@/hooks/use-journey-visit';
import { ActivityIndicator, Linking, Pressable, StyleSheet, View } from 'react-native';
import { elifbaLetters, elifbaQuestions, elifbaSource, elifbaVowels } from '@/constants/elifba';
import { getQuranFont } from '@/constants/quran-fonts';
import { useQuranFonts } from '@/hooks/use-quran-fonts';
import { useLearning } from '@/hooks/use-learning';
import { completePilotLesson, usePilotLesson } from '@/hooks/use-analytics-pilot';
import { Button, Card, Page, ProgressBar, useAppStyles, StorageStatus } from './app-ui';

const lessons = [{ id: 'harfler', title: 'Harfler' }, { id: 'harekeler', title: 'Harekeler' }, { id: 'alistirma', title: 'Alıştırma' }] as const;
type Lesson = typeof lessons[number]['id'];

export default function ElifbaScreen() {
  const s = useAppStyles();
  const styles = useScreenStyles();
  const { colors: t } = useAppTheme();
  const [loaded, fontError] = useQuranFonts();
  const { data, ready, error } = useLearning();
  const { bolum } = useLocalSearchParams<{ bolum?: string }>(); const hydrated = useHydrated();
  const [localLesson, setLocalLesson] = useState<Lesson>('harfler');
  const lesson = hydrated && lessons.some(item => item.id === bolum) ? bolum as Lesson : localLesson;
  const setLesson = (id: Lesson) => { setLocalLesson(id); router.setParams({ bolum: id }); };
  useJourneyVisit(hydrated ? { kind: 'elifba', id: lesson } : undefined);
  const startLesson = usePilotLesson('elifba', hydrated && loaded && !fontError ? lesson : undefined);
  const [selected, setSelected] = useState(0);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answer, setAnswer] = useState('');
  const [finished, setFinished] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const font = getQuranFont(data.reader.writingStyle);
  const arabicStyle = { fontFamily: font.family, lineHeight: Math.ceil(44 * font.lineHeight) };
  const current = elifbaLetters[selected];
  const question = elifbaQuestions[questionIndex];
  const correct = answer === question.answer;
  const completed = lessons.filter(item => data.completedContent.includes(`elifba:${item.id}`)).length;
  const complete = (id: Lesson) => {
    setBusy(true); setMessage('');
    if (!data.completedContent.includes(`elifba:${id}`)) startLesson();
    void completePilotLesson(`elifba:${id}`, 'elifba', id).then(() => setMessage('Çalışman kaydedildi. Kendi hızında devam edebilirsin.')).catch(() => setMessage('Çalışman kaydedilemedi. Yeniden dene.')).finally(() => setBusy(false));
  };
  return <Page key={lesson} title="Elif Bâ" subtitle="Kur’an okumaya ilk adım. Harfleri tanı, harekeleri keşfet, kendini dene.">
    <StorageStatus /><CourseEntry courseId="elifba-rehber"/>
    <Card style={{ backgroundColor: t.surface }}><Text style={s.eyebrow}>KÜÇÜK ADIMLARLA ÖĞREN</Text><Text style={s.heading}>{completed} / 3 bölüm çalışıldı</Text><ProgressBar value={completed} total={3} label="Elif Bâ ilerlemen" /></Card>
    <View style={styles.tabs}>{lessons.map(item => <Pressable key={item.id} accessibilityRole="tab" accessibilityState={{ selected: lesson === item.id }} onPress={() => { setLesson(item.id); setMessage(''); }} style={[styles.tab, lesson === item.id && styles.activeTab]}><Text style={[styles.tabText, lesson === item.id && { color: t.onPrimary }]}>{item.title}{data.completedContent.includes(`elifba:${item.id}`) ? ' ✓' : ''}</Text></Pressable>)}</View>
    {fontError ? <Card><Text style={s.error}>Arapça yazı tipi yüklenemedi. Bu ekranı yeniden açmayı dene.</Text></Card> : !loaded ? <ActivityIndicator color={t.text} /> : <>
      {lesson === 'harfler' && <>
        <Card><Text style={s.heading}>28 harfi tanıyalım</Text><Text style={s.small}>Bir harfe dokun, adını ve şeklini incele. Sıralama sağdan soladır.</Text><View style={styles.grid}>{elifbaLetters.map((item, index) => <Pressable key={item.letter} accessibilityRole="button" accessibilityLabel={`${item.name} harfi`} accessibilityState={{ selected: selected === index }} onPress={() => { startLesson(); setSelected(index); }} style={[styles.letterCard, selected === index && styles.selected]}><Text style={[styles.arabic, arabicStyle]}>{item.letter}</Text><Text style={styles.letterName}>{item.name}</Text></Pressable>)}</View></Card>
        <Card><Text style={s.eyebrow}>{selected + 1} / 28 · HARFİ İNCELE</Text><Text testID="elifba-selected-letter" style={[styles.arabic, arabicStyle, { fontSize: 64, lineHeight: Math.ceil(64 * font.lineHeight) }]}>{current.letter}</Text><Text style={[s.heading, styles.center]}>{current.name}</Text><View style={s.row}><View style={s.flex}><Button title="Önceki harf" secondary disabled={selected === 0} onPress={() => { startLesson(); setSelected(index => index - 1); }} /></View><View style={s.flex}><Button title="Sonraki harf" secondary disabled={selected === 27} onPress={() => { startLesson(); setSelected(index => index + 1); }} /></View></View></Card>
        <Button title={busy ? 'Kaydediliyor…' : 'Harfleri çalıştım'} disabled={!ready || !!error || busy} onPress={() => complete('harfler')} />
        <Button title="Harekelere geç" secondary onPress={() => { setLesson('harekeler'); setMessage(''); }} />
      </>}
      {lesson === 'harekeler' && <>
        <Card><Text style={s.heading}>Üç temel hareke</Text><Text style={s.body}>Hareke, harfin nasıl seslendirileceğini gösterir. Aşağıdaki örneklerde aynı harfin üstünü ve altını karşılaştır.</Text></Card>
        {elifbaVowels.map(vowel => <Card key={vowel.title}><Text style={s.heading}>{vowel.title}</Text><Text style={[styles.arabic, arabicStyle]}>{vowel.example}</Text><Text style={s.body}>{vowel.detail}</Text></Card>)}
        <Card><Text style={s.small}>Latin harfleri sesleri ancak yaklaşık anlatır. Harflerin doğru çıkışını ve harekelerin sesini Diyanet’in sesli örneklerinden dinleyerek çalışabilirsin.</Text></Card>
        <Button title={busy ? 'Kaydediliyor…' : 'Harekeleri çalıştım'} disabled={!ready || !!error || busy} onPress={() => complete('harekeler')} />
        <Button title="Alıştırmaya geç" secondary onPress={() => { setLesson('alistirma'); setMessage(''); }} />
      </>}
      {lesson === 'alistirma' && <Card>
        {finished ? <><Text style={s.eyebrow}>ÇALIŞMA TAMAMLANDI</Text><Text style={s.heading}>7 soruyu birlikte tamamladık.</Text><Text style={s.body}>Harfleri ve harekeleri ayırt etmek için istediğin zaman yeniden çalışabilirsin.</Text><Button title={busy ? 'Kaydediliyor…' : 'Alıştırmayı tamamladım'} disabled={!ready || !!error || busy} onPress={() => complete('alistirma')} /><Button title="Yeniden çalış" secondary onPress={() => { setQuestionIndex(0); setAnswer(''); setFinished(false); setMessage(''); }} /></> : <>
          <Text style={s.eyebrow}>KENDİNİ DENE · {questionIndex + 1} / 7</Text><Text style={s.heading}>{question.prompt}</Text><View style={styles.answers}>{question.options.map(option => <Pressable key={option} accessibilityRole="button" accessibilityLabel={`Cevap ${option}`} accessibilityState={{ selected: answer === option }} onPress={() => { startLesson(); setAnswer(option); }} style={[styles.answer, answer === option && styles.selected]}><Text style={[styles.arabic, arabicStyle]}>{option}</Text></Pressable>)}</View>
          {!!answer && <Text accessibilityLiveRegion="polite" style={correct ? styles.success : s.body}>{correct ? `Doğru. ${question.explanation}` : 'Bir daha bakalım. İşaretin ve noktaların yerini karşılaştırıp yeniden dene.'}</Text>}
          <Button title={questionIndex === 6 ? 'Alıştırmayı bitir' : 'Sonraki soru'} disabled={!correct} onPress={() => { if (questionIndex === 6) setFinished(true); else { setQuestionIndex(index => index + 1); setAnswer(''); } }} />
        </>}
      </Card>}
    </>}
    {!!message && <Text accessibilityLiveRegion="polite" style={s.body}>{message}</Text>}
    <Card><Text style={s.heading}>Dinleyerek de çalış</Text><Text style={s.body}>Diyanet Elif Bâ’daki harf ve hareke örneklerini ayrı sayfada açabilirsin. Bu bölümdeki kısa açıklamalar ve alıştırmalar İSLAM için hazırlanmıştır.</Text><Button title="Diyanet’in sesli Elif Bâ’sını aç ↗" secondary onPress={() => { void Linking.openURL(elifbaSource).catch(() => setMessage('Bağlantı açılamadı. İnternet bağlantını kontrol et.')); }} /></Card>
  </Page>;
}

const useScreenStyles = createThemedStyles(t => StyleSheet.create({
  tabs: { flexDirection: 'row', gap: 7 }, tab: { flex: 1, minHeight: 48, paddingVertical: 14, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: t.surface }, activeTab: { backgroundColor: t.primary }, tabText: { color: t.text, fontSize: 12, fontWeight: '500' }, grid: { flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between' }, letterCard: { width: '22%', minHeight: 100, alignItems: 'center', justifyContent: 'center', backgroundColor: t.surfaceLow, borderRadius: 16, borderWidth: 1, borderColor: t.border, paddingVertical: 4 }, selected: { backgroundColor: t.surfaceHighest, borderColor: t.border }, arabic: { fontSize: 44, color: t.text, fontWeight: '400', textAlign: 'center', writingDirection: 'rtl', includeFontPadding: true }, letterName: { color: t.primary, fontSize: 11, paddingBottom: 12 }, center: { textAlign: 'center' }, answers: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, answer: { width: '47%', minHeight: 100, borderRadius: 18, borderWidth: 1, borderColor: t.border, backgroundColor: t.surfaceLow, justifyContent: 'center' }, success: { color: t.text, fontSize: 15, lineHeight: 25 },
}));
