import { AppText as Text } from '@/components/app-text';
import { useCallback, useState } from 'react';

import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { rememberDevotion } from '@/hooks/use-devotion-practice';
import { findDevotion } from '@/services/devotions';
import type { Devotion } from '@/types/devotions';
import { Button, Card, Empty, Page, useAppStyles, StorageStatus } from './app-ui';
import { DevotionArabic, DevotionAudio, DevotionSectionToggle } from './devotion-ui';

export default function DevotionMemorize() {
  const { id } = useLocalSearchParams<{ id: string }>(); const item = findDevotion(id);
  if (!item) return <Page title="Ezberleme"><Empty title="İçerik bulunamadı" detail="Arşivden başka bir dua veya zikir seçebilirsin." /><Button title="Arşive dön" onPress={() => router.replace('/dualar/liste')} /></Page>;
  return <MemorizeContent key={item.id} item={item} />;
}
function MemorizeContent({ item }: { item: Devotion }) {
  const s = useAppStyles();
  const [visible, setVisible] = useState({ arabic: true, reading: true, meaning: true }); const [error, setError] = useState('');
  useFocusEffect(useCallback(() => { void rememberDevotion(item.id).catch(() => setError('Kaldığın içerik kaydedilemedi.')); }, [item.id]));
  return <Page title="Ezberleme" subtitle={item.title}><StorageStatus />
    <Text style={s.body}>Kendi hızında çalış. Hazır olduğunda bir bölümü gizleyip hatırlamayı deneyebilirsin.</Text>
    <Card><DevotionSectionToggle title="Arapça metin" shown={visible.arabic} onPress={() => setVisible(v => ({ ...v, arabic: !v.arabic }))} />{visible.arabic && <DevotionArabic text={item.arabicText} />}</Card>
    <Card><DevotionSectionToggle title="Türkçe okunuş" shown={visible.reading} onPress={() => setVisible(v => ({ ...v, reading: !v.reading }))} />{visible.reading && <Text selectable style={s.body}>{item.transliteration}</Text>}</Card>
    <Card><DevotionSectionToggle title="Türkçe anlam" shown={visible.meaning} onPress={() => setVisible(v => ({ ...v, meaning: !v.meaning }))} />{visible.meaning && <Text selectable style={s.body}>{item.turkishMeaning}</Text>}</Card>
    <DevotionAudio item={item} memorizing />
    {!!error && <Text style={s.error}>{error}</Text>}
    <Button title="Detayına dön" secondary onPress={() => router.replace({ pathname: '/dualar/[id]', params: { id: item.id } })} />
  </Page>;
}
