import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, AppState, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { Asset } from 'expo-asset';
import { LinearGradient } from 'expo-linear-gradient';
import { landscapes } from '@/constants/reader';

export function useReducedMotion() {
  const [reduced, setReduced] = useState(true);
  useEffect(() => { let alive = true; void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (alive) setReduced(value); }); const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced); return () => { alive = false; sub.remove(); }; }, []);
  return reduced;
}
export default function ReaderBackground({ scene, automatic, onScene }: { scene: number; automatic: boolean; onScene: (scene: number) => void }) {
  const reduced = useReducedMotion(); const [appActive, setAppActive] = useState(true);
  const [loaded, setLoaded] = useState<{ uri: string } | null>(null);
  useEffect(() => { const sub = AppState.addEventListener('change', value => setAppActive(value === 'active')); return () => sub.remove(); }, []);
  const nextScene = useRef({ scene, onScene });
  useEffect(() => { nextScene.current = { scene, onScene }; }, [scene, onScene]);
  // Reduced motion removes the fade, not the user's explicit slideshow choice.
  // Audio/status renders must not restart the slideshow countdown.
  useEffect(() => {
    if (!automatic || !appActive) return;
    const timer = setInterval(() => {
      const latest = nextScene.current;
      latest.onScene((latest.scene + 1) % landscapes.length);
    }, 20000);
    return () => clearInterval(timer);
  }, [automatic, appActive]);
  const current = landscapes[scene] ?? landscapes[0];
  useEffect(() => {
    if (!appActive) return;
    let active = true;
    let retry: ReturnType<typeof setTimeout> | undefined;
    // Resolve Metro assets to a cached device file before asking the native image
    // view to display them. Keep the last landscape during loading/transitions.
    const load = async (attempt: number) => {
      try {
        const asset = await Asset.fromModule(current.source).downloadAsync();
        if (active) setLoaded({ uri: asset.localUri ?? asset.uri });
      } catch {
        if (!active) return;
        if (attempt < 2) retry = setTimeout(() => { void load(attempt + 1); }, (attempt + 1) * 1500);
        else console.warn(`[ReaderBackground] Manzara yüklenemedi: ${current.id}`);
      }
    };
    void load(0);
    return () => { active = false; if (retry) clearTimeout(retry); };
  }, [current.source, current.id, appActive]);
  return <View pointerEvents="none" collapsable={false} style={StyleSheet.absoluteFill}>
    <LinearGradient colors={current.colors} style={StyleSheet.absoluteFill} />
    <Image source={loaded ?? current.source} style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]} contentFit="cover" transition={reduced ? 0 : { duration: 1600, effect: 'cross-dissolve' }} cachePolicy="memory-disk" onError={() => console.warn(`[ReaderBackground] Manzara gösterilemedi: ${current.id}`)} accessible={false} />
  </View>;
}
