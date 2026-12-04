import { useAppTheme } from '@/hooks/use-theme';
import { AppText as Text, AppTextInput as TextInput } from '@/components/app-text';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useLearning, learningStore, updateReaderPreferences } from '@/hooks/use-learning';
import { loadLocalProfile, saveLocalProfile, saveProfilePhoto, signOutLocalProfile, useLocalProfile, validateProfile } from '@/hooks/use-local-profile';
import { useTodayCopy } from '@/hooks/use-today-copy';
import { disableDailyReminder, enableDailyReminder, getDailyReminder } from '@/services/reminders';
import { Button, Card, Page, useAppStyles, StorageStatus } from './app-ui';
import ProfileAvatar from './profile-avatar';
import AccountCard from './account-card';
import AnalyticsConsentCard from './analytics-consent-card';
import ThemeSelection from './theme-selection';
export default function ProfileScreen() {
  const { colors: palette } = useAppTheme();
  const s = useAppStyles();
  const { data } = useLearning(); const { profile, ready: profileReady, error: profileError } = useLocalProfile(); const { language } = useTodayCopy(); const en = language === 'en'; const t = (tr: string, english: string) => en ? english : tr;
  const [confirmExit, setConfirmExit] = useState(false);
  const [editing, setEditing] = useState(false); const [name, setName] = useState(''); const [email, setEmail] = useState('');
  const [reminder, setReminder] = useState<boolean | null>(null); const [busy, setBusy] = useState(false); const [message, setMessage] = useState('');
  useEffect(() => { let alive = true; getDailyReminder().then(value => { if (alive) setReminder(value); }).catch(() => { if (alive) setMessage('Hatırlatma durumu okunamadı. / Could not read reminder settings.'); }); return () => { alive = false; }; }, []);
  async function changeReminder() {
    setBusy(true); setMessage('');
    try {
      if (reminder) { await disableDailyReminder(); await learningStore.update(d => ({ ...d, reminderId: null })); setReminder(false); }
      else { const id = await enableDailyReminder(); try { await learningStore.update(d => ({ ...d, reminderId: id })); } catch (e) { await disableDailyReminder(); throw e; } setReminder(true); }
    } catch { setMessage(t('Hatırlatma değiştirilemedi. Cihaz bildirim iznini kontrol et.', 'Could not change reminder. Check notification permission.')); setReminder(await getDailyReminder().catch(() => null)); }
    finally { setBusy(false); }
  }
  async function pickPhoto() {
    if (!profileReady || profileError) return;
    setMessage(''); setBusy(true);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.35, base64: true });
      if (result.canceled) return;
      const encoded = result.assets[0]?.base64;
      const mime = encoded?.startsWith('/9j/') ? 'jpeg' : encoded?.startsWith('iVBOR') ? 'png' : encoded?.startsWith('UklGR') ? 'webp' : null;
      if (!encoded || !mime) throw Error('format');
      if (encoded.length > 1499900) { setMessage(t('Fotoğraf çok büyük. Daha küçük bir JPG seçebilir veya fotoğrafı kırpabilirsin.', 'This photo is too large. Choose a smaller JPG or crop it.')); return; }
      await saveProfilePhoto(`data:image/${mime};base64,${encoded}`);
    } catch { setMessage(t('Fotoğraf seçilemedi veya kaydedilemedi. JPG, PNG ya da WebP bir fotoğrafla yeniden dene.', 'Could not select or save the photo. Try a JPG, PNG or WebP image.')); }
    finally { setBusy(false); }
  }
  async function save() {
    if (!profileReady || profileError) return;
    const invalid = validateProfile(name, email); if (invalid) { setMessage(en ? 'Enter a name (up to 40 characters) and a valid optional email.' : invalid); return; }
    setBusy(true); setMessage('');
    try { await saveLocalProfile(name, email); setEditing(false); }
    catch { setMessage(t('Profil kaydedilemedi. Bilgilerin korunuyor.', 'Could not save profile. Your details are preserved.')); }
    finally { setBusy(false); }
  }
  return <><Page plain title={t('Profil ve Ayarlar', 'Profile and Settings')} subtitle={t('Kendi hızında, kendi düzeninde.', 'Your pace, your preferences.')}><StorageStatus /><AccountCard en={en} />
    <Card><Text style={s.eyebrow}>{!profileReady ? t('PROFİL YÜKLENİYOR', 'LOADING PROFILE') : profileError ? t('KAYDIN KORUNUYOR', 'YOUR RECORD IS PRESERVED') : t(profile ? 'BU CİHAZDAKİ PROFİLİN' : 'MİSAFİR OLARAK KEŞFEDİYORSUN', profile ? 'YOUR PROFILE ON THIS DEVICE' : 'EXPLORING AS A GUEST')}</Text>{!profileReady && <ActivityIndicator color={palette.text} accessibilityLabel={t('Profil yükleniyor', 'Loading profile')} />}<View style={[s.row, { gap: 18 }]}><ProfileAvatar profile={profile} size={72} /><View style={s.flex}><Text style={s.heading}>{profile?.name || t('Hoş geldin', 'Welcome')}</Text>{!!profile?.email && <Text style={s.small}>{profile.email}</Text>}</View></View>
      <Button title={t('Fotoğraf seç veya değiştir', 'Choose or change photo')} secondary disabled={busy || !profileReady || profileError} onPress={() => void pickPhoto()} />
      {!!profile?.photoUri && <Button title={t('Fotoğrafı kaldır', 'Remove photo')} secondary disabled={busy || !profileReady || profileError} onPress={() => { setBusy(true); void saveProfilePhoto(null).catch(() => setMessage(t('Fotoğraf kaldırılamadı.', 'Could not remove photo.'))).finally(() => setBusy(false)); }} />}
      <Button title={profile ? t('Profil bilgilerimi düzenle', 'Edit my profile') : t('Bu cihazda profil oluştur', 'Create a profile on this device')} secondary={!!profile} disabled={busy || !profileReady || profileError} onPress={() => { setName(profile?.name || ''); setEmail(profile?.email || ''); setMessage(''); setEditing(true); }} />
      <Text style={s.small}>{t('Fotoğraf yalnızca bu cihazda saklanır; bir sunucuya yüklenmez.', 'Your photo stays on this device; it is not uploaded.')}</Text>{profileError && <><Text accessibilityRole="alert" style={s.error}>{t('Profil okunamadı. Mevcut kayıt korunuyor.', 'Profile could not be read. Existing data is preserved.')}</Text><Button secondary title={t('Profili yeniden yükle', 'Reload profile')} disabled={busy} onPress={() => { setBusy(true); void loadLocalProfile().finally(() => setBusy(false)); }} /></>}
    </Card>
    <ThemeSelection en={en} />
    <Card><Text style={s.heading}>{t('Dil', 'Language')}</Text><View accessibilityRole="radiogroup" accessibilityLabel={t('Uygulama dili', 'App language')} style={s.row}>{(['tr', 'en'] as const).map(lang => <Pressable key={lang} accessibilityRole="radio" accessibilityState={{ checked: language === lang, disabled: busy }} disabled={busy} onPress={() => { setBusy(true); void updateReaderPreferences({ language: lang }).catch(() => setMessage(t('Dil değiştirilemedi.', 'Could not change language.'))).finally(() => setBusy(false)); }} style={[s.chip, language === lang && s.chipActive]}><Text style={s.label}>{lang === 'tr' ? 'Türkçe' : 'English'}</Text></Pressable>)}</View><Text style={s.small}>{t('Dil tercihin okuyucu ve desteklenen uygulama ekranlarında kullanılır.', 'Your language preference is used in the reader and supported app screens.')}</Text></Card>
    <Card><Text style={s.heading}>{t('Bildirim tercihleri', 'Notification Preferences')}</Text><Text style={s.body}>{t('Her gün cihazının yerel saatine göre 21.30’da isteğe bağlı düşünme hatırlatması. Namaz vakti bildirimi değildir.', 'An optional daily reflection reminder at 21:30 in your device’s local time. This is not a prayer-time notification.')}</Text><Text style={s.small}>{Platform.OS === 'web' ? t('Yerel bildirim web sürümünde desteklenmiyor.', 'Local notifications are unavailable on the web.') : reminder === null ? t('Durum denetleniyor…', 'Checking…') : reminder ? t('Hatırlatma açık.', 'Reminder enabled.') : t('Hatırlatma kapalı.', 'Reminder disabled.')}</Text><Button title={reminder ? t('Hatırlatmayı kapat', 'Disable reminder') : t('Hatırlatmayı aç', 'Enable reminder')} disabled={busy || Platform.OS === 'web' || reminder === null} onPress={() => void changeReminder()} /></Card>
    <Card><Text style={s.heading}>{t('Okuma tercihlerin', 'Reading Preferences')}</Text><Text style={s.body}>{t('Arapça yazı boyutu', 'Arabic text size')}: {data.reader.fontSize}</Text><Text style={s.small}>{t('Yazı boyutunu, görünümü ve dinleyeceğin kişiyi Kur’an okuyucusundaki Ayarlar bölümünden değiştirebilirsin.', 'Change text size, appearance and reciter in the Qur’an reader settings.')}</Text><Button secondary title={t('Kur’an okuyucusunu aç', 'Open the Qur’an reader')} onPress={() => router.push('/kuran')} /></Card>
    <AnalyticsConsentCard en={en} />
    <Card><Text style={s.heading}>{t('Gizlilik ve hesap', 'Privacy and Account')}</Text><Text style={s.body}>{t('Bu bölümdeki profil bilgileri bu cihazda saklanır. E-posta/şifreyle hesap işlemleri ayrı Hesabın bölümündedir. Hesap açmak notlarını otomatik olarak buluta yüklemez.', 'This profile stays on this device. Email/password accounts are managed separately under Your account. Creating an account does not automatically upload your notes.')}</Text><Text style={s.small}>{t('Okumaların, notların ve fotoğrafın bu cihazdadır. Uygulama verisini silmek kayıtlarını da siler. Yerel profilden çıkmak öğrenme kayıtlarını silmez.', 'Your reading, notes and photo are on this device. Clearing app data removes them. Leaving the local profile keeps your learning records.')}</Text></Card>
    <Button title={t('Kaynaklar ve Kullanım Bilgileri', 'Sources and Usage Information')} secondary onPress={() => router.push('/kaynaklar')} />
    <Button title={t('Karşılama ekranını görüntüle', 'Preview welcome screen')} secondary onPress={() => router.push('/karsilama')} />
    {profile && <Button title={t('Yerel profilden çık', 'Leave local profile')} secondary disabled={busy || !profileReady || profileError} onPress={() => { setMessage(''); setConfirmExit(true); }} />}

    {!!message && !editing && <Text accessibilityRole="alert" style={s.error}>{message}</Text>}
  </Page><Modal visible={editing} animationType="none" onRequestClose={() => { if (!busy) setEditing(false); }}><Page plain title={profile ? t('Profilini Düzenle', 'Edit Your Profile') : t('Profilini Oluştur', 'Create Your Profile')} back={false}><Text style={s.small}>{t('Bu bilgiler yalnızca yerel profilini günceller; bir hesap oluşturmaz.', 'These details update your local profile only; they do not create an account.')}</Text><TextInput accessibilityLabel={t('Adın', 'Your name')} placeholder={t('Adın', 'Your name')} value={name} onChangeText={setName} maxLength={40} editable={!busy} autoComplete="given-name" style={s.input} /><TextInput accessibilityLabel={t('E-posta, isteğe bağlı', 'Email, optional')} placeholder={t('E-posta, isteğe bağlı', 'Email, optional')} value={email} onChangeText={setEmail} maxLength={254} editable={!busy} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} style={s.input} /><Button title={t('Kaydet', 'Save')} disabled={busy} onPress={() => void save()} /><Button title={t('Vazgeç', 'Cancel')} secondary disabled={busy} onPress={() => setEditing(false)} />{!!message && <Text accessibilityRole="alert" style={s.error}>{message}</Text>}</Page></Modal>
    <Modal visible={confirmExit} transparent animationType="none" onRequestClose={() => { if (!busy) setConfirmExit(false); }}><View style={{ flex: 1, backgroundColor: palette.primary + '66', justifyContent: 'center' }}><ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24 }}><View accessibilityViewIsModal style={{ width: '100%', maxWidth: 390, alignSelf: 'center' }}><Card><Text accessibilityRole="header" style={s.heading}>{t('Profilden ayrılmak istiyor musun?', 'Leave this local profile?')}</Text><Text style={s.body}>{t('Bu cihazdaki adın, e-posta bilgin ve profil fotoğrafın kaldırılır. Tekrar profil oluşturabilirsin.', 'Your name, email and profile photo will be removed from this device. You can create a profile again.')}</Text><Text style={s.small}>{t('Şükür ve tefekkür notların, favorilerin, okuma ve ders ilerlemen bu cihazda kalır. Bu işlem gerçek bir hesap oturumunu kapatmaz.', 'Your gratitude and journal notes, favorites, reading and lesson progress stay on this device. This does not sign out of an online account.')}</Text><Button title={busy ? t('Çıkılıyor…', 'Leaving…') : t('Profilden ayrıl', 'Leave profile')} disabled={busy} onPress={() => { setBusy(true); void signOutLocalProfile().then(() => { setConfirmExit(false); router.replace('/yolculugum'); }).catch(() => { setConfirmExit(false); setMessage(t('Profil çıkışı yapılamadı. Bilgilerin korunuyor; yeniden dene.', 'Could not leave profile. Your details are preserved; try again.')); }).finally(() => setBusy(false)); }} /><Button title={t('Vazgeç', 'Cancel')} secondary disabled={busy} onPress={() => setConfirmExit(false)} /></Card></View></ScrollView></View></Modal></>;
}
