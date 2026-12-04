import { useFonts } from 'expo-font';
import { uiFontAssets } from '@/constants/ui-fonts';
import { TypographyProvider } from '@/components/app-text';
import { useEffect } from 'react';
import { initializeAccount } from '@/hooks/use-account';
import { useAnalyticsPilot } from '@/hooks/use-analytics-pilot';
import { analytics } from '@/services/app-analytics';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { Appearance, Platform, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useAppTheme } from '@/hooks/use-theme';
import LaunchCover from '@/components/launch-cover';
void SplashScreen.preventAutoHideAsync().catch(() => {});
export default function RootLayout() {
  useAnalyticsPilot();
  const { colors, dark, ready } = useAppTheme();
  const [fontsLoaded, fontError] = useFonts(uiFontAssets);
  useEffect(() => { void initializeAccount(); }, []);
  useEffect(() => { void analytics.initialize(); }, []);
  useEffect(() => {
    if (!ready) return;
    if (Platform.OS !== 'web') Appearance.setColorScheme(dark ? 'dark' : 'light');
    void SystemUI.setBackgroundColorAsync(colors.background).catch(() => {});
  }, [ready, dark, colors.background]);
  // Keep the native splash until the saved palette is known. On web render no
  // default-colored screen, which also keeps server/client hydration consistent.
  if (!ready) return null;
  const navigationTheme = dark ? DarkTheme : DefaultTheme;
  return <TypographyProvider ready={fontsLoaded}><ThemeProvider value={{ ...navigationTheme, colors: { ...navigationTheme.colors, background: colors.background, card: colors.surface, text: colors.text, border: colors.border, notification: colors.accent, primary: colors.primary } }}>
    <View style={{ flex: 1, backgroundColor: colors.background }}><StatusBar style={dark ? 'light' : 'dark'} />
    <LaunchCover assetsReady={fontsLoaded || !!fontError}><Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Screen name="(tabs)" /><Stack.Screen name="okuyucu" options={{ animation: 'fade' }} />
    </Stack></LaunchCover></View>
  </ThemeProvider></TypographyProvider>;
}
