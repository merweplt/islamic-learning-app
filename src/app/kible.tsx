import { createThemedStyles } from '@/hooks/use-theme';
import { AppText as Text } from '@/components/app-text';
import { useCallback, useRef, useState } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import * as Location from 'expo-location';
import { qiblaBearing } from '@/services/prayer-times';
import { Button, Card, Page, useAppStyles } from '@/components/app-ui';
export default function Qibla() {
  const s = useAppStyles();
  const styles = useStylesStyles();
  const [bearing, setBearing] = useState<number | null>(null); const [heading, setHeading] = useState<number | null>(null); const [accuracy, setAccuracy] = useState(0); const [message, setMessage] = useState(''); const [busy, setBusy] = useState(false);
  const subscription = useRef<Location.LocationSubscription | null>(null); const alive = useRef(true);
  useFocusEffect(useCallback(() => { alive.current = true; return () => { alive.current = false; subscription.current?.remove(); subscription.current = null; }; }, []));
  async function start() {
    subscription.current?.remove(); setBusy(true); setMessage(''); setHeading(null);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) { setMessage('Konum izni verilmedi. Kıble yönünü hesaplamak için izin gerekli; izin vermeden diğer bölümleri kullanabilirsin.'); return; }
      let locationTimeout: ReturnType<typeof setTimeout> | undefined;
      const position = await Promise.race([Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), new Promise<never>((_, reject) => { locationTimeout = setTimeout(() => reject(new Error('Location timeout')), 20000); })]).finally(() => clearTimeout(locationTimeout));
      if (!alive.current) return;
      setBearing(qiblaBearing(position.coords.latitude, position.coords.longitude));
      if (Platform.OS === 'web') { setMessage('Tarayıcıda canlı pusula desteklenmiyor. Gösterilen açı gerçek kuzeye göredir.'); return; }
      const sub = await Location.watchHeadingAsync(value => { if (alive.current) { setAccuracy(value.accuracy); setHeading(value.trueHeading >= 0 ? value.trueHeading : null); if (value.trueHeading < 0) setMessage('Gerçek kuzey bilgisi henüz yok. Telefonu açık alanda düz tutup kalibre et.'); } });
      if (!alive.current) sub.remove(); else subscription.current = sub;
    } catch { if (alive.current) setMessage('Konum veya pusula alınamadı. Cihazında konum hizmetini açıp tekrar dene.'); }
    finally { if (alive.current) setBusy(false); }
  }
  const rotation = bearing === null ? 0 : bearing - (heading ?? 0);
  return <Page title="Kıble yönü" subtitle="Bulunduğun konumdan Kâbe’ye yönel."><Card><Text style={s.body}>Konumun yalnızca bu ekranda yön hesaplamak için kullanılır; kaydedilmez veya sunucuya gönderilmez.</Text><Button title={busy ? 'Konum alınıyor…' : bearing === null ? 'Konumumla yönü bul' : 'Yönü yeniden ölç'} disabled={busy} onPress={() => void start()} /></Card>
    {bearing !== null && <Card style={{ alignItems: 'center' }}><View style={styles.compass}><Text style={styles.north}>{heading === null ? 'GERÇEK KUZEY' : 'TELEFONU DÜZ TUT'}</Text><View style={{ transform: [{ rotate: `${rotation}deg` }] }}><Text style={styles.arrow}>↑</Text></View><Text style={s.eyebrow}>KIBLE</Text></View><Text style={s.heading}>{Math.round(bearing)}°</Text><Text style={[s.body, { textAlign: 'center' }]}>{heading === null ? 'Gerçek kuzeyden saat yönünde ölçülen açı.' : 'Ok, Kâbe yönünü gösterir.'}</Text>{heading !== null && accuracy < 2 && <Text style={s.error}>Pusula doğruluğu düşük. Telefonu metal eşyalardan uzaklaştırıp kalibre et.</Text>}</Card>}
    {!!message && <Text accessibilityLiveRegion="polite" style={s.body}>{message}</Text>}{Platform.OS !== 'web' && <Button title="Cihaz izinlerini aç" secondary onPress={() => { void Linking.openSettings().catch(() => setMessage('Ayarlar açılamadı. Telefonunun ayarlarından konum iznini düzenleyebilirsin.')); }} />}
    <Text style={s.small}>Yön, küresel başlangıç kerteriziyle hesaplanır. Pusula desteği ve doğruluğu cihaza bağlıdır; gerçek cihazda kalibrasyon gerekir.</Text>
  </Page>;
}
const useStylesStyles = createThemedStyles(t => StyleSheet.create({ compass: { width: 236, height: 236, borderRadius: 118, borderWidth: 1, borderColor: t.border, backgroundColor: t.surface, alignItems: 'center', justifyContent: 'space-around', padding: 22 }, north: { fontSize: 9, color: t.primary, letterSpacing: 1.2 }, arrow: { fontSize: 88, lineHeight: 110, color: t.text } }));
