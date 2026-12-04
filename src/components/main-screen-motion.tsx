import { useAppTheme } from '@/hooks/use-theme';
import { createContext, useCallback, useContext, useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { useFocusEffect } from 'expo-router';
import Animated, { cancelAnimation, Easing, interpolateColor, ReduceMotion, useAnimatedStyle, useReducedMotion as useSystemReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useMotionPreference } from '@/hooks/use-reduced-motion';
import { DesignIcon } from './design-ui';

const MotionScope = createContext({ enabled: false, reduced: true });
// The live preference hook also handles changes after Reanimated's startup snapshot.
const motionTiming = (duration: number, reduced: boolean) => ({ duration: reduced ? 0 : duration, easing: Easing.out(Easing.cubic), reduceMotion: reduced ? ReduceMotion.Always : ReduceMotion.Never });
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// One focus transition per screen, never tied to clocks, content refreshes or scroll.
export function MainScreenMotion({ children }: { children: ReactNode }) {
  const preference = useMotionPreference();
  const systemReduced = useSystemReducedMotion();
  const reduced = preference.ready ? preference.reduced : systemReduced;
  const entry = useSharedValue(1);
  useFocusEffect(useCallback(() => {
    entry.set(0);
    entry.set(withTiming(1, motionTiming(320, reduced)));
    return () => { cancelAnimation(entry); entry.set(1); };
  }, [entry, reduced]));
  useEffect(() => {
    if (preference.ready && preference.reduced) { cancelAnimation(entry); entry.set(1); }
  }, [preference.ready, preference.reduced, entry]);
  const style = useAnimatedStyle(() => ({ opacity: reduced ? 1 : entry.get(), transform: [{ translateY: reduced ? 0 : (1 - entry.get()) * 8 }] }));
  return <MotionScope.Provider value={{ enabled: true, reduced }}>
    <Animated.View testID="main-screen-motion" style={[styles.screen, style]}>{children}</Animated.View>
  </MotionScope.Provider>;
}

// Outside the three main screens the original Pressable is returned unchanged.
export function MotionPressable(props: PressableProps) {
  const scope = useContext(MotionScope);
  return scope.enabled ? <ActivePressable {...props} reduced={scope.reduced} /> : <Pressable {...props} />;
}

function ActivePressable({ reduced, style, children, onPressIn, onPressOut, onHoverIn, onHoverOut, disabled, ...props }: PressableProps & { reduced: boolean }) {
  const [pressed, setPressed] = useState(false);
  const [hovered, setHovered] = useState(false);
  const scale = useSharedValue(1);
  useEffect(() => {
    if (reduced || disabled) { cancelAnimation(scale); scale.set(1); }
    return () => { cancelAnimation(scale); };
  }, [reduced, disabled, scale]);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: reduced || disabled ? 1 : scale.get() }] }));
  return <AnimatedPressable {...props} disabled={disabled}
    onHoverIn={event => { setHovered(true); onHoverIn?.(event); }}
    onHoverOut={event => { setHovered(false); onHoverOut?.(event); }}
    onPressIn={event => { setPressed(true); if (!reduced && !disabled) scale.set(withTiming(0.985, motionTiming(90, reduced))); onPressIn?.(event); }}
    onPressOut={event => { setPressed(false); scale.set(withTiming(1, motionTiming(140, reduced))); onPressOut?.(event); }}
    style={[typeof style === 'function' ? style({ pressed, hovered }) : style, animated]}>
    {typeof children === 'function' ? children({ pressed, hovered }) : children}
  </AnimatedPressable>;
}

export function JourneyProgressFill({ value, style }: { value: number; style: StyleProp<ViewStyle> }) {
  const { reduced } = useContext(MotionScope);
  const target = Math.max(0, Math.min(1, value));
  const fill = useSharedValue(0);
  useEffect(() => {
    fill.set(withTiming(target, motionTiming(360, reduced)));
    return () => { cancelAnimation(fill); };
  }, [target, reduced, fill]);
  const animated = useAnimatedStyle(() => ({ transform: [{ scaleX: reduced ? target : fill.get() }] }));
  return <Animated.View testID="journey-progress-fill" style={[style, styles.fillOrigin, animated]} />;
}

function useTabSelection(focused: boolean, reduced: boolean) {
  const selection = useSharedValue(focused ? 1 : 0);
  useEffect(() => {
    selection.set(withTiming(focused ? 1 : 0, motionTiming(180, reduced)));
    return () => { cancelAnimation(selection); };
  }, [focused, reduced, selection]);
  return selection;
}

export function MainTabIcon({ name, focused, reduced }: { name: ComponentProps<typeof DesignIcon>['name']; focused: boolean; reduced: boolean }) {
  const { colors: t } = useAppTheme();
  const selection = useTabSelection(focused, reduced);
  const inactive = useAnimatedStyle(() => ({ opacity: 1 - selection.get() }));
  const active = useAnimatedStyle(() => ({ opacity: selection.get() }));
  return <View accessible={false} style={styles.icon}>
    <Animated.View style={[StyleSheet.absoluteFill, inactive]}><DesignIcon name={name} color={t.textMuted} size={22} /></Animated.View>
    <Animated.View style={[StyleSheet.absoluteFill, active]}><DesignIcon name={name} color={t.primary} size={22} /></Animated.View>
  </View>;
}

export function MainTabLabel({ title, focused, reduced, fontsReady }: { title: string; focused: boolean; reduced: boolean; fontsReady: boolean }) {
  const { colors: t } = useAppTheme();
  const selection = useTabSelection(focused, reduced);
  const animated = useAnimatedStyle(() => ({ color: interpolateColor(selection.get(), [0, 1], [t.textMuted, t.primary]) }));
  return <Animated.Text style={[styles.tabLabel, { fontFamily: fontsReady ? 'AyetizSans-SemiBold' : undefined, fontWeight: fontsReady ? 'normal' : '600' }, animated]}>{title}</Animated.Text>;
}

const styles = StyleSheet.create({
  screen: { flex: 1 }, fillOrigin: { transformOrigin: 'left center' }, icon: { width: 22, height: 22 },
  tabLabel: { fontSize: 12, lineHeight: 16, marginTop: 4, textAlign: 'center' },
});
