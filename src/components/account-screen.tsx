import { useAppTheme } from '@/hooks/use-theme';
import { AppText as Text, AppTextInput as TextInput } from '@/components/app-text';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import { accountClient, accountConfigured } from '@/services/account-client';
import { accountError, validAccountEmail, validAccountPassword, validEmailCode } from '@/services/account-validation';
import { initializeAccount, registerAccount, refreshAccountConsent, setEmailContentConsent, signOutAccount, useAccount } from '@/hooks/use-account';
import { useTodayCopy } from '@/hooks/use-today-copy';
import { Button, Card, FilterTabs, Page, useAppStyles } from './app-ui';
import EmailContentConsent from './email-content-consent';
type Mode = 'signup' | 'login' | 'verify' | 'recover' | 'recovery-code' | 'new-password';
export default function AccountScreen() {
  const { colors: palette } = useAppTheme();
  const s = useAppStyles();
 const account = useAccount(); const { language } = useTodayCopy(); const en = language === 'en'; const t = (tr: string, english: string) => en ? english : tr;
 const [mode, setMode] = useState<Mode>('signup'); const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [repeat, setRepeat] = useState(''); const [code, setCode] = useState(''); const [optIn, setOptIn] = useState(false); const [busy, setBusy] = useState(false); const [message, setMessage] = useState(''); const [error, setError] = useState(''); const [confirmExit, setConfirmExit] = useState(false);
 const configured = accountConfigured; const disabled = busy || !configured || !account.ready;
 const changeMode = (next: Mode) => { setMode(next); setPassword(''); setRepeat(''); setCode(''); setMessage(''); setError(''); };
 async function run(action: () => Promise<void>) { if (disabled) return; setBusy(true); setError(''); setMessage(''); try { await action(); } catch (e) { setError(accountError(e, en)); } finally { setBusy(false); } }
 async function submit() {
   if (!validAccountEmail(email) && mode !== 'new-password') { setError(t('Geçerli bir e-posta adresi yaz.', 'Enter a valid email address.')); return; }
   if (['signup', 'new-password'].includes(mode) && (!validAccountPassword(password) || password !== repeat)) { setError(t('Şifren 10–128 karakter olmalı ve iki alanda aynı olmalı.', 'Use 10–128 characters and matching passwords.')); return; }
   if (mode === 'login' && !password) { setError(t('Şifreni yaz.', 'Enter your password.')); return; }
   if (['verify', 'recovery-code'].includes(mode) && !validEmailCode(code)) { setError(t('E-postandaki doğrulama kodunu yaz.', 'Enter the verification code from your email.')); return; }
   await run(async () => {
     const client = accountClient();
     if (mode === 'signup') { const { error } = await registerAccount(email, password, optIn); if (error) throw error; setPassword(''); setRepeat(''); setMode('verify'); setMessage(t('E-postana gelen doğrulama kodunu aşağıya yaz.', 'Enter the verification code sent to your email.')); }
     else if (mode === 'login') { const { error } = await client.auth.signInWithPassword({ email: email.trim(), password }); if (error) throw error; setPassword(''); }
     else if (mode === 'verify' || mode === 'recovery-code') { const { error } = await client.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: mode === 'verify' ? 'email' : 'recovery' }); if (error) throw error; setCode(''); if (mode === 'recovery-code') setMode('new-password'); }
     else if (mode === 'recover') { const { error } = await client.auth.resetPasswordForEmail(email.trim()); if (error) throw error; setMode('recovery-code'); setMessage(t('Hesabın varsa şifre yenileme kodu e-postana gönderildi.', 'If an account exists, a reset code has been sent.')); }
     else { const { error } = await client.auth.updateUser({ password }); if (error) throw error; setPassword(''); setRepeat(''); setMode('login'); setMessage(t('Şifren güncellendi.', 'Your password was updated.')); }
   });
 }
 const recovery = mode === 'new-password' || mode === 'recovery-code';
 return <Page title={t('Hesabın', 'Your account')} subtitle={t('Kayıt olmak tamamen senin tercihin.', 'Creating an account is entirely your choice.')}>
  {!configured && <Card><Text style={s.heading}>{t('Hesap açmadan devam edebilirsin', 'You can continue without an account')}</Text><Text style={s.body}>{t('Kayıt hizmeti henüz açılmadı. E-posta ve şifre bu ekrandan gönderilmez; uygulamanın diğer bölümleri kullanılabilir.', 'Registration is not available yet. This screen will not send an email or password; the rest of the app remains available.')}</Text></Card>}
  {!account.ready && <ActivityIndicator color={palette.text} />}
  {account.error && <Card><Text style={s.error}>{t('Hesabın yüklenemedi. Yerel kayıtların korunuyor.', 'Could not load your account. Local records are preserved.')}</Text><Button secondary title={t('Yeniden dene', 'Retry')} onPress={() => { void initializeAccount(); }} /></Card>}
  {account.session && !recovery ? <>
    <Card><Text style={s.eyebrow}>{t('GİRİŞ YAPILDI', 'SIGNED IN')}</Text><Text style={s.heading}>{account.session.user.email}</Text><Text style={s.small}>{t('Okumaların ve notların bu cihazda kalır; hesap açmak bunları buluta taşımaz.', 'Reading and notes stay on this device; creating an account does not upload them.')}</Text></Card>
    <Card><Text style={s.heading}>{t('E-posta tercihlerin', 'Email preferences')}</Text>{account.consent === null ? <><Text style={s.small}>{account.consentError ? t('Tercihin yüklenemedi. İzin verilmiş sayılmadı.', 'Could not load your preference. Consent has not been assumed.') : t('Tercihin yükleniyor…', 'Loading your preference…')}</Text>{account.consentError && <Button secondary title={t('Tercihi yeniden yükle', 'Reload preference')} onPress={() => { void refreshAccountConsent(); }} />}</> : <EmailContentConsent checked={account.consent} disabled={disabled} en={en} onChange={value => { void run(async () => { await setEmailContentConsent(value); setMessage(t('E-posta tercihin kaydedildi.', 'Your email preference was saved.')); }); }} />}<Text style={s.small}>{t('Hesap doğrulama ve şifre yenileme e-postaları, isteğe bağlı içerik e-postalarından ayrıdır.', 'Account verification and password reset emails are separate from optional content emails.')}</Text></Card>
    {confirmExit ? <Card><Text style={s.heading}>{t('Hesabından çıkılsın mı?', 'Sign out of your account?')}</Text><Text style={s.body}>{t('Bu cihazdaki hesap oturumu kapatılır. Yerel profilin, notların ve ilerlemen silinmez.', 'The account session on this device will end. Your local profile, notes and progress will stay.')}</Text><Button title={t('Çıkış yap', 'Sign out')} disabled={disabled} onPress={() => { void run(async () => { await signOutAccount(); setConfirmExit(false); changeMode('signup'); setEmail(''); setOptIn(false); }); }} /><Button secondary title={t('Vazgeç', 'Cancel')} disabled={busy} onPress={() => setConfirmExit(false)} /></Card> : <Button secondary title={t('Hesaptan çıkış yap', 'Sign out of account')} disabled={disabled} onPress={() => setConfirmExit(true)} />}
  </> : <Card>
    <FilterTabs options={[{ id: 'signup', label: t('Kayıt ol', 'Sign up') }, { id: 'login', label: t('Giriş yap', 'Sign in') }]} selected={mode === 'signup' ? 'signup' : 'login'} onSelect={value => { if (!busy) changeMode(value as Mode); }} />
    <Text style={s.heading}>{mode === 'signup' ? t('İstersen bize katıl', 'Join if you wish') : mode === 'login' ? t('Yeniden hoş geldin', 'Welcome back') : mode === 'new-password' ? t('Yeni şifren', 'Your new password') : mode === 'recover' ? t('Şifreni yenile', 'Reset your password') : t('E-postanı doğrula', 'Verify your email')}</Text>
    {mode !== 'new-password' && <TextInput accessibilityLabel={t('Hesap e-postası', 'Account email')} placeholder={t('E-posta adresin', 'Your email address')} value={email} onChangeText={setEmail} editable={!disabled} maxLength={254} keyboardType="email-address" autoComplete="email" autoCapitalize="none" autoCorrect={false} style={s.input} />}
    {['signup', 'login', 'new-password'].includes(mode) && <TextInput accessibilityLabel={t('Hesap şifresi', 'Account password')} placeholder={t('Şifren', 'Your password')} value={password} onChangeText={setPassword} editable={!disabled} maxLength={128} secureTextEntry autoComplete={mode === 'login' ? 'current-password' : 'new-password'} autoCapitalize="none" autoCorrect={false} style={s.input} />}
    {['signup', 'new-password'].includes(mode) && <><Text style={s.small}>{t('En az 10 karakter. Şifreni başka hesaplarda tekrar kullanma.', 'At least 10 characters. Avoid reusing a password from another account.')}</Text><TextInput accessibilityLabel={t('Şifre tekrarı', 'Repeat password')} placeholder={t('Şifreni tekrar yaz', 'Repeat your password')} value={repeat} onChangeText={setRepeat} editable={!disabled} maxLength={128} secureTextEntry autoComplete="new-password" autoCapitalize="none" autoCorrect={false} style={s.input} /></>}
    {['verify', 'recovery-code'].includes(mode) && <TextInput accessibilityLabel={t('E-posta doğrulama kodu', 'Email verification code')} placeholder={t('E-postandaki kod', 'Code from your email')} value={code} onChangeText={setCode} editable={!disabled} maxLength={10} keyboardType="number-pad" autoComplete="one-time-code" style={s.input} />}
    {mode === 'signup' && <><Text style={s.small}>{t('E-postan hesap işlemleri için kullanılır. İçerik e-postaları için ayrıca izin vermelisin.', 'Your email is used for account operations. Content emails require your separate permission.')}</Text><EmailContentConsent checked={optIn} disabled={disabled} en={en} onChange={setOptIn} /></>}
    <Button title={busy ? t('İşleniyor…', 'Working…') : mode === 'signup' ? t('Hesap oluştur', 'Create account') : mode === 'login' ? t('Giriş yap', 'Sign in') : mode === 'recover' ? t('Yenileme kodu gönder', 'Send reset code') : mode === 'new-password' ? t('Yeni şifreyi kaydet', 'Save new password') : t('Kodu doğrula', 'Verify code')} disabled={disabled} onPress={() => { void submit(); }} />
    {mode === 'login' && <Button secondary title={t('Şifremi unuttum', 'Forgot password')} disabled={disabled} onPress={() => changeMode('recover')} />}
    {['verify', 'recovery-code'].includes(mode) && <Button secondary title={t('Yeni kod gönder', 'Send a new code')} disabled={disabled} onPress={() => { void run(async () => { const client = accountClient(); const { error } = mode === 'verify' ? await client.auth.resend({ type: 'signup', email: email.trim() }) : await client.auth.resetPasswordForEmail(email.trim()); if (error) throw error; setMessage(t('E-postanı kontrol et.', 'Check your email.')); }); }} />}
  </Card>}
  {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}{!!message && <Text accessibilityLiveRegion="polite" style={s.body}>{message}</Text>}
  <Button secondary title={account.session ? t('Profilime dön', 'Back to profile') : t('Hesap açmadan devam et', 'Continue without an account')} disabled={busy} onPress={() => { setPassword(''); setRepeat(''); router.replace(account.session ? '/profil' : '/gunum'); }} />
 </Page>;
}
