import 'react-native-url-polyfill/auto';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { createClient, processLock, type SupabaseClient } from '@supabase/supabase-js';
import { chunkedSecureStorage } from './chunked-secure-storage';
const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? '';
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ?? '';
// Only public project keys belong in the mobile bundle; never service-role/secret keys.
export const accountConfigured = /^https:\/\/[a-z0-9.-]+(?::[0-9]+)?\/?$/i.test(url) && key.startsWith('sb_publishable_');
let client: SupabaseClient | undefined;
export function accountClient() {
  if (!accountConfigured) throw Error('Account service not configured');
  if (!client) client = createClient(url, key, { auth: { autoRefreshToken: true, persistSession: Platform.OS !== 'web', detectSessionInUrl: false, lock: processLock, ...(Platform.OS !== 'web' ? { storage: chunkedSecureStorage({ getItemAsync: k => SecureStore.getItemAsync(k), setItemAsync: (k, v) => SecureStore.setItemAsync(k, v, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY }), deleteItemAsync: k => SecureStore.deleteItemAsync(k) }) } : {}) } });
  return client;
}
