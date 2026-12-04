export type SecurePort = { getItemAsync(key: string): Promise<string | null>; setItemAsync(key: string, value: string): Promise<void>; deleteItemAsync(key: string): Promise<void> };
// Commit a new generation only after every small Keychain item has been written.
export function chunkedSecureStorage(port: SecurePort) {
  let queue = Promise.resolve();
  const serial = <T>(action: () => Promise<T>): Promise<T> => { const result = queue.then(action); queue = result.then(() => {}, () => {}); return result; };
  const manifest = async (key: string) => { const raw = await port.getItemAsync(key); if (!raw) return null; const value = JSON.parse(raw) as { generation: string; count: number }; if (!/^[a-z0-9-]+$/.test(value.generation) || !Number.isInteger(value.count) || value.count < 1 || value.count > 128) throw Error('Invalid session storage'); return value; };
  const clear = async (key: string, old: { generation: string; count: number } | null) => { if (old) await Promise.all(Array.from({ length: old.count }, (_, i) => port.deleteItemAsync(`${key}.${old.generation}.${i}`))); };
  return {
    getItem: (key: string) => serial(async () => { const meta = await manifest(key); if (!meta) return null; const pieces = await Promise.all(Array.from({ length: meta.count }, (_, i) => port.getItemAsync(`${key}.${meta.generation}.${i}`))); if (pieces.some(p => p === null)) throw Error('Session storage incomplete'); return pieces.join(''); }),
    setItem: (key: string, value: string) => serial(async () => { const old = await manifest(key); const generation = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`; const pieces = value.match(/[\s\S]{1,450}/gu) ?? ['']; if (pieces.length > 128) throw Error('Session too large'); try { for (let i = 0; i < pieces.length; i++) await port.setItemAsync(`${key}.${generation}.${i}`, pieces[i]); await port.setItemAsync(key, JSON.stringify({ generation, count: pieces.length })); } catch (error) { await clear(key, { generation, count: pieces.length }).catch(() => {}); throw error; } await clear(key, old).catch(() => {}); }),
    removeItem: (key: string) => serial(async () => { const old = await manifest(key); await port.deleteItemAsync(key); await clear(key, old).catch(() => {}); }),
  };
}
