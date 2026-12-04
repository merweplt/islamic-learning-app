import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';

export const gratitudeCategories = ['Aile', 'Tabiat', 'Sağlık', 'Küçük Güzellikler'] as const;
export type GratitudeCategory = typeof gratitudeCategories[number];
export type GratitudeNote = { id: number; text: string; createdAt: string; category?: GratitudeCategory };

const storageKey = '@ayetiz/gratitude-notes/v1';
let notes: readonly GratitudeNote[] = [];
let nextId = 1;
let loaded = false;
let loading: Promise<void> | undefined;
let writes: Promise<void> = Promise.resolve();
let status = { ready: false, error: '' };
const serverStatus = status;
const emptyNotes: readonly GratitudeNote[] = [];
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function notify() { listeners.forEach(listener => listener()); }

function isNote(value: unknown): value is GratitudeNote {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<GratitudeNote>;
  return Number.isSafeInteger(item.id) && Number(item.id) > 0 &&
    typeof item.text === 'string' && item.text.trim().length > 0 && item.text.length <= 1000 &&
    typeof item.createdAt === 'string' && Number.isFinite(Date.parse(item.createdAt)) &&
    (item.category === undefined || gratitudeCategories.includes(item.category));
}
function loadNotes() {
  if (loaded) return Promise.resolve();
  if (!loading) loading = (async () => {
    const raw = await AsyncStorage.getItem(storageKey);
    if (raw !== null) {
      const stored: unknown = JSON.parse(raw);
      if (!Array.isArray(stored) || !stored.every(isNote)) throw new Error('Invalid saved notes');
      const ids = new Set(stored.map(note => note.id));
      if (ids.size !== stored.length) throw new Error('Duplicate note IDs');
      // Preserve any notes already present during Fast Refresh.
      notes = [...notes.filter(note => !ids.has(note.id)), ...stored];
      nextId = notes.reduce((max, note) => Math.max(max, note.id + 1), 1);
    }
    loaded = true;
    status = { ready: true, error: '' };
    notify();
  })().catch(error => { status = { ready: true, error: 'Şükür notları okunamadı. Mevcut veriler korunuyor. / Gratitude notes could not be read; existing data is preserved.' }; notify(); throw error; }).finally(() => { loading = undefined; });
  return loading;
}

export async function addGratitudeNote(value: string, category?: GratitudeCategory) {
  const text = value.trim();
  if (!text || text.length > 1000) return false;
  // Serialize writes so rapidly added notes cannot overwrite each other.
  const operation = writes.then(async () => {
    await loadNotes();
    const updated = [{ id: nextId, text, createdAt: new Date().toISOString(), category }, ...notes];
    await AsyncStorage.setItem(storageKey, JSON.stringify(updated));
    notes = updated;
    nextId++;
    notify();
  });
  writes = operation.catch(() => {});
  await operation;
  return true;
}

export function useGratitudeNotes() {
  useEffect(() => { void loadNotes().catch(() => {}); }, []);
  return useSyncExternalStore(subscribe, () => notes, () => emptyNotes);
}
export function useGratitudeStatus() { useEffect(() => { void loadNotes().catch(() => {}); }, []); return useSyncExternalStore(subscribe, () => status, () => serverStatus); }
export const retryGratitudeNotes = loadNotes;
