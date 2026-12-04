import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { AppState } from 'react-native';
import { type Verse } from '@/services/quran';
import { type ReaderPreferences } from '@/constants/reader';
import { saveReadingPosition } from './use-learning';
import type { AudioPlayer } from 'expo-audio';

// Expo's AudioPlayer is an imperative native handle, not React state.
function configurePlayer(player: AudioPlayer, muted: boolean, rate: number) { player.muted = muted; player.setPlaybackRate(rate); }

export function useReaderAudio(verses: Verse[], surah: number, initialAyah: number, initialSeconds: number, preferences: ReaderPreferences) {
  const initialIndex = Math.max(0, Math.min(verses.length - 1, initialAyah - 1));
  const [index, setIndex] = useState(initialIndex); const indexRef = useRef(initialIndex);
  const player = useAudioPlayer(verses[initialIndex].audio, { updateInterval: 300 });
  const status = useAudioPlayerStatus(player); const [error, setError] = useState('');
  const focused = useRef(true); const changing = useRef(false); const lastSaved = useRef(0); const secondsRef = useRef(initialSeconds);
  const repeat = useRef(preferences.repeat); const resumed = useRef(false);
  const playbackSettings = useRef({ muted: preferences.muted, rate: preferences.rate });
  useEffect(() => { repeat.current = preferences.repeat; playbackSettings.current = { muted: preferences.muted, rate: preferences.rate }; configurePlayer(player, preferences.muted, preferences.rate); }, [player, preferences.repeat, preferences.muted, preferences.rate]);
  const persist = useCallback((seconds: number) => { void saveReadingPosition({ surah, ayah: indexRef.current + 1, seconds: Math.max(0, seconds), reciter: preferences.reciter, updatedAt: new Date().toISOString() }).catch(() => setError('Okuma konumu kaydedilemedi. Cihaz depolamasını kontrol et.')); }, [surah, preferences.reciter]);
  useEffect(() => { void setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: false, interruptionMode: 'doNotMix' }).catch(() => setError('Ses sistemi hazırlanamadı. Yeniden dene.')); }, []);
  useFocusEffect(useCallback(() => { focused.current = true; return () => { focused.current = false; player.pause(); persist(secondsRef.current); }; }, [player, persist]));
  useEffect(() => { const sub = AppState.addEventListener('change', state => { if (state !== 'active') { player.pause(); persist(secondsRef.current); } }); return () => sub.remove(); }, [player, persist]);
  const select = useCallback((next: number, play = false) => {
    if (!verses[next]) return;
    changing.current = true;
    try { player.pause(); player.replace(verses[next].audio); configurePlayer(player, playbackSettings.current.muted, playbackSettings.current.rate); indexRef.current = next; setIndex(next); secondsRef.current = 0; resumed.current = true; setError(''); persist(0); if (play) player.play(); }
    catch { setError('Ses yüklenemedi. Bağlantını kontrol ederek yeniden dene.'); }
    finally { changing.current = false; }
  }, [verses, player, persist]);
  useEffect(() => {
    const subscription = player.addListener('playbackStatusUpdate', event => {
      if (changing.current) return;
      secondsRef.current = event.currentTime;
      if (event.error) setError('Ses oynatılamadı. Bağlantını kontrol ederek yeniden dene.');
      if (event.playing && Date.now() - lastSaved.current > 5000) { lastSaved.current = Date.now(); persist(event.currentTime); }
      if (event.didJustFinish && focused.current) {
        if (repeat.current) select(indexRef.current, true);
        else if (indexRef.current < verses.length - 1) select(indexRef.current + 1, true);
        else persist(0);
      }
    });
    return () => subscription.remove();
  }, [player, select, verses.length, persist]);
  useEffect(() => {
    if (!status.isLoaded || status.duration <= 0 || resumed.current) return;
    resumed.current = true;
    const seconds = status.duration > 0 ? Math.min(initialSeconds, Math.max(0, status.duration - 0.1)) : initialSeconds;
    if (seconds > 0) void player.seekTo(seconds).catch(() => setError('Dinleme konumuna dönülemedi; ayeti baştan dinleyebilirsin.'));
  }, [status.isLoaded, status.duration, player, initialSeconds]);
  useEffect(() => { persist(initialSeconds); }, [persist, initialSeconds]);
  useEffect(() => {
    if (status.isLoaded || status.error) return;
    const timer = setTimeout(() => { player.pause(); setError('Ses yüklemesi zaman aşımına uğradı. Yeniden dene.'); }, 20000);
    return () => clearTimeout(timer);
  }, [player, index, status.isLoaded, status.error]);
  const toggle = () => {
    try { if (status.playing) { player.pause(); persist(status.currentTime); } else if (status.error || error) select(index, true); else { if (status.didJustFinish) void player.seekTo(0); player.play(); } }
    catch { setError('Ses başlatılamadı. Yeniden dene.'); }
  };
  return { index, status, error, select, toggle, seek: (seconds: number) => { void player.seekTo(seconds).then(() => persist(seconds)).catch(() => setError('Bu konuma geçilemedi.')); } };
}
