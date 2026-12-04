import { createThemedStyles, useAppTheme } from '@/hooks/use-theme';
import { AppText as Text, AppTextInput as TextInput } from '@/components/app-text';
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { saveLocalProfile, validateProfile, type LocalProfile } from '@/hooks/use-local-profile';
import { DesignIcon, useDesignStyles } from './design-ui';


export default function ProfileIntroduction({ profile, onClose, firstTime = false }: { profile: LocalProfile | null; onClose: () => void; firstTime?: boolean }) {
  const ui = useDesignStyles();
  const styles = useScreenStyles();
  const { colors: t, dark: night, selectTheme } = useAppTheme();
  const [name, setName] = useState(profile?.name ?? '');
  const [email, setEmail] = useState(profile?.email ?? '');
  const [welcome, setWelcome] = useState(firstTime);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const appearance = night ? 'night' : 'day';
  const colors = { background: t.background, panel: t.surface, text: t.text, muted: t.textMuted, primary: t.primary, input: t.surfaceLow, border: t.border, button: t.primary, buttonText: t.onPrimary };

  async function save(skip = false) {
    if (saving) return;
    const error = skip ? '' : validateProfile(name, email);
    if (error) { setMessage(error); return; }
    setSaving(true);
    try { await saveLocalProfile(name, email, skip, appearance); onClose(); }
    catch { setMessage('Bilgilerin kaydedilemedi. Tekrar deneyebilirsin.'); }
    finally { setSaving(false); }
  }
  const buttonStyle = [ui.action, { backgroundColor: colors.button }, saving && styles.disabled];
  return <Modal visible animationType="slide" onRequestClose={() => { if (!saving) { if (welcome || !firstTime) onClose(); else setWelcome(true); } }}>
    <View style={[ui.screen, { backgroundColor: colors.background }]}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: t.background + (welcome ? '30' : 'CC') }]} />
      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView style={ui.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
            <View style={styles.top}>
              <View style={ui.row}><DesignIcon name="leaf" size={24} color={colors.primary} /><Text style={[styles.brand, { color: colors.primary }]}>İSLAM</Text></View>
              <View style={[styles.toggle, { backgroundColor: colors.panel, borderColor: colors.border }]}>
                {(['day', 'night'] as const).map(mode => <Pressable key={mode} disabled={saving} accessibilityRole="button" accessibilityLabel={mode === 'day' ? 'Giriş ekranında gündüz görünümü' : 'Giriş ekranında gece görünümü'} accessibilityState={{ selected: appearance === mode, disabled: saving }} onPress={() => void selectTheme(mode === 'night' ? 'night' : 'emerald')}
                  style={({ pressed }) => [styles.mode, appearance === mode && { backgroundColor: colors.button }, pressed && ui.pressed]}>
                  <DesignIcon name={mode === 'day' ? 'sun' : 'moon'} size={17} color={appearance === mode ? colors.buttonText : colors.primary} />
                </Pressable>)}
              </View>
            </View>
            {welcome ? <View style={styles.welcome}>
              <View style={styles.welcomeCard}>
                <View style={styles.accent} />
                <Text style={[styles.welcomeTitle, { color: colors.text }]}>Hoş geldin.</Text>
                <Text style={[styles.welcomeDescription, { color: colors.muted }]}>Bir kıssa oku. Bir düşünceni sakla.</Text>
                {message !== '' && <Text accessibilityLiveRegion="polite" style={[ui.small, { color: t.onPrimary }]}>{message}</Text>}
                <Pressable accessibilityRole="button" disabled={saving} onPress={() => { setWelcome(false); setMessage(''); }} style={({ pressed }) => [styles.welcomeButton, saving && styles.disabled, pressed && ui.pressed]}><Text style={styles.welcomeButtonText}>Başlayalım</Text><DesignIcon name="arrow" color={t.text} size={18} /></Pressable>
                <Pressable accessibilityRole="button" disabled={saving} onPress={() => void save(true)} style={styles.skip}><Text style={[styles.skipText, { color: t.onPrimary }]}>{saving ? 'Kaydediliyor…' : 'Misafir olarak keşfet'}</Text></Pressable>
              </View>
            </View> : <View style={[styles.form, { backgroundColor: colors.panel }]}>
              <Text style={[ui.title, { color: colors.text }]}>{firstTime ? 'Seni nasıl çağıralım?' : 'Sana ait bilgiler'}</Text>
              <Text style={[ui.body, { color: colors.muted }]}>{firstTime ? 'Adın ya da sevdiğin bir isim yeterli.' : 'İsmini ve e-posta adresini buradan değiştirebilirsin.'}</Text>
              <TextInput accessibilityLabel="Adın" placeholder="İsmin" placeholderTextColor={colors.muted} value={name} onChangeText={setName} maxLength={40} autoComplete="given-name" editable={!saving} style={[styles.input, { color: colors.text, backgroundColor: colors.input, borderColor: colors.border }]} />
              <Text style={[ui.label, { color: colors.text }]}>E-posta (isteğe bağlı)</Text>
              <TextInput accessibilityLabel="E-posta, isteğe bağlı" placeholder="ornek@mail.com" placeholderTextColor={colors.muted} value={email} onChangeText={setEmail} maxLength={254} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" editable={!saving} style={[styles.input, { color: colors.text, backgroundColor: colors.input, borderColor: colors.border }]} />
              <Text style={[ui.small, { color: colors.muted }]}>E-postanı boş bırakabilirsin. Şu an e-posta göndermiyoruz; ileride göndermek için ayrıca iznini isteyeceğiz.</Text>
              <Text style={[ui.small, { color: colors.muted }]}>Bilgilerin bu cihazda saklanır. Bu adım bir hesap oluşturmaz.</Text>
              {message !== '' && <Text accessibilityLiveRegion="polite" style={[ui.body, { color: colors.text }]}>{message}</Text>}
              <Pressable accessibilityRole="button" disabled={saving} accessibilityState={{ disabled: saving }} onPress={() => void save()} style={({ pressed }) => [buttonStyle, pressed && ui.pressed]}><Text style={[ui.actionText, { color: colors.buttonText }]}>{saving ? 'Kaydediliyor…' : firstTime ? 'Devam Et' : 'Kaydet'}</Text></Pressable>
              <Pressable accessibilityRole="button" disabled={saving} onPress={() => firstTime ? void save(true) : onClose()} style={styles.skip}><Text style={[styles.skipText, { color: colors.primary }]}>{firstTime ? 'Şimdilik geç' : 'Vazgeç'}</Text></Pressable>
            </View>}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  </Modal>;
}
const useScreenStyles = createThemedStyles(t => StyleSheet.create({
  safe: { flex: 1 },
  content: { flexGrow: 1, padding: 24, gap: 24, width: '100%', maxWidth: 468, alignSelf: 'center' },
  top: { gap: 12, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' },
  brand: { fontSize: 20, fontWeight: '600', letterSpacing: 2 },
  toggle: { flexDirection: 'row', padding: 4, borderRadius: 28, borderWidth: 1, gap: 4 },
  mode: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 23 },
  welcome: { flex: 1, justifyContent: 'flex-end', paddingTop: 100, paddingBottom: 16 },
  welcomeCard: { gap: 14 },
  accent: { width: 32, height: 2, backgroundColor: t.surfaceHigh, marginBottom: 8 },
  welcomeTitle: { fontSize: 30, lineHeight: 40, fontWeight: '500', color: t.onPrimary },
  welcomeDescription: { fontSize: 15, lineHeight: 24, color: t.onPrimary, marginBottom: 12 },
  welcomeButton: { minHeight: 50, borderRadius: 10, backgroundColor: t.surface, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12 },
  welcomeButtonText: { fontSize: 14, lineHeight: 22, fontWeight: '600', color: t.text },
  form: { padding: 20, borderRadius: 16, gap: 18, marginVertical: 12 },
  input: { minHeight: 52, padding: 14, borderRadius: 8, borderWidth: 1, fontSize: 16 },
  disabled: { opacity: 0.5 },
  skip: { minHeight: 44, justifyContent: 'center', alignItems: 'center' }, skipText: { fontSize: 14, lineHeight: 22 },
}));
