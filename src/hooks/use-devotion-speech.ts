import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import * as Speech from 'expo-speech';

export function useDevotionSpeech(text: string) {
  const [voice, setVoice] = useState<Speech.Voice | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [error, setError] = useState('');
  const repeating = useRef(false);
  const active = useRef(false);
  const generation = useRef(0);
  const stop = useCallback(() => {
    generation.current += 1; repeating.current = false; setRepeat(false); setSpeaking(false);
    void Speech.stop().catch(() => {});
  }, []);
  const refreshVoices = useCallback(async () => {
    try { const voices = await Speech.getAvailableVoicesAsync(); setVoice(voices.find(item => /^tr(?:-|_|$)/i.test(item.language)) ?? null); }
    catch { await Promise.resolve(); setError('Cihazın seslendirme seçenekleri okunamadı.'); }
  }, []);
  useEffect(() => {
    // Browser voice lists are often populated after the first frame.
    const first = setTimeout(() => void refreshVoices(), 0);
    const retry = setTimeout(() => void refreshVoices(), 1500);
    return () => { clearTimeout(first); clearTimeout(retry); };
  }, [refreshVoices]);
  useFocusEffect(useCallback(() => {
    active.current = true;
    return () => { active.current = false; stop(); };
  }, [stop]));
  useEffect(() => { const sub = AppState.addEventListener('change', state => { if (state !== 'active') stop(); }); return () => sub.remove(); }, [stop]);
  useEffect(() => {
    return () => { generation.current += 1; repeating.current = false; void Speech.stop().catch(() => {}); };
  }, [text]);
  const play = async (loop = false) => {
    stop(); setError('');
    if (!voice || !text.trim()) { setError('Cihazda Türkçe ses bulunamadı. Türkçe ses paketini yükleyip yeniden dene.'); return; }
    const ticket = generation.current;
    try { await Speech.stop(); } catch { setError('Önceki seslendirme durdurulamadı.'); return; }
    if (!active.current || ticket !== generation.current) return;
    repeating.current = loop; setRepeat(loop);
    const say = () => {
      if (!active.current || ticket !== generation.current) return;
      setSpeaking(true);
      Speech.speak(text, {
        language: 'tr-TR', voice: voice.identifier, rate: 0.88,
        onDone: () => { if (ticket !== generation.current) return; if (repeating.current && active.current) say(); else { setSpeaking(false); setRepeat(false); } },
        onStopped: () => { if (ticket === generation.current) setSpeaking(false); },
        onError: () => { if (ticket !== generation.current) return; repeating.current = false; setSpeaking(false); setRepeat(false); setError('Otomatik seslendirme başlatılamadı.'); },
      });
    };
    try { say(); } catch { stop(); setError('Otomatik seslendirme kullanılamıyor.'); }
  };
  return { available: !!voice, speaking, repeat, error, play, stop, refreshVoices };
}
