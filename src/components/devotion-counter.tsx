import { useAppTheme } from '@/hooks/use-theme';
import { AppText as Text, AppTextInput as TextInput } from '@/components/app-text';
import { useState } from 'react';
import { Platform, Pressable, Switch, Vibration, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { findDevotion } from '@/services/devotions';
import { setDevotionHaptics, updateDevotionCounter, useDevotionPractice } from '@/hooks/use-devotion-practice';
import { Button, Card, Page, useAppStyles, StorageStatus } from './app-ui';
import { DevotionArabic } from './devotion-ui';
import { useHydrated } from '@/hooks/use-hydrated';

export default function DevotionCounter() {
  const s = useAppStyles();
  const hydrated = useHydrated();
  return hydrated ? <SelectedCounter /> : <Page title="Zikir sayacı"><Text style={s.body}>Sayaç hazırlanıyor…</Text></Page>;
}
function SelectedCounter() {
  const { id } = useLocalSearchParams<{ id?: string }>(); const candidate = findDevotion(id);
  const item = candidate?.type === 'zikir' ? candidate : undefined; const counterId = item?.id ?? 'personal';
  return <Counter key={counterId} counterId={counterId} item={item} />;
}
function Counter({ counterId, item }: { counterId: string; item: ReturnType<typeof findDevotion> }) {
  const s = useAppStyles();
  const { colors: t } = useAppTheme();
  const { practice, ready, error: storageError } = useDevotionPractice();
  const current = practice.counters[counterId] ?? { count: 0, personalTarget: null };
  const [targetDraft, setTarget] = useState<string | null>(null); const [error, setError] = useState('');
  const target = targetDraft ?? current.personalTarget?.toString() ?? '';
  const saveTarget = () => {
    const value = target.trim() ? Number(target) : null;
    if (value !== null && (!Number.isInteger(value) || value < 1 || value > 999999)) { setError('Hedef 1 ile 999999 arasında bir tam sayı olmalı.'); return; }
    setError(''); void updateDevotionCounter(counterId, 'target', value).catch(() => setError('Hedef kaydedilemedi.'));
  };
  return <Page title="Zikir sayacı" subtitle={item?.title ?? 'Kendi hızında, kişisel bir durak.'}><StorageStatus />
    {item && <Card><DevotionArabic text={item.arabicText} /><Text style={s.body}>{item.turkishMeaning}</Text></Card>}
    <Card>{item?.recommendedRepetitions ? <><Text style={s.eyebrow}>KAYNAKTAKİ TEKRAR BİLGİSİ</Text><Text style={s.heading}>{item.recommendedRepetitions.count} tekrar</Text><Text style={s.small}>{item.recommendedRepetitions.context}</Text></> : <Text style={s.small}>Bu sayaç için belirlenmiş kaynaklı bir tekrar sayısı gösterilmiyor.</Text>}
      <Text style={s.eyebrow}>KİŞİSEL HEDEFİN</Text><Text style={s.body}>{current.personalTarget ?? 'Hedef belirlenmedi'}</Text><Text style={s.small}>Kişisel hedefin kendi tercihindir; dinî bir tavsiye veya zorunluluk değildir.</Text>
      <TextInput accessibilityLabel="Kişisel tekrar hedefi" value={target} onChangeText={setTarget} keyboardType="number-pad" maxLength={6} placeholder="İstersen bir hedef yaz" placeholderTextColor={t.textMuted} style={s.input} /><Button title="Kişisel hedefi kaydet" secondary disabled={!ready || !!storageError} onPress={saveTarget} />
    </Card>
    <Pressable testID="devotion-counter" accessibilityRole="button" accessibilityLabel="Sayacı bir artır" disabled={!ready || !!storageError} onPress={() => { setError(''); void updateDevotionCounter(counterId, 'increment').then(() => { if (practice.haptics && Platform.OS !== 'web') Vibration.vibrate(12); }).catch(() => setError('Sayaç kaydedilemedi. Önceki sayın korunuyor.')); }} style={({ pressed }) => ({ backgroundColor: t.surface, borderWidth: 1, borderColor: t.border, borderRadius: 32, alignItems: 'center', justifyContent: 'center', minHeight: 210, padding: 24, opacity: pressed ? 0.7 : 1 })}>
      <Text testID="devotion-count" style={{ color: t.primary, fontSize: 64, fontVariant: ['tabular-nums'] }}>{current.count}</Text><Text style={s.body}>Bir kez dokun, bir artır</Text>
    </Pressable>
    {!!current.personalTarget && <Text style={s.small}>{current.count >= current.personalTarget ? 'Kişisel hedefine ulaştın. Dilersen devam edebilirsin.' : 'Kendi hızında devam edebilirsin.'}</Text>}
    {Platform.OS !== 'web' && <View style={s.between}><Text style={s.label}>Dokunma titreşimi</Text><Switch accessibilityLabel="Dokunma titreşimi" value={practice.haptics} disabled={!ready || !!storageError} onValueChange={value => { void setDevotionHaptics(value).catch(() => setError('Titreşim tercihi kaydedilemedi.')); }} trackColor={{ true: t.secondary, false: t.surfaceHigh }} /></View>}
    <Button title="Sayacı sıfırla" secondary disabled={!ready || !!storageError} onPress={() => { setError(''); void updateDevotionCounter(counterId, 'reset').catch(() => setError('Sayaç sıfırlanamadı.')); }} />
    {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
  </Page>;
}
