import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AppText as Text } from '@/components/app-text';
import { useTodayCopy } from '@/hooks/use-today-copy';
import { analytics, isAnalyticsPilotEnabled } from '@/services/app-analytics';
import { Button, Card, useAppStyles } from './app-ui';

const promptKey = '@ayetiz/analytics-prompt-seen/v1';

export default function AnalyticsWelcomePrompt({ assetsReady }: { assetsReady: boolean }) {
  const s = useAppStyles();
  const en = useTodayCopy().language === 'en';
  const { ready, enabled } = useSyncExternalStore(
    analytics.subscribe, analytics.getSnapshot, analytics.getServerSnapshot,
  );
  const [show, setShow] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!ready || !isAnalyticsPilotEnabled()) return;
    if (enabled) {
      void AsyncStorage.setItem(promptKey, '1').catch(() => {});
      return;
    }
    let active = true;
    void AsyncStorage.getItem(promptKey).then(value => {
      if (active) setShow(value !== '1');
    }).catch(() => {});
    return () => { active = false; };
  }, [ready, enabled]);

  function dismiss() {
    setShow(false);
    void AsyncStorage.setItem(promptKey, '1').catch(() => {});
  }

  async function accept() {
    setSaving(true);
    setFailed(false);
    if (await analytics.setConsent(true)) dismiss();
    else setFailed(true);
    setSaving(false);
  }

  if (!assetsReady || !show || enabled) return null;

  return (
    <Modal transparent animationType="fade" onRequestClose={() => { if (!saving) dismiss(); }}>
      <ScrollView contentContainerStyle={styles.backdrop}>
        <Card style={styles.card}>
          <View style={s.row}>
            <Text accessibilityRole="header" style={[s.heading, s.flex]}>
              {en ? 'Allow usage analytics?' : 'Kullanım analitiğine izin verir misin?'}
            </Text>
            <Pressable accessibilityRole="button"
              accessibilityLabel={en ? 'Close and continue without analytics' : 'Kapat ve ölçüm olmadan devam et'}
              disabled={saving} onPress={dismiss} style={s.iconButton}>
              <Text style={s.heading}>×</Text>
            </Pressable>
          </View>
          <Text style={s.body}>
            {en
              ? 'We count screen and content opens and lesson progress to improve the app. Content counts are kept separate from your account and installation ID.'
              : 'Uygulamayı geliştirmek için ekran ve içerik açılışlarını, ders başlatma ve tamamlama sayılarını ölçeriz. İçerik sayaçları hesabından ve kurulum kimliğinden ayrı tutulur.'}
          </Text>
          <Text style={s.small}>
            {en
              ? 'You can close this message and keep using the app. Change your choice anytime in Profile.'
              : 'Bu kartı kapatıp ölçüm olmadan devam edebilirsin. Tercihini istediğin zaman Profil’den değiştirebilirsin.'}
          </Text>
          {failed && <Text accessibilityRole="alert" style={s.error}>
            {en ? 'Your permission could not be saved. Try again.' : 'İzin kaydedilemedi. Tekrar dene.'}
          </Text>}
          <Button title={en ? 'Yes' : 'Evet'} disabled={saving} onPress={() => void accept()} />
        </Card>
      </ScrollView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: 'rgba(0, 0, 0, 0.55)' },
  card: { width: '100%', maxWidth: 440 },
});
