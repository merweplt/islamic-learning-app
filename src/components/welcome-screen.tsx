import { createThemedStyles, useAppTheme } from '@/hooks/use-theme';
import { AppText as Text } from '@/components/app-text';
import { useEffect, useState } from 'react';
import { Animated, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Constants from 'expo-constants';
import { welcomePhotos, type WelcomePhoto } from '@/constants/welcome-photos';
import { useWelcomeSession } from '@/hooks/use-welcome-session';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { completeWelcome } from '@/services/welcome-session';

export function WelcomeBackdrop({ photo, onReady }: { photo: WelcomePhoto; onReady?: () => void }) {
  const { colors: t } = useAppTheme();
  return <View style={StyleSheet.absoluteFill} pointerEvents="none">
    <Image testID="welcome-photo" source={photo.image} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={photo.position === '65% 50%' ? { left: '65%', top: '50%' } : 'center'} onLoad={onReady} onError={onReady} accessible={false} />
    <LinearGradient colors={[t.background + '1F', t.background + 'E0', t.background + 'CC', 'rgba(12,25,20,0.08)', 'rgba(12,25,20,0.78)']} locations={[0, 0.25, 0.42, 0.56, 1]} style={StyleSheet.absoluteFill} />
  </View>;
}

export function WelcomeBrand() {
  const styles = useWelcomeStyles();
  return <View style={styles.brand}>
    <Text accessibilityRole="header" style={styles.title}>{Constants.expoConfig?.name ?? 'İSLAM'}</Text>
    <View accessible={false} style={styles.divider}><View style={styles.line} /><View style={styles.ornament} /><View style={styles.line} /></View>
    <Text style={styles.slogan}>{'İnancını Keşfet,\nHayatına Taşı.'}</Text>
  </View>;
}

export default function WelcomeScreen({ onStarted }: { onStarted?: () => void } = {}) {
  const styles = useWelcomeStyles();
  const session = useWelcomeSession();
  const insets = useSafeAreaInsets(); const { height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const [busy, setBusy] = useState(false); const [loaded, setLoaded] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const photo = welcomePhotos.find(item => item.id === selectedId) ?? session.photo;
  const [opacity] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!session.ready || !loaded) return;
    if (reduced) { opacity.setValue(1); return; }
    const animation = Animated.timing(opacity, { toValue: 1, duration: 500, useNativeDriver: Platform.OS !== 'web' });
    animation.start(); return () => animation.stop();
  }, [loaded, opacity, reduced, session.ready]);
  const start = async () => {
    if (busy) return;
    setBusy(true);
    try { await completeWelcome(); if (onStarted) onStarted(); else router.replace('/gunum'); }
    finally { setBusy(false); }
  };
  return <View style={styles.screen}>
    <StatusBar style="light" />
    {session.ready && <Animated.View style={[StyleSheet.absoluteFill, { opacity }]}><WelcomeBackdrop photo={photo} onReady={() => setLoaded(true)} /></Animated.View>}
    <ScrollView bounces={false} contentContainerStyle={[styles.content, { minHeight: height, paddingTop: insets.top + 20, paddingBottom: Math.max(insets.bottom, 18) }]}>
      <Animated.View style={[styles.brandSlot, { paddingTop: Math.max(60, height * 0.205 - insets.top), opacity }]}><WelcomeBrand /></Animated.View>
      <View style={styles.spacer} />
      <View style={styles.footer}>
        <View testID="welcome-location" style={styles.location}><Text style={styles.place}>{photo.place}</Text><Text style={styles.city}>{photo.location}</Text></View>
        {!!session.error && <Text accessibilityRole="alert" style={styles.error}>{session.error}</Text>}
        <Pressable testID="welcome-start" accessibilityRole="button" accessibilityLabel="Başla" accessibilityState={{ disabled: busy || !session.ready }} disabled={busy || !session.ready} onPress={() => void start()} style={({ pressed }) => [styles.button, (pressed || busy) && styles.pressed]}><Text style={styles.buttonText}>{busy ? 'Açılıyor…' : 'Başla'}</Text><Text accessible={false} style={styles.arrow}>→</Text></Pressable>
        <View accessibilityRole="tablist" accessibilityLabel="Karşılama fotoğrafları" style={styles.dots}>{welcomePhotos.map(item => <Pressable key={item.id} accessibilityRole="tab" accessibilityLabel={`${item.place} fotoğrafını göster`} accessibilityState={{ selected: photo.id === item.id }} onPress={() => setSelectedId(item.id)} style={styles.dotTouch}><View style={[styles.dot, photo.id === item.id && styles.dotSelected]} /></Pressable>)}</View>
      </View>
    </ScrollView>
  </View>;
}

export const useWelcomeStyles = createThemedStyles(t => StyleSheet.create({
  screen: { flex: 1, backgroundColor: t.background },
  content: { flexGrow: 1, paddingHorizontal: 28, width: '100%', maxWidth: 520, alignSelf: 'center' },
  brandSlot: { alignItems: 'center' }, brand: { alignItems: 'center', gap: 20 },
  title: { fontFamily: Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia' }), fontWeight: '600', fontSize: 50, lineHeight: 64, letterSpacing: -1.5, color: t.text, textAlign: 'center' },
  slogan: { fontSize: 17, lineHeight: 25, color: t.text, textAlign: 'center' },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 6 }, line: { height: 1, width: 38, backgroundColor: t.primary }, ornament: { width: 7, height: 7, borderWidth: 1, borderColor: t.border, transform: [{ rotate: '45deg' }] },
  spacer: { flex: 1, minHeight: 100 }, footer: { gap: 24 },
  location: { gap: 3, paddingHorizontal: 4 }, place: { fontSize: 16, lineHeight: 23, color: t.onImage, fontWeight: '500', textShadowColor: t.text, textShadowRadius: 5 }, city: { fontSize: 14, lineHeight: 21, color: t.onImage, textShadowColor: t.text, textShadowRadius: 5 },
  button: { minHeight: 60, backgroundColor: t.primary, borderRadius: 32, alignItems: 'center', justifyContent: 'center', paddingVertical: 16, paddingHorizontal: 44 }, buttonText: { fontSize: 18, lineHeight: 26, fontWeight: '500', color: t.onPrimary }, arrow: { position: 'absolute', right: 24, color: t.onPrimary, fontSize: 25, lineHeight: 30 }, pressed: { opacity: 0.7 },
  dots: { flexDirection: 'row', alignSelf: 'center', marginTop: 10 }, dotTouch: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }, dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: t.onImage + '60' }, dotSelected: { backgroundColor: t.onImage, width: 10, height: 10, borderRadius: 5 },
  error: { color: t.onImage, fontSize: 12, lineHeight: 18 },
}));
