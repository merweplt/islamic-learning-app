import LearningGuideScreen from './learning-guide-screen';
import { getLearningCourse } from '@/services/learning-library';
import { AppText as Text } from '@/components/app-text';
import { useState } from 'react';
import { View } from 'react-native';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { Button, Card, Page, RowLink, useAppStyles, StorageStatus } from './app-ui';
import ContentCollection from './content-collection';
import RelatedVerse from './related-verse';
import { valueReadings } from '@/constants/library-content';
import { ethicsLessons } from '@/constants/ethics-lessons';
import { useTodayCopy } from '@/hooks/use-today-copy';
import { useLearning } from '@/hooks/use-learning';
import { completePilotLesson, usePilotLesson } from '@/hooks/use-analytics-pilot';
import { useHydrated } from '@/hooks/use-hydrated';
import { useJourneyVisit } from '@/hooks/use-journey-visit';
function LegacyEthicsScreen() {
  const s = useAppStyles();
  const { bolum } = useLocalSearchParams<{ bolum?: string }>(); const { language } = useTodayCopy(); const { data } = useLearning(); const en = language === 'en'; const hydrated = useHydrated();
  const found = hydrated ? ethicsLessons.find(item => item.id === bolum) : undefined;
  useJourneyVisit(found ? { kind: 'ethics', id: found.id } : undefined);
  if (hydrated && valueReadings.some(item => item.id === bolum)) return <ContentCollection kind="value" title="Ahlâk ve Yaşam" subtitle="Günlük hayatın içinde küçük bir düşünme aralığı." items={valueReadings} />;
  const lesson = hydrated ? ethicsLessons.find(item => item.id === bolum) : undefined;
  return <Page plain title={en ? 'Islamic Ethics' : 'İslam Ahlakı'} subtitle={en ? 'Notice a situation. Consider a choice. Bring it into life.' : 'Bir durumla karşılaş. Seçimini düşün. Hayatına taşı.'}><StorageStatus />{lesson ? <EthicsLesson key={lesson.id} lesson={lesson} /> : <><Text style={s.small}>{ethicsLessons.filter(item => data.completedContent.includes(`ethics:${item.id}`)).length} / {ethicsLessons.length} · {en ? 'completed' : 'tamamlandı'}</Text>{ethicsLessons.map(item => <RowLink key={item.id} title={item.title[language]} detail={data.completedContent.includes(`ethics:${item.id}`) ? (en ? 'Completed' : 'Tamamlandı') : (en ? 'Explore a daily scenario' : 'Bir günlük yaşam senaryosu')} onPress={() => router.push({ pathname: '/ahlak', params: { bolum: item.id, uygulama: '1' } })} />)}<RowLink title={en ? 'Earlier reflections' : 'Önceki düşünme yazıları'} onPress={() => router.push({ pathname: '/ahlak', params: { bolum: 'nezaket', uygulama: '1' } })} /></>}</Page>;
}
function EthicsLesson({ lesson }: { lesson: typeof ethicsLessons[number] }) {
  const s = useAppStyles();
  const { language: lang } = useTodayCopy(); const en = lang === 'en'; const { data } = useLearning(); const [choice, setChoice] = useState<number | null>(null); const [error, setError] = useState('');
  const completed = data.completedContent.includes(`ethics:${lesson.id}`);
  const startLesson = usePilotLesson('ethics', lesson.id);
  return <><Card><Text style={s.heading}>{lesson.title[lang]}</Text><Text style={s.body}>{lesson.situation[lang]}</Text>{lesson.options.map((option, index) => <Button key={index} secondary title={`${choice === index ? '✓ ' : ''}${option[lang]}`} onPress={() => { startLesson(); setChoice(index); }} />)}</Card>{choice !== null && <View style={s.stack}><Card><Text accessibilityLiveRegion="polite" style={s.body}>{lesson.outcomes[choice][lang]}</Text><Text style={s.small}>{en ? 'An authored reflection, not a religious verdict or a score.' : 'Özgün bir düşünme çalışmasıdır; dinî hüküm veya puanlama değildir.'}</Text></Card><RelatedVerse key={`${lesson.surah}:${lesson.ayah}`} surah={lesson.surah} ayah={lesson.ayah} /><Card><Text style={s.heading}>{en ? 'A small practice (optional)' : 'Küçük bir uygulama (isteğe bağlı)'}</Text><Text style={s.body}>{lesson.practice[lang]}</Text><Button title={completed ? (en ? 'Completed' : 'Tamamlandı') : (en ? 'Complete reflection' : 'Çalışmayı tamamladım')} disabled={completed} onPress={() => { startLesson(); void completePilotLesson(`ethics:${lesson.id}`, 'ethics', lesson.id).catch(() => setError(en ? 'Progress could not be saved.' : 'İlerleme kaydedilemedi.')); }} />{!!error && <Text style={s.error}>{error}</Text>}</Card></View>}</>;
}

export default function EthicsScreen() {
 const { bolum, uygulama }=useLocalSearchParams<{bolum?:string;uygulama?:string}>();
 if(uygulama==='1')return <LegacyEthicsScreen/>;
 const aliases:Record<string,string>={nezaket:'guzel-soz',emanet:'kul-hakki',paylasmak:'merhamet'};
 const unitId=bolum ? aliases[bolum]||bolum : undefined;
 if(bolum==='aile')return <Redirect href={{pathname:'/ogren/[id]',params:{id:'aile'}}}/>;
 const family=unitId&&getLearningCourse('aile')?.units.some(unit=>unit.id===unitId);
 if(family)return <Redirect href={{pathname:'/ogren/[id]',params:{id:'aile',unite:unitId}}}/>;
 return <LearningGuideScreen courseId="ahlak" initialUnitId={unitId}/>;
}
