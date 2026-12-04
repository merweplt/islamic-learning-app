import { useAppTheme } from '@/hooks/use-theme';
import { AppText as Text } from '@/components/app-text';
import { ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import { useAccount } from '@/hooks/use-account';
import { accountConfigured } from '@/services/account-client';
import { Button, Card, useAppStyles } from './app-ui';
export default function AccountCard({ en = false }: { en?: boolean }) {
  const s = useAppStyles();
  const { colors: t } = useAppTheme();
 const { ready, session, error } = useAccount();
 return <Card><Text style={s.eyebrow}>{en ? 'OPTIONAL ACCOUNT' : 'İSTEĞE BAĞLI HESAP'}</Text><Text style={s.heading}>{session ? (en ? 'Your account' : 'Hesabın') : (en ? 'Your journey, your choice' : 'Kendi hızında, kendi tercihinle')}</Text>{!ready ? <ActivityIndicator color={t.text} /> : session ? <Text style={s.body}>{session.user.email}</Text> : <Text style={s.body}>{en ? 'You can keep using the app without an account. Sign up only if you wish.' : 'Uygulamayı hesap açmadan kullanabilirsin. Dilersen e-posta ve şifreyle kayıt ol.'}</Text>}{error && <Text style={s.error}>{en ? 'Your account status could not be loaded.' : 'Hesap durumu yüklenemedi.'}</Text>}{!accountConfigured && <Text style={s.small}>{en ? 'Registration is being prepared. You can continue without an account.' : 'Kayıt hizmeti hazırlanıyor. Hesap açmadan devam edebilirsin.'}</Text>}<Button title={session ? (en ? 'Manage account' : 'Hesabımı yönet') : (en ? 'Sign up or sign in' : 'Kaydol veya giriş yap')} secondary={!session} onPress={() => router.push('/hesap')} /></Card>;
}
