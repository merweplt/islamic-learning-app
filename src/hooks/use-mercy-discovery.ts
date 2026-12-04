import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';
import { mercyObjects, type MercyObject } from '@/constants/mercy-discovery';

type DiscoveryState = { visited: readonly MercyObject[]; completed: boolean; ready: boolean; error: string | null };
const key = '@ayetiz/mercy-discovery/v1';
const initial: DiscoveryState = { visited: [], completed: false, ready: false, error: null };
let state = initial;
let loading: Promise<void> | undefined;
let writes: Promise<void> = Promise.resolve();
const listeners = new Set<() => void>();
function notify() { listeners.forEach(listener => listener()); }
function subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }

export function loadMercyDiscovery() {
  if (state.ready && !state.error) return Promise.resolve();
  if (!loading) loading = (async () => {
    try {
      const raw = await AsyncStorage.getItem(key);
      const saved = raw === null ? { version: 1, visited: [] } : JSON.parse(raw);
      if (saved.version !== 1 || !Array.isArray(saved.visited) || !saved.visited.every((item: unknown) => mercyObjects.includes(item as MercyObject)) || new Set(saved.visited).size !== saved.visited.length) throw new Error('Invalid discovery');
      state = { visited: saved.visited, completed: saved.visited.length === mercyObjects.length, ready: true, error: null };
    } catch { state = { ...state, ready: true, error: 'Keşif kaydın yüklenemedi. Mevcut kayıt korunuyor.' }; }
    notify();
  })().finally(() => { loading = undefined; });
  return loading;
}

export async function discoverMercyObject(object: MercyObject) {
  if (!mercyObjects.includes(object)) throw new Error('Unknown object');
  const operation = writes.then(async () => {
    await loadMercyDiscovery();
    if (state.error) throw new Error(state.error);
    if (state.visited.includes(object)) return;
    const visited = [...state.visited, object];
    // Publish only after storage succeeds; repeated taps cannot increase 1/99.
    await AsyncStorage.setItem(key, JSON.stringify({ version: 1, visited }));
    state = { visited, completed: visited.length === mercyObjects.length, ready: true, error: null };
    notify();
  });
  writes = operation.catch(() => {});
  return operation;
}

export function useMercyDiscovery() {
  useEffect(() => { void loadMercyDiscovery(); }, []);
  return useSyncExternalStore(subscribe, () => state, () => initial);
}
