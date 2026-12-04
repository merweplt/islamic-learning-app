import AsyncStorage from '@react-native-async-storage/async-storage';
import { welcomePhotos, type WelcomePhoto } from '@/constants/welcome-photos';

export const welcomeStorageKey = '@ayetiz/welcome/v1';
type WelcomeRecord = { version: 1; completed: boolean; lastPhotoId: string };
type Session = { ready: boolean; completed: boolean; photo: WelcomePhoto; error: string };
const initial: Session = { ready: false, completed: false, photo: welcomePhotos[0], error: '' };
let state = initial;
let pending: Promise<void> | undefined;
let persistenceBlocked = false;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach(listener => listener());
export const getWelcomeSnapshot = () => state;
export const getWelcomeServerSnapshot = () => initial;
export function subscribeWelcome(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
export function selectWelcomePhoto(previous?: string, random = Math.random): WelcomePhoto {
  const available = welcomePhotos.filter(photo => photo.id !== previous);
  const choices = available.length ? available : welcomePhotos;
  return choices[Math.min(choices.length - 1, Math.max(0, Math.floor(random() * choices.length)))];
}
export function isWelcomeRecord(value: unknown): value is WelcomeRecord {
  if (!value || typeof value !== 'object') return false;
  const record = value as WelcomeRecord;
  return record.version === 1 && typeof record.completed === 'boolean'
    && typeof record.lastPhotoId === 'string';
}
// One selection per cold JS launch, including concurrent consumers. Foregrounding
// or navigating between screens never reselects the photograph.
export function loadWelcomeSession() {
  if (pending) return pending;
  pending = (async () => {
    let completed = false; let lastPhotoId: string | undefined; let error = '';
    try {
      const raw = await AsyncStorage.getItem(welcomeStorageKey);
      if (raw !== null) {
        const saved: unknown = JSON.parse(raw);
        if (!isWelcomeRecord(saved)) throw Error('Invalid welcome data');
        completed = saved.completed; lastPhotoId = saved.lastPhotoId;
      }
    } catch { persistenceBlocked = true; error = 'Karşılama tercihin okunamadı. Bu açılışta devam edebilirsin.'; }
    const photo = selectWelcomePhoto(lastPhotoId);
    if (!persistenceBlocked) {
      try { await AsyncStorage.setItem(welcomeStorageKey, JSON.stringify({ version: 1, completed, lastPhotoId: photo.id })); }
      catch { error = 'Fotoğraf tercihin kaydedilemedi; sonraki açılışta aynı fotoğraf görünebilir.'; }
    }
    state = { ready: true, completed, photo, error }; notify();
  })();
  return pending;
}
export async function completeWelcome() {
  await loadWelcomeSession();
  let error = state.error;
  if (!persistenceBlocked) {
    try { await AsyncStorage.setItem(welcomeStorageKey, JSON.stringify({ version: 1, completed: true, lastPhotoId: state.photo.id })); error = ''; }
    catch { error = 'Karşılama tercihin kaydedilemedi; sonraki açılışta yeniden gösterilebilir.'; }
  }
  state = { ...state, completed: true, error }; notify();
}
