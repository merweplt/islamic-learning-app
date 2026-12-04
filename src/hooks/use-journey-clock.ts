import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useHydrated } from './use-hydrated';
export function useJourneyClock() {
  const hydrated = useHydrated(); const [now, setNow] = useState(() => new Date());
  useEffect(() => { const refresh = () => setNow(new Date()); const timer = setInterval(refresh, 60000); const sub = AppState.addEventListener('change', next => { if (next === 'active') refresh(); }); return () => { clearInterval(timer); sub.remove(); }; }, []);
  return hydrated ? now : null;
}
