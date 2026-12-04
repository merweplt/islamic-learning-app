export type StoragePort = { getItem(key: string): Promise<string | null>; setItem(key: string, value: string): Promise<void> };

// A failed write never replaces the last successful snapshot. All updates are serialized.
export function createLocalStore<T>(storage: StoragePort, key: string, initial: T, validate: (value: unknown) => value is T) {
  let snapshot = { data: initial, ready: false, error: '' };
  const serverSnapshot = snapshot;
  const listeners = new Set<() => void>();
  let loading: Promise<void> | null = null;
  let writes: Promise<void> = Promise.resolve();
  const notify = () => listeners.forEach(listener => listener());
  const load = () => {
    if (snapshot.ready && !snapshot.error) return Promise.resolve();
    if (!loading) loading = (async () => {
      try {
        const raw = await storage.getItem(key);
        const value: unknown = raw === null ? initial : JSON.parse(raw);
        if (!validate(value)) throw new Error('Invalid local data');
        snapshot = { data: value, ready: true, error: '' };
      } catch { snapshot = { ...snapshot, ready: true, error: 'Kayıtlar yüklenemedi. Mevcut verilerin korunuyor; yeniden dene.' }; }
      notify();
    })().finally(() => { loading = null; });
    return loading;
  };
  return {
    getSnapshot: () => snapshot,
    getServerSnapshot: () => serverSnapshot,
    subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    load,
    update(transform: (data: T) => T) {
      const operation = writes.then(async () => {
        await load();
        if (snapshot.error) throw new Error(snapshot.error);
        const data = transform(snapshot.data);
        if (!validate(data)) throw new Error('Kayıt doğrulanamadı.');
        await storage.setItem(key, JSON.stringify(data));
        snapshot = { data, ready: true, error: '' };
        notify();
      });
      writes = operation.catch(() => {});
      return operation;
    },
  };
}
