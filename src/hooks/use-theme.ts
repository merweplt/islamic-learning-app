/**
 * Learn more about light and dark modes:
 * https://docs.expo.dev/guides/color-schemes/
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { getTheme, type AppPalette } from '@/constants/appearance';
import { createAppearanceStore } from '@/services/appearance';

export const appearanceStore = createAppearanceStore(AsyncStorage);
export function useAppTheme() {
  const state = useSyncExternalStore(appearanceStore.subscribe, appearanceStore.getSnapshot, appearanceStore.getServerSnapshot);
  useEffect(() => { void appearanceStore.load(); }, []);
  return { ...state, ...getTheme(state.id), selectTheme: appearanceStore.select };
}

export function useTheme() {
  const { colors } = useAppTheme();
  return { text: colors.text, background: colors.background, backgroundElement: colors.surface, backgroundSelected: colors.surfaceHigh, textSecondary: colors.textMuted };
}

/** Cache styles by palette without remounting screens or interrupting audio. */
export function createThemedStyles<T>(factory: (palette: AppPalette) => T) {
  const cache = new Map<AppPalette, T>();
  return function useThemedStyles() {
    const { colors } = useAppTheme();
    return useMemo(() => {
      if (!cache.has(colors)) cache.set(colors, factory(colors));
      return cache.get(colors)!;
    }, [colors]);
  };
}
