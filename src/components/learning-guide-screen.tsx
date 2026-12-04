import { createThemedStyles, useAppTheme } from '@/hooks/use-theme';
import { useRef, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { AppText as Text } from './app-text';
import { Button, Card, JournalComposer, PageHeader, ProgressBar, useAppStyles, StorageStatus } from './app-ui';
import { DesignIcon } from './design-ui';
import LearningCompanions from './learning-companions';
import { learningCourseCatalog } from '@/constants/learning-course-catalog';
import { libraryPhotos } from '@/constants/library-catalog';
import { toggleContent, useLearning } from '@/hooks/use-learning';
import { completePilotLesson, usePilotCourse, usePilotLesson } from '@/hooks/use-analytics-pilot';
import { useHydrated } from '@/hooks/use-hydrated';
import { useJourneyVisit } from '@/hooks/use-journey-visit';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useTodayCopy } from '@/hooks/use-today-copy';
import { courseProgress, getLearningCourse, learningTargetId, learningUnitKey, learningUnitMinutes, splitLearningTarget } from '@/services/learning-library';
import type { LearningCourse, LearningUnit } from '@/types/learning-content';

export default function LearningGuideScreen({ courseId, initialUnitId }: { courseId: string; initialUnitId?: string }) {
  const s = useAppStyles();
  const styles = useScreenStyles();
  const { colors: t } = useAppTheme();
  const params = useLocalSearchParams<{ unite?: string }>();
  const { language: lang } = useTodayCopy(); const en = lang === 'en';
  const hydrated = useHydrated(); const { data } = useLearning();
  const course = getLearningCourse(courseId);
  const selectedId = hydrated ? (params.unite || initialUnitId) : undefined;
  const selected = course?.units.find(unit => unit.id === selectedId);
  usePilotCourse(hydrated && course && (!selectedId || selected) ? course.id : undefined);
  useJourneyVisit(selected ? { kind: 'course', id: learningTargetId(courseId, selected.id) } : undefined);
  const open = (id?: string) => router.setParams({ unite: id || '', bolum: undefined });
  if (!course) return <LearningPage title={en ? 'Learning guide unavailable' : 'Öğrenme rehberi bulunamadı'}><Button title={en ? 'Return to the library' : 'Kütüphaneye dön'} onPress={() => router.replace('/kutuphane')} /></LearningPage>;
  if (selectedId && !selected) return <LearningPage title={course.title[lang]}><Card><Text style={s.body}>{en ? 'This section could not be found. Your saved progress is preserved.' : 'Bu bölüm bulunamadı. Kaydedilmiş ilerlemen korunuyor.'}</Text><Button title={en ? 'See all sections' : 'Bütün bölümleri gör'} onPress={() => open()} /></Card></LearningPage>;
  if (selected) return <LearningUnitReader key={`${courseId}:${selected.id}`} course={course} unit={selected} onOpen={open} />;
  const completed = courseProgress(course, data.completedContent);
  const lastTarget = data.journeyResume?.kind === 'course' ? splitLearningTarget(data.journeyResume.id) : null;
  const last = lastTarget?.courseId === courseId ? course.units.find(unit => unit.id === lastTarget.unitId) : undefined;
  const next = last || course.units.find(unit => !data.completedContent.includes(learningUnitKey(course.id, unit.id))) || course.units[0];
  const meta = learningCourseCatalog.find(item => item.id === courseId)!;
  const totalMinutes = course.units.reduce((sum, unit) => sum + learningUnitMinutes(unit, lang), 0);
  const legacy = ['giris','namaz','abdest','hadis'].includes(courseId) && data.completedContent.includes(`beginner:${courseId}`);
  return <LearningPage title={course.title[lang]} subtitle={meta.description[lang]}>
    <StorageStatus />
    <Card style={{ padding: 0, overflow: 'hidden' }}>
      {!['kissalar','tarih'].includes(courseId) && <Image source={libraryPhotos[meta.photo]} contentFit="cover" style={{width:'100%',height:120}} accessible={false} />}
      <View style={{padding:18,gap:12}}><View style={s.between}><Text style={s.eyebrow}>{en ? 'YOUR LEARNING PATH' : 'ÖĞRENME YOLUN'}</Text><DesignIcon name={meta.icon} size={22}/></View><Text style={s.body}>{course.intro[lang]}</Text><Text style={s.small}>{course.units.length} {en ? 'sections' : 'bölüm'} · {en ? 'about' : 'yaklaşık'} {totalMinutes} {en ? 'min + practice' : 'dk + uygulama'}</Text><ProgressBar value={completed} total={course.units.length} label={en ? 'Course progress' : 'Rehber ilerlemen'} /><Text style={s.small}>{completed} / {course.units.length} {en ? 'sections completed' : 'bölüm tamamlandı'}</Text>{next && <Button title={last || completed ? (en ? 'Continue learning' : 'Öğrenmeye devam et') : (en ? 'Open the first section' : 'İlk bölümü aç')} onPress={() => open(next.id)} />}{legacy && <Text style={s.small}>{en ? 'Your previous short lesson is still saved. These expanded sections have their own progress.' : 'Önceki kısa çalışman kayıtlı kalır. Bu ayrıntılı bölümler ayrı ilerler.'}</Text>}</View>
    </Card>
    <Card><Text style={s.heading}>{en ? 'What you will explore' : 'Bu rehberde neler öğreneceksin?'}</Text>{course.outcomes.map((outcome,index)=><View key={index} style={[s.row,{alignItems:'flex-start'}]}><Text style={[s.label,{color:t.primary}]}>✓</Text><Text style={[s.body,{flex:1}]}>{outcome[lang]}</Text></View>)}</Card>
    <Text accessibilityRole="header" style={s.heading}>{en ? 'Choose a section' : 'Bölümleri keşfet'}</Text><Text style={s.small}>{en ? 'Follow the sequence or open the topic you need. No section is locked.' : 'Sırayla ilerle veya ihtiyacın olan konuyu aç. Bölümler kilitli değil.'}</Text>
    {course.units.map((unit,index)=>{const done=data.completedContent.includes(learningUnitKey(course.id,unit.id));return <Pressable key={unit.id} testID={`learning-unit-${unit.id}`} accessibilityRole="button" accessibilityLabel={unit.title[lang]} onPress={()=>open(unit.id)} style={({pressed})=>[s.card,styles.unitCard,pressed&&s.dim]}><View style={styles.number}><Text style={s.label}>{done?'✓':String(index+1).padStart(2,'0')}</Text></View><View style={{flex:1,gap:6}}><Text style={s.heading}>{unit.title[lang]}</Text><Text numberOfLines={3} style={s.body}>{unit.summary[lang]}</Text><Text style={s.small}>{learningUnitMinutes(unit,lang)} {en?'min reading':'dk okuma'} · {done?(en?'Completed':'Tamamlandı'):(en?'Reading + practice':'Okuma + uygulama')}</Text></View><DesignIcon name="arrow" size={18}/></Pressable>;})}
    <LearningCompanions courseId={courseId} en={en}/>
    <RelatedCourses courseId={courseId} en={en}/>
  </LearningPage>;
}

