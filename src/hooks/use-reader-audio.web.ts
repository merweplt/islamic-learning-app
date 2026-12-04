import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { AppState } from 'react-native';
import { type Verse } from '@/services/quran';
import { type ReaderPreferences } from '@/constants/reader';
import { saveReadingPosition } from './use-learning';

type Status = { playing: boolean; currentTime: number; duration: number; isLoaded: boolean; isBuffering: boolean; error: string | null; didJustFinish: boolean };
const initialStatus: Status = { playing: false, currentTime: 0, duration: 0, isLoaded: false, isBuffering: false, error: null, didJustFinish: false };

// The web adapter handles HTMLMediaElement.play()'s Promise explicitly. In SDK 57,
// expo-audio's web play() returns void and does not catch pause/load AbortErrors.
// Native platforms keep the Expo AudioPlayer implementation in use-reader-audio.ts.
export function useReaderAudio(verses: Verse[], surah: number, initialAyah: number, initialSeconds: number, preferences: ReaderPreferences) {
  const initialIndex = Math.max(0, Math.min(verses.length - 1, initialAyah - 1));
  const [index, setIndex] = useState(initialIndex); const [status, setStatus] = useState(initialStatus); const [error, setError] = useState('');
  const media = useRef<HTMLAudioElement | null>(null); const indexRef = useRef(initialIndex); const seconds = useRef(initialSeconds);
  const focused = useRef(true); const active = useRef(true); const settings = useRef(preferences); const generation = useRef(0); const lastSaved = useRef(0);
  const restorePosition = useRef(true);
  const invalidate = useCallback(() => { generation.current += 1; }, []);
  const persist = useCallback((position: number) => { void saveReadingPosition({ surah, ayah: indexRef.current + 1, seconds: Math.max(0, position), reciter: preferences.reciter, updatedAt: new Date().toISOString() }).catch(() => setError('Okuma konumu kaydedilemedi. Cihaz depolamasını kontrol et.')); }, [surah, preferences.reciter]);
  const start = useCallback(() => {
    const audio = media.current; if (!audio) return;
    const currentGeneration = generation.current;
    void audio.play().catch(reason => {
      // Pause, changing ayah and leaving the screen intentionally cancel play().
      if (reason?.name === 'AbortError' || currentGeneration !== generation.current) return;
      setError('Ses başlatılamadı. İnternet bağlantını kontrol edip Dinle düğmesine yeniden dokun.');
    });
  }, []);
  const select = useCallback((next: number, play = false) => {
    const audio = media.current; if (!audio || !verses[next]) return;
    generation.current++; restorePosition.current = false; audio.pause();
    indexRef.current = next; seconds.current = 0; setIndex(next); setError(''); setStatus(initialStatus);
    audio.src = verses[next].audio; audio.muted = settings.current.muted; audio.playbackRate = settings.current.rate;
    audio.load(); persist(0); if (play) start();
  }, [verses, persist, start]);
  useEffect(() => {
    settings.current = preferences;
    if (media.current) { media.current.muted = preferences.muted; media.current.playbackRate = preferences.rate; }
  }, [preferences]);
  useEffect(() => {
    const audio = new Audio(verses[initialIndex].audio); audio.preload = 'auto'; audio.muted = settings.current.muted; audio.playbackRate = settings.current.rate; media.current = audio;
    restorePosition.current = true;
    const update = () => {
      const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
      seconds.current = audio.currentTime;
      setStatus({ playing: !audio.paused && !audio.ended, currentTime: audio.currentTime, duration, isLoaded: audio.readyState >= 2, isBuffering: !audio.paused && audio.readyState < 3, error: audio.error ? 'audio' : null, didJustFinish: audio.ended });
    };
    const loaded = () => {
      if (restorePosition.current) { restorePosition.current = false; audio.currentTime = Math.max(0, Math.min(initialSeconds, Math.max(0, audio.duration - 0.1))); }
      update();
    };
    const tick = () => { update(); if (!audio.paused && Date.now() - lastSaved.current > 5000) { lastSaved.current = Date.now(); persist(audio.currentTime); } };
    const ended = () => {
      update(); if (!focused.current || !active.current) return;
      if (settings.current.repeat) select(indexRef.current, true);
      else if (indexRef.current < verses.length - 1) select(indexRef.current + 1, true);
      else persist(0);
    };
    const failed = () => { update(); setError('Ses oynatılamadı. Bağlantını kontrol edip yeniden dene.'); };
    const waiting = () => { update(); setStatus(previous => ({ ...previous, isBuffering: true })); };
    const events: [string, () => void][] = [['loadeddata', loaded], ['play', update], ['playing', update], ['pause', update], ['seeked', update], ['timeupdate', tick], ['ended', ended], ['error', failed], ['waiting', waiting]];
    events.forEach(([name, callback]) => audio.addEventListener(name, callback));
    persist(initialSeconds);
    return () => { invalidate(); events.forEach(([name, callback]) => audio.removeEventListener(name, callback)); audio.pause(); audio.removeAttribute('src'); audio.load(); media.current = null; };
  }, [verses, initialIndex, initialSeconds, persist, select, invalidate]);
  useFocusEffect(useCallback(() => { focused.current = true; return () => { focused.current = false; generation.current++; media.current?.pause(); persist(seconds.current); }; }, [persist]));
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => { active.current = state === 'active'; if (!active.current) { generation.current++; media.current?.pause(); persist(seconds.current); } });
    return () => subscription.remove();
  }, [persist]);
  useEffect(() => { if (status.isLoaded || status.error) return; const timer = setTimeout(() => { media.current?.pause(); setError('Ses yüklemesi zaman aşımına uğradı. Yeniden dene.'); }, 20000); return () => clearTimeout(timer); }, [index, status.isLoaded, status.error]);
  const toggle = () => {
    const audio = media.current; if (!audio) return;
    if (!audio.paused) { generation.current++; audio.pause(); persist(audio.currentTime); }
    else if (audio.error || error) select(indexRef.current, true);
    else { if (audio.ended) audio.currentTime = 0; start(); }
  };
  return { index, status, error, select, toggle, seek: (position: number) => { const audio = media.current; if (!audio || !Number.isFinite(audio.duration)) return; audio.currentTime = Math.max(0, Math.min(position, audio.duration)); persist(audio.currentTime); } };
}
