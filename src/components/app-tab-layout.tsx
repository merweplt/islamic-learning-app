import { useAppTheme } from '@/hooks/use-theme';
import { useTypographyReady } from './app-text';
import { useMainScreenLayout } from '@/hooks/use-main-screen-layout';
import { Tabs, usePathname } from 'expo-router';
import { Platform } from 'react-native';
import { MainTabIcon, MainTabLabel } from './main-screen-motion';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useTodayCopy } from '@/hooks/use-today-copy';
export default function AppTabs() {
  const { colors: t } = useAppTheme();
  const layout = useMainScreenLayout();
  const fontsReady = useTypographyReady();
  const reduced = useReducedMotion();
  // The navigator renders active/inactive icon copies; animate both from the real route.
  const pathname = usePathname();
  const { copy } = useTodayCopy();
  return <Tabs screenOptions={({ route }) => ({ headerShown: false, tabBarLabel: ({ focused, children }) => <MainTabLabel title={children} focused={focused} reduced={reduced} fontsReady={fontsReady} />, tabBarActiveTintColor: t.primary, tabBarInactiveTintColor: t.textMuted, tabBarLabelPosition: ['gunum', 'kutuphane', 'yolculugum'].includes(route.name) ? 'below-icon' : undefined, tabBarStyle: [{ backgroundColor: t.background, borderTopColor: t.border, minHeight: 74, paddingTop: 10 }, Platform.OS === 'web' && ['gunum', 'kutuphane', 'yolculugum'].includes(route.name) ? { ...layout, borderTopLeftRadius: 20, borderTopRightRadius: 20 } : undefined], tabBarLabelStyle: { fontFamily: fontsReady ? 'AyetizSans-SemiBold' : undefined, fontSize: 12, fontWeight: fontsReady ? 'normal' : '600', lineHeight: 16, marginTop: 4 }, sceneStyle: { backgroundColor: t.background } })}>
    <Tabs.Screen name="gunum" options={{ title: copy.today, tabBarIcon: () => <MainTabIcon name="sun" focused={pathname === '/gunum'} reduced={reduced} /> }} />
    <Tabs.Screen name="kutuphane" options={{ title: copy.library, tabBarIcon: () => <MainTabIcon name="book" focused={pathname === '/kutuphane'} reduced={reduced} /> }} />
    <Tabs.Screen name="yolculugum" options={{ title: copy.journey, tabBarIcon: () => <MainTabIcon name="leaf" focused={pathname === '/yolculugum'} reduced={reduced} /> }} />
  </Tabs>;
}
