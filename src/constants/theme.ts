/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://reactnativeunistyles.vercel.app), etc.
 */

import '@/global.css';
import { DEFAULT_THEME, getTheme } from './appearance';

import { Platform } from 'react-native';

const starterColors = (id: 'emerald' | 'night') => {
  const c = getTheme(id).colors;
  return { text: c.text, background: c.background, backgroundElement: c.surface, backgroundSelected: c.surfaceHigh, textSecondary: c.textMuted };
};
export const Colors = { light: starterColors('emerald'), dark: starterColors('night') };

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;

// AYETİZ tasarım sistemi

export const colors = getTheme(DEFAULT_THEME).colors;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const radius = {
  sm: 8,
  md: 16,
  lg: 24,
  pill: 999,
} as const;

// Applied Stitch HTML values, separate from the starter and web theme.
// Default palette for static metadata; UI subscribes through useAppTheme.
export const mobileTheme = getTheme(DEFAULT_THEME).colors;

// Subpages share the approved home palette; reading surfaces retain more room.
export const appDesign = {
  colors: mobileTheme,
  width: { page: 430, reading: 720 },
  space: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 },
  radius: { card: 18, control: 16, round: 999 },
  type: {
    serif: 'AyetizSerif-Regular',
    sans: 'AyetizSans-Regular',
    title: { fontSize: 32, lineHeight: 42 },
    heading: { fontSize: 20, lineHeight: 28 },
    body: { fontSize: 15, lineHeight: 25 },
    caption: { fontSize: 12, lineHeight: 20 },
  },
} as const;
