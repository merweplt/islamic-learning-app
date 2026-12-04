import { createThemedStyles, useAppTheme } from '@/hooks/use-theme';
import { AppText as Text } from '@/components/app-text';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { getQuranFont } from '@/constants/quran-fonts';
import { useQuranFonts } from '@/hooks/use-quran-fonts';
import { useLearning, toggleContent } from '@/hooks/use-learning';
import { useDevotionSpeech } from '@/hooks/use-devotion-speech';
import type { Devotion } from '@/types/devotions';
import { Button, Card, useAppStyles } from './app-ui';

export function DevotionCard({ item, caption }: { item: Devotion; caption?: string }) {
  const s = useAppStyles();
  const { data } = useLearning();
  const saved = data.savedContent.includes('devotion:' + item.id);
  return <Pressable accessibilityRole="button" accessibilityLabel={item.title} onPress={() => router.push({ pathname: '/dualar/[id]', params: { id: item.id } })} style={({ pressed }) => [s.card, pressed && { opacity: 0.7 }]}>
    <Text style={s.eyebrow}>{caption ?? (item.type === 'dua' ? 'DUA' : 'ZİKİR')}{saved ? ' · FAVORİ' : ''}</Text>
    <Text style={s.heading}>{item.title}</Text><Text numberOfLines={2} style={s.body}>{item.turkishMeaning}</Text><Text style={s.small}>Oku ve anlamını öğren ›</Text>
  </Pressable>;
}
export function DevotionFavorite({ item }: { item: Devotion }) {
  const s = useAppStyles();
  const { data, ready, error: storageError } = useLearning(); const [error, setError] = useState('');
  const saved = data.savedContent.includes('devotion:' + item.id);
  return <><Button title={saved ? 'Favorilerden çıkar' : 'Favorilere ekle'} secondary disabled={!ready || !!storageError} onPress={() => { setError(''); void toggleContent('devotion:' + item.id).catch(() => setError('Favori değiştirilemedi. Yeniden dene.')); }} />{!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}</>;
}
export function DevotionArabic({ text }: { text: string }) {
  const s = useAppStyles();
  const { colors: t } = useAppTheme();
  const [loaded, error] = useQuranFonts(); const { data } = useLearning(); const face = getQuranFont(data.reader.writingStyle);
  if (error) return <Text style={s.error}>Arapça yazı tipi yüklenemedi. Ekranı yeniden açabilirsin.</Text>;
  if (!loaded) return <ActivityIndicator color={t.secondary} accessibilityLabel="Arapça yazı tipi yükleniyor" />;
  const size = Math.max(28, data.reader.fontSize);
  return <Text testID="devotion-arabic" selectable style={{ fontFamily: face.family, fontSize: size, lineHeight: Math.ceil(size * face.lineHeight), writingDirection: 'rtl', textAlign: 'right', includeFontPadding: true, color: t.text, paddingVertical: 8 }}>{text}</Text>;
}
export function DevotionAudio({ item, memorizing = false }: { item: Devotion; memorizing?: boolean }) {
  const s = useAppStyles();
  const speech = useDevotionSpeech(item.turkishMeaning);
  return <Card><Text style={s.heading}>Dinleme</Text>
    <Text style={s.small}>Bu içerikte Arapça kayıtlı insan sesi henüz bulunmuyor.</Text>
    <Button title="Arapça ses kaydı yok" disabled onPress={() => {}} secondary />
    <Text style={s.body}>Türkçe anlam, cihazının otomatik sesiyle okunur; insan ses kaydı değildir.</Text>
    <Button title={speech.speaking ? 'Seslendirmeyi durdur' : 'Türkçe anlamı otomatik seslendir'} disabled={!speech.available} onPress={() => { if (speech.speaking) speech.stop(); else void speech.play().catch(() => {}); }} />
    {memorizing && <Button title={speech.repeat ? 'Anlam tekrarını durdur' : 'Türkçe anlamı tekrarla'} secondary disabled={!speech.available} onPress={() => { if (speech.repeat) speech.stop(); else void speech.play(true).catch(() => {}); }} />}
    {!speech.available && <><Text style={s.small}>Cihazında Türkçe ses bulunamadı. Türkçe ses paketini etkinleştirdikten sonra yeniden dene.</Text><Button title="Ses seçeneklerini yeniden kontrol et" secondary onPress={() => void speech.refreshVoices()} /></>}
    {!!speech.error && <Text accessibilityRole="alert" style={s.error}>{speech.error}</Text>}
  </Card>;
}
export function DevotionSectionToggle({ title, shown, onPress }: { title: string; shown: boolean; onPress: () => void }) {
  const s = useAppStyles();
  const styles = useScreenStyles();
  return <Pressable accessibilityRole="button" accessibilityState={{ expanded: shown }} onPress={onPress} style={styles.toggle}><Text style={s.label}>{title}</Text><Text style={s.small}>{shown ? 'Gizle' : 'Göster'}</Text></Pressable>;
}
const useScreenStyles = createThemedStyles(t => StyleSheet.create({ toggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48, gap: 12, borderBottomWidth: 1, borderBottomColor: t.border, paddingVertical: 8 } }));
