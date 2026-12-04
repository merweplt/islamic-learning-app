import { useEffect, useSyncExternalStore } from 'react';
import { getWelcomeSnapshot, getWelcomeServerSnapshot, loadWelcomeSession, subscribeWelcome } from '@/services/welcome-session';

export function useWelcomeSession() {
  useEffect(() => { void loadWelcomeSession(); }, []);
  return useSyncExternalStore(subscribeWelcome, getWelcomeSnapshot, getWelcomeServerSnapshot);
}
