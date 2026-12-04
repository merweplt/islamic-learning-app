import CourseEntry from './course-entry';
import { AppText as Text } from '@/components/app-text';

import { router } from 'expo-router';
import { useClock } from '@/hooks/use-prayer-times';
import { useHydrated } from '@/hooks/use-hydrated';
import { useDevotionPractice } from '@/hooks/use-devotion-practice';
import { dailyDevotion, findDevotion } from '@/services/devotions';
import { Button, Card, Empty, Page, RowLink, useAppStyles, StorageStatus } from './app-ui';
import { DevotionCard } from './devotion-ui';

export default function DevotionsHome() {
  const s = useAppStyles();
  const now = useClock(30000); const hydrated = useHydrated(); const { practice } = useDevotionPractice();
  const dua = hydrated ? dailyDevotion('dua', new Date(now)) : null;
  const zikir = hydrated ? dailyDevotion('zikir', new Date(now)) : null;
  const last = findDevotion(practice.lastContentId ?? undefined);
  return <Page title="Dualar ve Zikirler" subtitle="Oku, anlamını keşfet ve kendine küçük bir durak ayır."><StorageStatus />
    <CourseEntry courseId="dua-zikir"/>
    <Card><RowLink title="Dualar kütüphanesi" detail="Günlük hayattan ibadete 16 kategori" onPress={() => router.push({ pathname: '/dualar/liste', params: { tur: 'dua' } })} icon="book" />
      <RowLink title="Zikirler kütüphanesi" detail="Anlamlarıyla birlikte 10 kategori" onPress={() => router.push({ pathname: '/dualar/liste', params: { tur: 'zikir' } })} icon="sun" />
      <RowLink title="Hâlime göre dua" detail="Duyguna ve ihtiyacına göre arşivde ara" onPress={() => router.push('/dualar/rehber')} icon="heart" />
      <RowLink title="Favorilerim" detail="Yeniden okumak istediklerin" onPress={() => router.push({ pathname: '/dualar/liste', params: { favoriler: '1' } })} icon="bookmark" />
    </Card>
    {last && <Card><Text style={s.eyebrow}>ÇALIŞMANA DEVAM ET</Text><RowLink title={last.title} detail="Ezberleme ekranını aç" onPress={() => router.push({ pathname: '/dualar/ezber/[id]', params: { id: last.id } })} /></Card>}
    <Text style={s.heading}>Bugünün durakları</Text>
    {!hydrated ? <Text style={s.body}>Bugünün içerikleri hazırlanıyor…</Text> : <>{dua ? <DevotionCard item={dua} caption="GÜNÜN DUASI" /> : <Empty title="Bugün için dua yok" detail="Yeni okumalar eklendiğinde burada görebilirsin." />}{zikir ? <DevotionCard item={zikir} caption="GÜNÜN ZİKRİ" /> : <Empty title="Bugün için zikir yok" detail="Yeni okumalar eklendiğinde burada görebilirsin." />}</>}
    <Button title="Zikir sayacını aç" secondary onPress={() => router.push('/dualar/sayac')} />
  </Page>;
}
