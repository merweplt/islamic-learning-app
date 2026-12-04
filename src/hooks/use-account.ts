import { useEffect, useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';
import type { Session } from '@supabase/supabase-js';
import { accountClient, accountConfigured } from '@/services/account-client';
import { emailConsentVersion } from '@/services/account-validation';
type AccountState = { ready: boolean; session: Session | null; error: boolean; consent: boolean | null; consentError: boolean };
const initial: AccountState = { ready: false, session: null, error: false, consent: null, consentError: false };
let state = initial; let started = false; let generation = 0;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach(fn => fn());
const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
async function readConsent(epoch: number, id: string) {
  const { data, error } = await accountClient().from('email_preferences').select('content_opt_in').eq('user_id', id).maybeSingle();
  if (generation !== epoch || state.session?.user.id !== id) return;
  state = { ...state, consent: error || !data ? null : data.content_opt_in === true, consentError: !!error || !data }; notify();
}
function acceptSession(session: Session | null) { const epoch = ++generation; state = { ready: true, session, error: false, consent: null, consentError: false }; notify(); if (session) setTimeout(() => { void readConsent(epoch, session.user.id).catch(() => { if (generation === epoch) { state = { ...state, consentError: true }; notify(); } }); }, 0); }
export async function initializeAccount() {
  if (!accountConfigured) { state = { ...initial, ready: true }; notify(); return; }
  if (started && !state.error) return;
  const first = !started; started = true; const client = accountClient();
  if (first) client.auth.onAuthStateChange((_event, session) => acceptSession(session));
  if (first && Platform.OS !== 'web') { if (AppState.currentState === 'active') client.auth.startAutoRefresh(); AppState.addEventListener('change', status => { if (status === 'active') client.auth.startAutoRefresh(); else client.auth.stopAutoRefresh(); }); }
  const epoch = generation;
  try { const { data, error } = await client.auth.getSession(); if (error) throw error; if (generation === epoch) acceptSession(data.session); }
  catch { if (generation === epoch) { state = { ...initial, ready: true, error: true }; notify(); } }
}
export function useAccount() { useEffect(() => { void initializeAccount(); }, []); return useSyncExternalStore(subscribe, () => state, () => initial); }
export async function registerAccount(email: string, password: string, consent: boolean) { return accountClient().auth.signUp({ email: email.trim(), password, options: { data: { email_content_opt_in: consent === true, email_consent_version: emailConsentVersion } } }); }
export async function setEmailContentConsent(consent: boolean) { const id = state.session?.user.id; if (!id) throw Error('Not signed in'); const { error } = await accountClient().rpc('set_email_content_consent', { enabled: consent }); if (error) throw error; if (state.session?.user.id === id) { state = { ...state, consent, consentError: false }; notify(); } }
export async function signOutAccount() { const { error } = await accountClient().auth.signOut({ scope: 'local' }); if (error) throw error; acceptSession(null); }

export async function refreshAccountConsent() { const epoch = generation; const id = state.session?.user.id; if (!id) return; try { await readConsent(epoch, id); } catch { if (generation === epoch) { state = { ...state, consentError: true }; notify(); } } }
