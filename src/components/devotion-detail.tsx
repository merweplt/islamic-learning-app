import DevotionLearningNotes from './devotion-learning-notes';
import { AppText as Text } from '@/components/app-text';

import { router, useLocalSearchParams } from 'expo-router';
import { findDevotion } from '@/services/devotions';
import { Button, Card, Empty, Page, useAppStyles, StorageStatus } from './app-ui';
import { DevotionArabic, DevotionAudio, DevotionFavorite } from './devotion-ui';

export default function DevotionDetail() {
  const s = useAppStyles();
  const { id } = useLocalSearchParams<{ id: string }>(); const item = findDevotion(id);
  if (!item) return <Page title="İçerik bulunamadı"><Empty title="Bu dua veya zikir açılamıyor" detail="Arşive dönerek başka bir içerik seçebilirsin." /><Button title="Dua ve zikir arşivine dön" onPress={() => router.replace('/dualar/liste')} /></Page>;
  return <Page key={item.id} title={item.title} subtitle={item.type === 'dua' ? 'Dua · Oku ve anlamını öğren' : 'Zikir · Anlamıyla birlikte hatırla'}><StorageStatus />
    <Card><Text style={s.eyebrow}>ARAPÇA</Text><DevotionArabic text={item.arabicText} /></Card>
    <Card><Text style={s.eyebrow}>TÜRKÇE OKUNUŞ</Text><Text selectable style={s.body}>{item.transliteration}</Text><Text style={s.small}>Latin harfli okunuş yardımcıdır; Arapça sesleri bütünüyle karşılamaz.</Text></Card>
    <Card><Text style={s.eyebrow}>TÜRKÇE ANLAM</Text><Text selectable style={[s.body, { fontSize: 17, lineHeight: 29 }]}>{item.turkishMeaning}</Text><Text style={s.small}>İSLAM için hazırlanmış kısa anlam aktarımı.</Text></Card>
    <Card><Text style={s.heading}>Bu okumaya dair</Text><Text style={s.body}>{item.description}</Text>{item.recommendedRepetitions && <Text style={s.small}>Kaynakta belirtilen tekrar: {item.recommendedRepetitions.count}. {item.recommendedRepetitions.context}</Text>}</Card>
    <DevotionLearningNotes id={item.id}/>
    <DevotionAudio key={'audio:' + item.id} item={item} />
    <DevotionFavorite item={item} />
    <Button title="Ezberleme moduna geç" onPress={() => router.push({ pathname: '/dualar/ezber/[id]', params: { id: item.id } })} />
    {item.type === 'zikir' && <Button title="Bu zikirle sayacı aç" secondary onPress={() => router.push({ pathname: '/dualar/sayac', params: { id: item.id } })} />}
  </Page>;
}
