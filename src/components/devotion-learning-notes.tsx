/* eslint-disable @typescript-eslint/no-require-imports -- The detailed commentary is loaded only on a devotion detail screen. */
import { useState } from 'react';
import { Linking, View } from 'react-native';
import { AppText as Text } from './app-text';
import { Button, Card, useAppStyles } from './app-ui';
import CourseEntry from './course-entry';
import { useTodayCopy } from '@/hooks/use-today-copy';
import type { LearningSection, LearningSource, Localized } from '@/types/learning-content';
type ReadingNote={sections:LearningSection[];practice:Localized;sources:LearningSource[]};
export default function DevotionLearningNotes({id}:{id:string}) {
  const s = useAppStyles();
 const {language}=useTodayCopy();const en=language==='en';const [error,setError]=useState('');
 const notes=(require('@/constants/devotion-curriculum').devotionReadingNotes as Record<string,ReadingNote>)[id];
 return <>{notes&&<><Card><Text style={s.eyebrow}>{en?'CONTEXT AND MEANING':'BAĞLAMI VE ANLAMI'}</Text>{notes.sections.map((section,i)=><View key={i} style={{gap:12}}><Text style={s.heading}>{section.title[language]}</Text>{section.paragraphs.map((p,n)=><Text key={n} selectable style={[s.body,{fontSize:16,lineHeight:28}]}>{p[language]}</Text>)}</View>)}</Card><Card><Text style={s.heading}>{en?'A mindful practice':'Fark ederek uygula'}</Text><Text style={s.body}>{notes.practice[language]}</Text><Text style={s.small}>{en?'An authored study suggestion; it does not prescribe a new religious count or promise a reward.':'Özgün bir çalışma önerisidir; yeni bir dinî tekrar sayısı veya sonuç vaadi değildir.'}</Text>{notes.sources.map(source=><Button key={source.url} title={source.title+' ↗'} secondary onPress={()=>{void Linking.openURL(source.url).catch(()=>setError(en?'Could not open the source.':'Kaynak açılamadı.'));}}/>)}{!!error&&<Text style={s.error}>{error}</Text>}</Card></>}<CourseEntry courseId="dua-zikir"/></>;
}
