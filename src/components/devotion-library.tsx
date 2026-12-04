import { useAppTheme } from '@/hooks/use-theme';
import { AppText as Text } from '@/components/app-text';
import { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useLearning } from '@/hooks/use-learning';
import { devotionCategories } from '@/constants/devotion-categories';
import { normalizeTurkish, searchDevotions } from '@/services/devotions';
import type { DevotionType } from '@/types/devotions';
import { Button, Empty, FilterTabs, Page, SearchField, useAppStyles, StorageStatus } from './app-ui';
import { DevotionCard } from './devotion-ui';
import { useHydrated } from '@/hooks/use-hydrated';

export default function DevotionLibrary() {
  const s = useAppStyles();
  const hydrated = useHydrated();
  return hydrated ? <Library /> : <Page title="Dualar ve Zikirler"><Text style={s.body}>Arşiv hazırlanıyor…</Text></Page>;
}
function Library() {
  const s = useAppStyles();
  const { colors: t } = useAppTheme();
  const params = useLocalSearchParams<{ tur?: string; kategori?: string; favoriler?: string }>();
  const favorites = params.favoriler === '1'; const { data } = useLearning();
  const [type, setType] = useState<DevotionType>(params.tur === 'zikir' ? 'zikir' : 'dua');
  const [category, setCategory] = useState(params.kategori ?? '');
  const [query, setQuery] = useState(''); const [categoryQuery, setCategoryQuery] = useState('');
  const categories = devotionCategories.filter(item => (favorites || item.type === type) && normalizeTurkish(item.title).includes(normalizeTurkish(categoryQuery)));
  const items = searchDevotions({ type: favorites ? undefined : type, category, query, favorites: favorites ? data.savedContent : undefined });
  return <Page title={favorites ? 'Dua ve zikir favorilerim' : type === 'dua' ? 'Dualar' : 'Zikirler'} subtitle="Bir başlık seç; Arapçasını, okunuşunu ve anlamını birlikte oku."><StorageStatus />
    {!favorites && <View style={s.row}>{(['dua', 'zikir'] as const).map(value => <View key={value} style={s.flex}><Button title={value === 'dua' ? 'Dualar' : 'Zikirler'} secondary={type !== value} onPress={() => { setType(value); setCategory(''); setCategoryQuery(''); }} /></View>)}</View>}
    <SearchField accessibilityLabel="Dua ve zikir ara" placeholder="Başlık, anlam veya okunuş ara…" placeholderTextColor={t.text} value={query} onChangeText={setQuery} maxLength={150} />
    <SearchField accessibilityLabel="Kategori ara" placeholder="Kategori ara…" placeholderTextColor={t.text} value={categoryQuery} onChangeText={setCategoryQuery} maxLength={100} />
    <FilterTabs options={[{ id: '', label: 'Tümü' }, ...categories.map(item => ({ id: item.id, label: item.title }))]} selected={category} onSelect={setCategory} />
    {!!categoryQuery && !categories.length && <Text style={s.small}>Bu adla bir kategori bulunamadı.</Text>}
    {!!category && <Button title="Kategori filtresini kaldır" secondary onPress={() => setCategory('')} />}
    <Text accessibilityLiveRegion="polite" style={s.eyebrow}>{items.length} İÇERİK</Text>
    {!items.length ? <Empty title={favorites ? 'Henüz bir favori bulunmuyor' : 'Bu aramada içerik bulunamadı'} detail={favorites ? 'Bir dua veya zikrin detayında Favorilere ekle düğmesini kullanabilirsin.' : 'Bu kategoride henüz içerik olmayabilir. Filtreyi kaldırabilir veya farklı bir kelime deneyebilirsin.'} /> : items.map(item => <DevotionCard key={item.id} item={item} />)}
  </Page>;
}
