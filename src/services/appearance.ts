import type { StoragePort } from './local-store';
import { DEFAULT_THEME, isThemeId, type ThemeId } from '@/constants/appearance';

export const APPEARANCE_KEY = '@ayetiz/appearance/v1';
/** Separate preference key: never reads or writes learning/profile records. */
export function createAppearanceStore(storage: StoragePort) {
  let snapshot = { id: DEFAULT_THEME, ready: false, error: '' };
  const serverSnapshot = snapshot;
  const listeners = new Set<() => void>();
  let loading: Promise<void> | undefined;
  let writes = Promise.resolve();
  let revision = 0;
  const publish = () => listeners.forEach(listener => listener());
  const load = () => {
    if (snapshot.ready) return Promise.resolve();
    return loading ??= (async () => {
      try {
        const raw = await storage.getItem(APPEARANCE_KEY);
        const id: unknown = raw === null ? DEFAULT_THEME : JSON.parse(raw);
        if (!isThemeId(id)) throw Error('Invalid theme');
        snapshot = { id, ready: true, error: '' };
      } catch {
        snapshot = { ...snapshot, ready: true, error: 'Tema tercihi okunamadı. Varsayılan tema kullanılıyor; yeniden bir tema seçebilirsin.' };
      }
      publish();
    })();
  };
  return {
    load, getSnapshot: () => snapshot, getServerSnapshot: () => serverSnapshot,
    subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    async select(id: ThemeId) {
      if (!isThemeId(id)) throw Error('Invalid theme');
      await load();
      const current = ++revision;
      snapshot = { id, ready: true, error: '' }; publish();
      const operation = writes.then(() => storage.setItem(APPEARANCE_KEY, JSON.stringify(id)));
      writes = operation.catch(() => {});
      try { await operation; }
      catch { if (current === revision) { snapshot = { ...snapshot, error: 'Tema bu oturumda uygulandı ancak kaydedilemedi. Yeniden seçerek deneyebilirsin.' }; publish(); } }
    },
  };
}
