import { useAppTheme } from '@/hooks/use-theme';
import CourseEntry from './course-entry';
import { AppText as Text } from '@/components/app-text';
import { useState } from 'react';
import { Linking } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Button, Card, Page, ProgressBar, RowLink, useAppStyles, StorageStatus } from './app-ui';
import { tajwidLessons } from '@/constants/learning-lessons';
import { useLearning } from '@/hooks/use-learning';
import { completePilotLesson, usePilotLesson } from '@/hooks/use-analytics-pilot';
import { useTodayCopy } from '@/hooks/use-today-copy';
import { useQuranFonts } from '@/hooks/use-quran-fonts';
import PracticeRecorder from './practice-recorder';
import { useHydrated } from '@/hooks/use-hydrated';
import { useJourneyVisit } from '@/hooks/use-journey-visit';
export default function TajwidScreen() {
  const s = useAppStyles();
  const { bolum } = useLocalSearchParams<{ bolum?: string }>(); const { language: lang } = useTodayCopy(); const { data } = useLearning(); const hydrated = useHydrated(); const lesson = hydrated ? tajwidLessons.find(item => item.id === bolum) : undefined;
  useJourneyVisit(lesson ? { kind: 'tajwid', id: lesson.id } : undefined);
  return <Page plain title={lang === 'tr' ? 'Tecvid Öğreniyorum' : 'Learning Tajwid'} subtitle={lang === 'tr' ? 'Dinle · Tekrar Et · Kendini Test Et' : 'Listen · Repeat · Test Yourself'}><StorageStatus /><CourseEntry courseId="tecvid-rehber"/>{lesson ? <TajwidLesson key={lesson.id} lesson={lesson} /> : <><ProgressBar value={tajwidLessons.filter(item => data.completedContent.includes(`tajwid:${item.id}`)).length} total={tajwidLessons.length} label={lang === 'tr' ? 'Tecvid ilerlemen' : 'Tajwid progress'} /><Text style={s.small}>{tajwidLessons.filter(item => data.completedContent.includes(`tajwid:${item.id}`)).length} / {tajwidLessons.length} · {lang === 'tr' ? 'tamamlandı' : 'completed'}</Text>{tajwidLessons.map((item, index) => <RowLink key={item.id} title={`${index + 1}. ${item.title[lang]}`} detail={data.completedContent.includes(`tajwid:${item.id}`) ? (lang === 'tr' ? 'Tamamlandı' : 'Completed') : undefined} onPress={() => router.push({ pathname: '/tecvid', params: { bolum: item.id } })} />)}</>}</Page>;
}
function TajwidLesson({ lesson }: { lesson: typeof tajwidLessons[number] }) {
  const s = useAppStyles();
  const { colors: t } = useAppTheme();
  const { language: lang } = useTodayCopy(); const en = lang === 'en'; const { data } = useLearning(); const [choice, setChoice] = useState<number | null>(null); const [error, setError] = useState(''); const [fontsLoaded] = useQuranFonts();
  const done = data.completedContent.includes(`tajwid:${lesson.id}`);
  const startLesson = usePilotLesson('tajwid', lesson.id);
  return <><Card><Text style={s.heading}>{lesson.title[lang]}</Text><Text style={s.body}>{lesson.explanation[lang]}</Text><Text accessibilityLabel={`${en ? 'Highlighted Arabic example' : 'Vurgulanan Arapça örnek'}: ${lesson.before}${lesson.highlight}${lesson.after}`} style={{ fontFamily: fontsLoaded ? 'ComputerQuran' : undefined, fontSize: 38, lineHeight: 82, textAlign: 'center', writingDirection: 'rtl', color: t.text }}>{lesson.before}<Text style={{ color: t.primary }}>{lesson.highlight}</Text>{lesson.after}</Text><Text style={s.small}>{en ? 'Gold marks the letter or sign being studied. These are letter exercises, not complete verses.' : 'Altın renk, incelenen harfi veya işareti gösterir. Bunlar harf çalışmalarıdır; tam ayet değildir.'}</Text></Card><Card><Text style={s.heading}>{en ? 'Listen with a teacher' : 'Bir öğreticiden dinle'}</Text><Text style={s.body}>{en ? 'A licensed example recording has not been added to this lesson yet. Practise the sound with a qualified teacher.' : 'Bu derse lisanslı örnek ses henüz eklenmedi. Okunuşu bir öğreticiyle çalışabilirsin.'}</Text></Card><PracticeRecorder /><Card><Text style={s.heading}>{en ? 'Test Yourself' : 'Kendini Test Et'}</Text><Text style={s.body}>{lesson.question[lang]}</Text>{lesson.choices.map((option, index) => <Button key={index} secondary title={`${choice === index ? '✓ ' : ''}${option[lang]}`} onPress={() => { startLesson(); setChoice(index); }} />)}{choice !== null && <Text accessibilityLiveRegion="polite" style={s.body}>{choice === lesson.correct ? (en ? 'Yes, that matches this rule.' : 'Evet, bu seçeneğin açıklanan kuralla uyumlu.') : (en ? 'Review the explanation and try again.' : 'Açıklamayı gözden geçirip yeniden deneyebilirsin.')}</Text>}<Button disabled={done || choice !== lesson.correct} title={done ? (en ? 'Completed' : 'Tamamlandı') : (en ? 'Complete lesson' : 'Dersi tamamla')} onPress={() => { startLesson(); void completePilotLesson(`tajwid:${lesson.id}`, 'tajwid', lesson.id).catch(() => setError(en ? 'Progress could not be saved.' : 'İlerleme kaydedilemedi.')); }} /></Card><Button secondary title={en ? 'Source · TDV Tajwid ↗' : 'Kaynak · TDV Tecvid ↗'} onPress={() => { void Linking.openURL('https://islamansiklopedisi.org.tr/tecvid--kuran').catch(() => setError(en ? 'Link unavailable.' : 'Bağlantı açılamadı.')); }} />{lesson.id === 'uygulama' && <Button title={en ? 'Open Surah Ikhlas' : 'İhlas suresini aç'} onPress={() => router.push({ pathname: '/okuyucu', params: { sure: 112, ayet: 1 } })} />}{!!error && <Text style={s.error}>{error}</Text>}</>;
}