function LearningUnitReader({ course, unit, onOpen }: { course: LearningCourse; unit: LearningUnit; onOpen: (id?:string)=>void }) {
  const s = useAppStyles();
  const styles = useScreenStyles();
  const { colors: t } = useAppTheme();
  const {language:lang}=useTodayCopy();const en=lang==='en'; const {data,ready,error:storeError}=useLearning();
  const [choice,setChoice]=useState<number|null>(null);const [busy,setBusy]=useState(false);const [message,setMessage]=useState('');
  const scroll=useRef<ScrollViewInstance>(null);const anchors=useRef<Record<number,number>>({});const reduced=useReducedMotion();
  const index=course.units.indexOf(unit);const key=learningUnitKey(course.id,unit.id);const completed=data.completedContent.includes(key);const saved=data.savedContent.includes(key);
  const startLesson = usePilotLesson('course', unit.id, course.id);
  const source=(url:string)=>{void Linking.openURL(url).catch(()=>setMessage(en?'Could not open the source.':'Kaynak açılamadı.'));};
  async function finish() {setBusy(true);setMessage('');try {if (!completed) startLesson(); await completePilotLesson(key, 'course', unit.id, course.id);if(index<course.units.length-1)onOpen(course.units[index+1].id);else onOpen();}catch{setMessage(en?'Could not save your progress. Please try again.':'İlerlemen kaydedilemedi. Yeniden deneyebilirsin.');}finally{setBusy(false);}}
  return <LearningPage key={unit.id} title={unit.title[lang]} subtitle={course.title[lang]} scrollRef={scroll} onReading={startLesson}>
    <Button title={en?'All sections':'Bütün bölümler'} secondary onPress={()=>onOpen()}/><StorageStatus/>
    <View style={s.between}><Text style={s.eyebrow}>{index+1} / {course.units.length} · {learningUnitMinutes(unit,lang)} {en?'MIN READING':'DK OKUMA'}</Text><Pressable accessibilityRole="button" accessibilityLabel={saved?(en?'Remove bookmark':'Kaydı kaldır'):(en?'Save this section':'Bölümü kaydet')} disabled={!ready||!!storeError||busy} onPress={()=>{void toggleContent(key).catch(()=>setMessage(en?'Could not update bookmark.':'Kayıt değiştirilemedi.'));}} style={styles.save}><DesignIcon name="bookmark" size={20}/><Text style={s.small}>{saved?(en?'Saved':'Kaydedildi'):(en?'Save':'Kaydet')}</Text></Pressable></View>
    <Text style={[s.body,styles.lead]}>{unit.summary[lang]}</Text>
    <Card style={{backgroundColor:t.surface}}><Text style={s.eyebrow}>{en?'IN THIS SECTION':'BU BÖLÜMDE'}</Text>{unit.sections.map((section,i)=><Pressable key={i} accessibilityRole="button" accessibilityLabel={section.title[lang]} onPress={()=>{startLesson();scroll.current?.scrollTo({y:anchors.current[i]||0,animated:!reduced});}} style={styles.contents}><Text style={[s.body,{flex:1}]}>{i+1}. {section.title[lang]}</Text><DesignIcon name="arrow" size={16}/></Pressable>)}</Card>
    {unit.sections.map((section,i)=><View key={i} onLayout={event=>{anchors.current[i]=event.nativeEvent.layout.y;}} style={{gap:12}}><Text accessibilityRole="header" style={s.heading}>{section.title[lang]}</Text>{section.paragraphs.map((paragraph,n)=><Text key={n} selectable testID={`learning-paragraph-${i}-${n}`} style={styles.paragraph}>{paragraph[lang]}</Text>)}</View>)}
    {course.id==='namaz'&&['namaz-vakit-rekat','namaz-bir-rekat','namaz-okumalar'].includes(unit.id)&&<LearningCompanions courseId="namaz" en={en} focus={unit.id==='namaz-vakit-rekat'?'times':unit.id==='namaz-bir-rekat'?'flow':'recitations'}/>}
    <Card style={{backgroundColor:t.surface}}><Text style={s.eyebrow}>{en?'BRING IT INTO LIFE':'HAYATINA TAŞI'}</Text><Text style={s.heading}>{en?'A small practice':'Küçük bir uygulama'}</Text><Text style={s.body}>{unit.practice[lang]}</Text><Text style={s.small}>{en?'An authored learning exercise; you can adapt it to your circumstances.':'Öğrenmeyi destekleyen özgün bir uygulama; kendi şartlarına uyarlayabilirsin.'}</Text></Card>
    <Card><Text style={s.eyebrow}>{en?'CHECK YOUR UNDERSTANDING':'KENDİNİ YOKLA'}</Text><Text style={s.heading}>{unit.check.question[lang]}</Text>{unit.check.options.map((option,i)=><Pressable key={i} accessibilityRole="radio" accessibilityState={{checked:choice===i}} aria-checked={choice===i} onPress={()=>{startLesson();setChoice(i);}} style={[styles.option,choice===i&&styles.optionSelected]}><Text style={[s.label,{color:t.primary}]}>{String.fromCharCode(65+i)}</Text><Text style={[s.body,{flex:1}]}>{option[lang]}</Text></Pressable>)}{choice!==null&&<View accessibilityLiveRegion="polite" style={{gap:8}}><Text style={s.label}>{choice===unit.check.correct?(en?'That matches the lesson.':'Bu seçenek anlatılanla uyumlu.'):(en?'Think about it once more.':'Bir kez daha düşün.')}</Text><Text style={s.body}>{unit.check.explanation[lang]}</Text></View>}</Card>
    <View style={s.row}><View style={s.flex}><Button title={completed?(en?'Read — continue':'Okundu · Devam et'):(en?'I read this — continue':'Okudum · Devam et')} disabled={!ready||!!storeError||busy} onPress={()=>void finish()}/></View></View>
    {!!message&&<Text accessibilityRole="alert" style={s.error}>{message}</Text>}
    <JournalComposer context={key}/>
    <Card><Text style={s.heading}>{en?'Sources and further reading':'Kaynaklar ve ileri okuma'}</Text><Text style={s.small}>{en?'An original educational explanation based on the sources below. Quoted texts and authored exercises are distinct.':'Aşağıdaki kaynaklar temelinde hazırlanmış özgün öğretici anlatım. Dinî metin alıntısı ile uygulama için yazılmış açıklamalar birbirinden ayrılır.'}</Text>{unit.sources.map(reference=><Button key={reference.url} title={reference.title+' ↗'} secondary onPress={()=>source(reference.url)}/>)}</Card>
    {index>0&&<Button title={en?'Previous section':'Önceki bölüm'} secondary onPress={()=>onOpen(course.units[index-1].id)}/>}
  </LearningPage>;
}

