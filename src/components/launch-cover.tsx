import { useAppTheme } from '@/hooks/use-theme';
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { useWelcomeSession } from '@/hooks/use-welcome-session';
import WelcomeScreen from './welcome-screen';
import AnalyticsWelcomePrompt from './analytics-welcome-prompt';

// The interactive welcome waits for Start on every cold launch.
// The underlying navigator keeps its destination, including deep links.
export default function LaunchCover({ children, assetsReady = true }: { children: ReactNode; assetsReady?: boolean }) {
  const { colors: t } = useAppTheme();
  const session = useWelcomeSession();
  const [finished, setFinished] = useState(false);
  useEffect(() => {
    if (session.ready && assetsReady) void SplashScreen.hideAsync().catch(() => {});
  }, [assetsReady, session.ready]);
  useEffect(() => {
    // Release only the native splash if resources are slow. Keep Start visible.
    const timer = setTimeout(() => { void SplashScreen.hideAsync().catch(() => {}); }, 3500);
    return () => clearTimeout(timer);
  }, []);
  return <View style={{ flex: 1 }}><View style={{ flex: 1 }} accessibilityElementsHidden={!finished} importantForAccessibility={finished ? 'auto' : 'no-hide-descendants'}>{children}</View>{!finished && <View testID="launch-cover" accessibilityViewIsModal style={[StyleSheet.absoluteFill, { backgroundColor: t.surface }]}>
    <WelcomeScreen onStarted={() => setFinished(true)} />
  </View>}<AnalyticsWelcomePrompt assetsReady={assetsReady && session.ready} /></View>;
}
