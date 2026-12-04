import { useAppTheme } from '@/hooks/use-theme';
import { createContext, useContext, type ComponentProps, type ReactNode } from 'react';
import { Platform, StyleSheet, Text as NativeText, TextInput as NativeTextInput, type TextStyle } from 'react-native';

const FontsReady = createContext(false);
export function useTypographyReady() { return useContext(FontsReady); }
type Face = { kind: 'sans' | 'serif' | 'custom'; weight: number; family?: string };
const ParentFace = createContext<Face | null>(null);
export function TypographyProvider({ ready, children }: { ready: boolean; children: ReactNode }) {
  return <FontsReady.Provider value={ready}>{children}</FontsReady.Provider>;
}
function faceFor(style: TextStyle, parent: Face | null): Face {
  const family = style.fontFamily;
  const weight = style.fontWeight === 'bold' ? 700 : style.fontWeight === 'normal' ? 400 : Number(style.fontWeight) || parent?.weight || 400;
  if (family) {
    if (/^(Georgia|serif|ui-serif|AyetizSerif)/i.test(family) || family === 'var(--font-serif)') return { kind: 'serif', weight };
    if (/^(AyetizSans|system-ui|normal|ui-sans-serif)/i.test(family) || family === 'var(--font-display)') return { kind: 'sans', weight };
    return { kind: 'custom', weight, family };
  }
  // Preserve Arabic shaping while its independently loaded font is pending.
  if (style.writingDirection === 'rtl') return { kind: 'custom', weight };
  return parent ? { ...parent, weight } : { kind: 'sans', weight };
}
function faceStyle(face: Face, ready: boolean): TextStyle {
  if (face.kind === 'custom') return face.family ? { fontFamily: face.family } : {};
  if (!ready) return { fontFamily: face.kind === 'serif' ? Platform.select({ android: 'serif', default: 'Georgia' }) : Platform.select({ ios: 'System', android: 'sans-serif', default: 'system-ui' }) };
  const suffix = face.weight >= 700 ? 'Bold' : face.weight >= 600 ? 'SemiBold' : face.kind === 'sans' && face.weight >= 500 ? 'Medium' : 'Regular';
  // Each static face already carries its weight: avoid platform synthetic bold.
  return { fontFamily: `Ayetiz${face.kind === 'serif' ? 'Serif' : 'Sans'}-${suffix}`, fontWeight: 'normal' };
}
export function AppText({ style, children, ...props }: ComponentProps<typeof NativeText>) {
  const ready = useContext(FontsReady); const parent = useContext(ParentFace);
  const { colors } = useAppTheme();
  const face = faceFor(StyleSheet.flatten(style) || {}, parent);
  return <NativeText {...props} style={[!parent && { color: colors.text }, style, faceStyle(face, ready)]}><ParentFace.Provider value={face}>{children}</ParentFace.Provider></NativeText>;
}
export function AppTextInput({ style, ...props }: ComponentProps<typeof NativeTextInput>) {
  const { colors } = useAppTheme();
  const ready = useContext(FontsReady);
  const face = faceFor(StyleSheet.flatten(style) || {}, null);
  return <NativeTextInput placeholderTextColor={colors.textMuted} selectionColor={colors.primary} {...props} style={[{ fontSize: 15, lineHeight: 24, color: colors.text }, style, faceStyle(face, ready)]} />;
}
