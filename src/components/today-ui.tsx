import { createThemedStyles, useAppTheme } from '@/hooks/use-theme';
import { MotionPressable as Pressable } from './main-screen-motion';
import { AppText as Text } from '@/components/app-text';
import type { ComponentProps } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { DesignIcon } from './design-ui';

export function TodayAction({ title, detail, icon, onPress, wide = false, disabled = false }: { title: string; detail: string; icon: ComponentProps<typeof DesignIcon>['name']; onPress: () => void; wide?: boolean; disabled?: boolean }) {
  const todayStyles = useTodayStyles();
  const { colors: t } = useAppTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={title} disabled={disabled} onPress={onPress} style={({ pressed }) => [todayStyles.action, wide && todayStyles.wideAction, (pressed || disabled) && { opacity: 0.65 }]}><DesignIcon name={icon} size={27} color={t.primary} /><View style={{ flex: 1, gap: 3 }}><Text style={todayStyles.actionTitle}>{title}</Text><Text style={todayStyles.actionHint}>{detail}</Text></View>{wide && <DesignIcon name="arrow" size={18} color={t.primary} />}</Pressable>;
}
export const useTodayStyles = createThemedStyles(t => StyleSheet.create({
  screen: { flex: 1, width: '100%', alignSelf: 'center', backgroundColor: t.background }, content: { width: '100%', alignSelf: 'center', paddingBottom: 20 },
  hero: { minHeight: 200, overflow: 'hidden' }, heroCopy: { paddingHorizontal: 28, paddingTop: 24, paddingBottom: 55, flexDirection: 'row', gap: 12, justifyContent: 'space-between', alignItems: 'flex-start' }, heroText: { flex: 1, minWidth: 0 },
  title: { fontFamily: Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia' }), fontSize: 32, lineHeight: 42, fontWeight: '600', letterSpacing: -0.5, color: t.text },
  greeting: { color: t.text, fontSize: 14, lineHeight: 22, marginTop: 3 }, bell: { width: 44, height: 44, flexShrink: 0, borderRadius: 22, backgroundColor: t.primary + '88', alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: 20, marginTop: -37, gap: 10 }, card: { backgroundColor: t.surfaceLow, borderWidth: 1, borderColor: t.border, borderRadius: 19, padding: 15, gap: 10, boxShadow: '0px 3px 10px rgba(94,68,32,0.05)' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }, eyebrow: { color: t.textMuted, fontSize: 10, lineHeight: 16, letterSpacing: 0.8, fontWeight: '600', flexShrink: 1 },
  heading: { fontFamily: Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia' }), color: t.text, fontSize: 18, lineHeight: 26, fontWeight: '600', flexShrink: 1 }, text: { color: t.primary, fontSize: 13, lineHeight: 21 }, source: { color: t.textMuted, fontSize: 11, lineHeight: 17, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 }, action: { width: '48%', flexGrow: 1, flexBasis: '46%', minHeight: 72, padding: 12, gap: 9, flexDirection: 'row', alignItems: 'center', borderRadius: 17, backgroundColor: t.surface },
  wideAction: { width: '100%', flexBasis: 'auto', flexGrow: 0, flexShrink: 0, minHeight: 72 }, actionTitle: { color: t.text, fontSize: 14, lineHeight: 20, fontWeight: '600' }, actionHint: { color: t.textMuted, fontSize: 12, lineHeight: 18 },
  toolsLink: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 4 }, toolsLabel: { flex: 1, color: t.text, fontSize: 13, lineHeight: 20, fontWeight: '600' },
  discoveryLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderRadius: 12, padding: 10, backgroundColor: t.surface, minHeight: 44 },
}));
