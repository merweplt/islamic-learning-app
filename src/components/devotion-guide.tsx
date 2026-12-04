import { useAppTheme } from '@/hooks/use-theme';
import { AppText as Text, AppTextInput as TextInput } from '@/components/app-text';
import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { devotionMoods, localDevotionGuide, type DevotionGuideResult } from '@/services/devotions';
import { Button, Empty, Page, useAppStyles } from './app-ui';
import { DevotionCard } from './devotion-ui';

export default function DevotionGuide() {
  const s = useAppStyles();
  const { colors: t } = useAppTheme();
  const [message, setMessage] = useState(''); const [result, setResult] = useState<DevotionGuideResult | null>(null);
  const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [selected, setSelected] = useState('');
  const request = useRef(0);
  const search = async (input: string, tags: readonly string[] = []) => {
    const ticket = ++request.current; setBusy(true); setError('');
    try { const next = await localDevotionGuide.recommend(input, tags); if (ticket === request.current) setResult(next); }
    catch { if (ticket === request.current) setError('Arşivde arama yapılamadı. Yeniden deneyebilirsin.'); }
    finally { if (ticket === request.current) setBusy(false); }
  };
  return <Page title="Hâlime göre dua" subtitle="Sana yakın gelen bir durum seç veya birkaç kelimeyle anlat.">
    <Text style={s.body}>Bu rehber mevcut arşivde eşleştirme yapar; sohbet botu veya dinî danışman değildir. Yazdıkların kaydedilmez ve bir sunucuya gönderilmez.</Text>
    <View style={s.wrap}>{devotionMoods.map(mood => <Pressable key={mood.title} accessibilityRole="button" accessibilityState={{ selected: selected === mood.title }} onPress={() => { setSelected(mood.title); setMessage(mood.title); void search(mood.title, mood.tags); }} style={[s.chip, selected === mood.title && s.chipActive, { maxWidth: '100%' }]}><Text style={s.small}>{mood.title}</Text></Pressable>)}</View>
    <TextInput accessibilityLabel="Durumunu anlat" placeholder="Örneğin: Endişeliyim ve huzur arıyorum…" placeholderTextColor={t.text} multiline maxLength={500} value={message} onChangeText={text => { request.current += 1; setBusy(false); setSelected(''); setResult(null); setMessage(text); }} style={[s.input, { minHeight: 90, textAlignVertical: 'top' }]} />
    <Button title={busy ? 'Arşivde aranıyor…' : 'Arşivde uygun içerik ara'} disabled={busy || !message.trim()} onPress={() => void search(message)} />
    {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    {result && <><Text accessibilityLiveRegion="polite" style={s.heading}>Arşivdeki eşleşmeler</Text>{result.items.length ? result.items.map(item => <DevotionCard key={item.id} item={item} />) : <Empty title="Uygun bir eşleşme bulunamadı" detail="Farklı kelimeler deneyebilir veya dua ve zikir kütüphanesini inceleyebilirsin." />}<Text style={s.small}>Öneriler bir sonuç garantisi veya dinî hüküm değildir.</Text></>}
  </Page>;
}
