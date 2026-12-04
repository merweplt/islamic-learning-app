import { Redirect, useLocalSearchParams } from 'expo-router';
import WelcomeScreen from '@/components/welcome-screen';
import { useWelcomeSession } from '@/hooks/use-welcome-session';
export default function Index() {
  const { kesif } = useLocalSearchParams<{ kesif?: string }>();
  const session = useWelcomeSession();
  const href = kesif === 'yol' ? '/isimler' : kesif === 'bahce' ? '/merhamet' : kesif === 'siyer' ? '/siyer' : kesif === 'kuran' ? '/kuran' : '/gunum';
  if (!session.ready) return null;
  if (!kesif && !session.completed) return <WelcomeScreen />;
  return <Redirect href={href} />;
}
