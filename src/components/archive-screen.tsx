import { getLearningCourse } from '@/services/learning-library';
import { AppText as Text } from '@/components/app-text';
import { router } from 'expo-router';

import { readerSurahs } from '@/constants/reader';
import { siyerChapters } from '@/constants/siyer';
import { storyReadings, valueReadings } from '@/constants/library-content';
import { findDevotion } from '@/services/devotions';
import { useLearning } from '@/hooks/use-learning';
import { Card, Empty, Page, RowLink, useAppStyles, StorageStatus } from './app-ui';
export default function ArchiveScreen() {
  const s = useAppStyles();
  const { data } = useLearning();
  const readings = data.savedContent.filter(key => !key.startsWith('devotion:'));
  const devotional = data.savedContent.filter(key => key.startsWith('devotion:')).map(key => findDevotion(key.slice('devotion:'.length))).filter(item => !!item);
  return <Page title="Kaydettiklerim" subtitle="Yeniden dönmek istediğin ayetler ve okumalar."><StorageStatus />
    <Text style={s.heading}>Ayetler</Text>{data.savedVerses.length === 0 ? <Empty title="Henüz ayet kaydetmedin" detail="Okuyucudaki Kaydet düğmesiyle seçtiğin ayetler burada görünür." /> : <Card>{data.savedVerses.map(verse => <RowLink key={`${verse.surah}:${verse.ayah}`} title={`${readerSurahs.find(s => s.number === verse.surah)?.title || verse.surah} · ${verse.ayah}. ayet`} onPress={() => router.push({ pathname: '/okuyucu', params: { sure: verse.surah, ayet: verse.ayah } })} />)}</Card>}
    <Text style={s.heading}>Okumalar</Text>{readings.length === 0 ? <Empty title="İlk okumanı keşfet" detail="Siyer, kıssa ve yaşam okumalarında kaydettiklerin burada birikir." /> : <Card>{readings.map(key => { const [kind, id, unitId] = key.split(':'); if(kind==='course'){const course=getLearningCourse(id);const unit=course?.units.find(item=>item.id===unitId);return <RowLink key={key} title={unit?.title.tr||id} detail={course?.title.tr||'Öğrenme rehberi'} onPress={()=>router.push({pathname:'/ogren/[id]',params:{id,unite:unitId}})}/>;} const items = kind === 'siyer' ? siyerChapters : kind === 'story' ? storyReadings : valueReadings; const item = items.find(i => i.id === id); return <RowLink key={key} title={item?.title || key} detail={kind === 'siyer' ? 'Siyer' : kind === 'story' ? 'Kıssa' : 'Ahlâk ve Yaşam'} onPress={() => router.push({ pathname: kind === 'siyer' ? '/siyer' : kind === 'story' ? '/kissalar' : '/ahlak', params: { bolum: id } })} />; })}</Card>}
    {devotional.length > 0 && <><Text style={s.heading}>Dualar ve Zikirler</Text><Card>{devotional.map(item => <RowLink key={item.id} title={item.title} detail={item.type === 'dua' ? 'Dua' : 'Zikir'} onPress={() => router.push({ pathname: '/dualar/[id]', params: { id: item.id } })} />)}</Card></>}
  </Page>;
}
