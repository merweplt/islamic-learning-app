import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { createAnalytics } from './analytics';
import { analyticsStorageKey } from './analytics-storage';

const nativeConsentKey = 'ayetiz.analytics.consent.v1';
const webConsentKey = '@ayetiz/analytics-consent/v1';
const web = Platform.OS === 'web';
export function isLocalAnalyticsPilot() {
  return __DEV__ && web && typeof window !== 'undefined'
    && (location.origin === 'http://localhost:8081' || location.origin === 'http://127.0.0.1:8081');
}

export function isInvitedAnalyticsPilot() {
  return !__DEV__ && web && typeof window !== 'undefined' && window.isSecureContext
    && process.env.EXPO_PUBLIC_ANALYTICS_WEB_PILOT === '1';
}

export function isAnalyticsPilotEnabled() {
  return isLocalAnalyticsPilot() || isInvitedAnalyticsPilot();
}

export const analytics = createAnalytics({
  storage: AsyncStorage,
  newId: randomUUID,
  send: async (batch, signal) => {
    if (!isAnalyticsPilotEnabled()) return 'retry';
    const local = isLocalAnalyticsPilot();
    const response = await fetch(local ? 'http://127.0.0.1:8765/analytics' : '/api/analytics', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify(batch), signal, redirect: 'error', credentials: local ? 'omit' : 'same-origin',
    });
    if (response.ok) return 'accepted';
    if (response.status === 400 || response.status === 413) return 'discard';
    return 'retry';
  },
  consent: web ? {
    async read() { return window.localStorage.getItem(webConsentKey); },
    async write(value) { window.localStorage.setItem(webConsentKey, value); },
  } : {
    read: () => SecureStore.getItemAsync(nativeConsentKey),
    write: value => SecureStore.setItemAsync(nativeConsentKey, value, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    }),
  },
  shared: web ? {
    async lock(scope, operation) {
      return navigator.locks.request(`ayetiz-analytics-${scope}`, operation);
    },
    watch(onChange) {
      window.addEventListener('storage', event => {
        if (event.storageArea !== window.localStorage) return;
        if (event.key === webConsentKey || event.key === null
          || (event.key === analyticsStorageKey && (event.newValue === null || event.newValue === '{"consent":false}'))) onChange();
      });
    },
  } : undefined,
});
