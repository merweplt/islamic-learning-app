import { useState, useSyncExternalStore } from 'react';
import { Switch, View } from 'react-native';
import { AppText as Text } from '@/components/app-text';
import { analytics } from '@/services/app-analytics';
import { Button, Card, useAppStyles } from './app-ui';

export default function AnalyticsConsentCard({ en }: { en: boolean }) {
  const s = useAppStyles();
  const { ready, enabled, error } = useSyncExternalStore(
    analytics.subscribe, analytics.getSnapshot, analytics.getServerSnapshot,
  );
  const [saving, setSaving] = useState(false);
  const title = en ? 'Usage analytics' : 'Kullanım analitiği';
  const needsCleanup = error === 'clear' || error === 'revoke';

  async function change(granted: boolean) {
    setSaving(true);
    try {
      await analytics.setConsent(granted);
    } finally {
      setSaving(false);
    }
  }

  return <Card>
    <View style={s.row}>
      <Text style={[s.heading, s.flex]}>{title}</Text>
      <Switch accessibilityLabel={title} value={enabled}
        disabled={!ready || saving || needsCleanup} onValueChange={value => void change(value)} />
    </View>
    <Text style={s.body}>{en
      ? 'If you opt in, we can use the days you use the app and the screens you visit to understand which features are useful. Counts of chapter and course opens and lesson starts and completions help us improve content. Technical error codes help us find problems.'
      : 'İzin verirsen uygulamayı hangi günlerde kullandığın ve hangi ekranları açtığın, hangi özelliklerin işe yaradığını anlamamıza yardımcı olur. Sure ve kurs açılışları ile ders başlatma ve tamamlama sayıları içerikleri geliştirmemize, teknik hata kodları sorunları bulmamıza yardımcı olur.'}</Text>
    <Text style={s.small}>{en
      ? 'General usage uses a random ID. Content counts are kept separate from this ID and your account. Email, location, notes and religious text are excluded. This optional setting is separate from email preferences. Turning it off clears pending records on this device.'
      : 'Genel kullanım ölçümünde rastgele bir kimlik kullanılır. İçerik sayımları bu kimlikten ve hesabından ayrı tutulur. E-posta, konum, notlar ve dini metinler toplanmaz. Bu isteğe bağlı izin e-posta tercihlerinden bağımsızdır. Kapatırsan cihazdaki bekleyen kayıtlar silinir.'}</Text>
    {!__DEV__ && process.env.EXPO_PUBLIC_ANALYTICS_WEB_PILOT === '1' && <Text style={s.small}>{en
      ? 'If you opt in, analytics are sent to the pilot server in Frankfurt. You can still use the app with analytics off.'
      : 'İzin verirsen ölçüm verileri Frankfurt’taki pilot sunucuya gönderilir. Ölçümü kapalı tutarak uygulamayı kullanabilirsin.'}</Text>}
    {error === 'read' && <>
      <Text accessibilityRole="alert" style={s.error}>{en ? 'The setting could not be read. Analytics are off.' : 'Ayar okunamadı. Ölçüm kapalı.'}</Text>
      <Button secondary title={en ? 'Try again' : 'Tekrar dene'} onPress={() => void analytics.initialize()} />
    </>}
    {error === 'enable' && <Text accessibilityRole="alert" style={s.error}>{en ? 'Your permission could not be saved. Try again.' : 'İzin kaydedilemedi. Tekrar dene.'}</Text>}
    {needsCleanup && <>
      <Text accessibilityRole="alert" style={s.error}>{error === 'revoke'
        ? (en ? 'Analytics are off for this session. Retry saving your choice before closing the app.' : 'Bu oturumda ölçüm kapalı. Uygulamayı kapatmadan önce tercihini kaydetmeyi tekrar dene.')
        : (en ? 'Analytics are off. Retry clearing pending records.' : 'Ölçüm kapalı. Bekleyen kayıtları silmeyi tekrar dene.')}</Text>
      <Button secondary disabled={saving} title={en ? 'Retry clearing' : 'Silmeyi tekrar dene'} onPress={() => void change(false)} />
    </>}
  </Card>;
}