function RelatedCourses({courseId,en}:{courseId:string;en:boolean}) {
  const s = useAppStyles();
  const styles = useScreenStyles();const ids=courseId==='giris'?['inanc','namaz','ahlak']:courseId==='namaz'?['abdest','dua-zikir','ibadet']:courseId==='aile'?['ahlak','dua-zikir']:courseId==='kissalar'?['tarih','ahlak']:courseId==='dua-zikir'?['esma','hadis']:['giris','aile'];return <Card><Text style={s.heading}>{en?'Where next?':'Buradan nereye?'}</Text>{ids.filter(id=>id!==courseId).map(id=>{const meta=learningCourseCatalog.find(item=>item.id===id)!;return <Pressable key={id} style={styles.contents} accessibilityRole="button" accessibilityLabel={meta.title[en?'en':'tr']} onPress={()=>router.push({pathname:'/ogren/[id]',params:{id}})}><Text style={[s.label,{flex:1}]}>{meta.title[en?'en':'tr']}</Text><DesignIcon name="arrow" size={18}/></Pressable>;})}</Card>;}
function LearningPage({title,subtitle,children,scrollRef,onReading}:{title:string;subtitle?:string;children:React.ReactNode;scrollRef?:React.RefObject<ScrollViewInstance|null>;onReading?:()=>void}) {
  const s = useAppStyles();return <SafeAreaView style={s.screen} edges={['top','bottom','left','right']}><ScrollView ref={scrollRef} onScroll={onReading ? event => { if (event.nativeEvent.contentOffset.y > 48) onReading(); } : undefined} scrollEventThrottle={100} contentInsetAdjustmentBehavior="automatic" keyboardShouldPersistTaps="handled" contentContainerStyle={[s.page,{maxWidth:720}]}><PageHeader title={title} subtitle={subtitle}/>{children}</ScrollView></SafeAreaView>;}
const useScreenStyles=createThemedStyles(t => StyleSheet.create({
  unitCard:{flexDirection:'row',alignItems:'flex-start',gap:12},number:{width:32,minHeight:34,borderRadius:10,alignItems:'center',justifyContent:'center',backgroundColor:t.surface},
  lead:{fontSize:16,lineHeight:27,color:t.text},paragraph:{fontSize:16,lineHeight:29,color:t.text,flexShrink:1},contents:{minHeight:44,flexDirection:'row',alignItems:'center',gap:10,paddingVertical:8},
  save:{minHeight:44,flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:8},option:{minHeight:52,padding:14,borderRadius:14,borderWidth:1,borderColor:t.border,flexDirection:'row',alignItems:'flex-start',gap:12},optionSelected:{backgroundColor:t.surface,borderColor:t.accent},
}));
