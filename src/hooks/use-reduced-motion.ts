import { useEffect, useState } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

export function useMotionPreference() {
  // Default to reduced until the accessibility preference has been resolved.
  const [reduced, setReduced] = useState(true);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const media = window.matchMedia('(prefers-reduced-motion: reduce)');
      const update = () => { setReduced(media.matches); setReady(true); };
      update(); media.addEventListener('change', update);
      return () => media.removeEventListener('change', update);
    }
    let active = true;
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', value => { setReduced(value); setReady(true); });
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (active) { setReduced(value); setReady(true); } }).catch(() => { if (active) setReady(true); });
    return () => { active = false; subscription.remove(); };
  }, []);
  return { reduced, ready };
}

export function useReducedMotion() { return useMotionPreference().reduced; }
