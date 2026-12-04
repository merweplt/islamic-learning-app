import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';

export type EntryAppearance = 'day' | 'night';
export type LocalProfile = { name: string; email: string; entryAppearance?: EntryAppearance; photoUri?: string };
type ProfileState = { profile: LocalProfile | null; ready: boolean; error: boolean };
const key = '@ayetiz/local-profile/v1';
const initial: ProfileState = { profile: null, ready: false, error: false };
let state = initial;
let pending: Promise<void> | undefined;
let writes: Promise<void> = Promise.resolve();
export const validProfilePhoto = (value: unknown): value is string => typeof value === 'string' && value.length <= 1500000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(value);
const listeners = new Set<() => void>();
function notify() { listeners.forEach(listener => listener()); }
function subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
export function validateProfile(name: string, email: string) {
  if (!name.trim() || name.trim().length > 40) return 'Adını en fazla 40 karakterle yazabilirsin.';
  if (email.trim() && (email.trim().length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))) return 'E-posta adresini kontrol et veya alanı boş bırak.';
  return '';
}
export function loadLocalProfile() {
  if (state.ready && !state.error) return Promise.resolve();
  if (!pending) pending = (async () => {
    try {
      const raw = await AsyncStorage.getItem(key);
      let profile: LocalProfile | null = null;
      if (raw !== null) {
        const value = JSON.parse(raw);
        if (!value || typeof value.name !== 'string' || typeof value.email !== 'string' || (value.name !== '' && validateProfile(value.name, value.email)) || (value.name === '' && value.email !== '')) throw new Error('Invalid profile');
        if (value.entryAppearance !== undefined && value.entryAppearance !== 'day' && value.entryAppearance !== 'night') throw new Error('Invalid appearance');
        if (value.photoUri !== undefined && !validProfilePhoto(value.photoUri)) throw new Error('Invalid profile photo');
        profile = { name: value.name, email: value.email, entryAppearance: value.entryAppearance ?? 'day', ...(value.photoUri ? { photoUri: value.photoUri } : {}) };
      }
      state = { profile, ready: true, error: false };
    } catch { state = { ...state, ready: true, error: true }; }
    notify();
  })().finally(() => { pending = undefined; });
  return pending;
}
function queueProfile(action: () => Promise<void>) { const task = writes.then(action); writes = task.catch(() => {}); return task; }
export function saveLocalProfile(name: string, email: string, skip = false, entryAppearance?: EntryAppearance) { return queueProfile(async () => {
  await loadLocalProfile();
  if (state.error) throw new Error('Profile could not be loaded');
  if (!skip && validateProfile(name, email)) throw new Error('Invalid profile');
  const appearance = entryAppearance ?? state.profile?.entryAppearance ?? 'day';
  if (appearance !== 'day' && appearance !== 'night') throw new Error('Invalid appearance');
  const photo = state.profile?.photoUri ? { photoUri: state.profile.photoUri } : {};
  const profile = skip ? { name: '', email: '', entryAppearance: appearance, ...photo } : { name: name.trim(), email: email.trim(), entryAppearance: appearance, ...photo };
  await AsyncStorage.setItem(key, JSON.stringify(profile));
  state = { profile, ready: true, error: false };
  notify();
}); }
export function saveProfilePhoto(photoUri: string | null) { return queueProfile(async () => {
  await loadLocalProfile(); if (state.error) throw Error('Profile could not be loaded');
  if (photoUri !== null && !validProfilePhoto(photoUri)) throw Error('Invalid profile photo');
  const current = state.profile || { name: '', email: '', entryAppearance: 'day' as const };
  const { photoUri: _previous, ...rest } = current;
  const profile = { ...rest, ...(photoUri ? { photoUri } : {}) };
  await AsyncStorage.setItem(key, JSON.stringify(profile)); state = { profile, ready: true, error: false }; notify();
}); }
export function signOutLocalProfile() { return queueProfile(async () => {
  await loadLocalProfile();
  if (state.error) throw new Error('Profile could not be loaded');
  await AsyncStorage.removeItem(key);
  state = { profile: null, ready: true, error: false };
  notify();
}); }
export function useLocalProfile() {
  useEffect(() => { void loadLocalProfile(); }, []);
  return useSyncExternalStore(subscribe, () => state, () => initial);
}
