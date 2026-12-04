import { AppText as Text } from '@/components/app-text';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { AudioModule, RecordingPresets, setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { Button, Card, useAppStyles } from './app-ui';
import { useTodayCopy } from '@/hooks/use-today-copy';
export default function PracticeRecorder() {
  const s = useAppStyles();
  const { language } = useTodayCopy(); const en = language === 'en';
  const player = useAudioPlayer(null); const playback = useAudioPlayerStatus(player); const [uri, setUri] = useState<string | null>(null); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY, status => {
    if (status.hasError) setError(en ? 'Recording failed.' : 'Ses kaydı tamamlanamadı.');
    if (status.isFinished && status.url) { setUri(status.url); player.replace(status.url); void setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {}); }
  }); const state = useAudioRecorderState(recorder);
  useFocusEffect(useCallback(() => () => { player.pause(); if (recorder.isRecording) void recorder.stop().catch(() => {}); void setAudioModeAsync({ allowsRecording: false }).catch(() => {}); }, [player, recorder]));
  useEffect(() => { const sub = AppState.addEventListener('change', next => { if (next !== 'active') { player.pause(); if (recorder.isRecording) void recorder.stop().catch(() => {}); } }); return () => sub.remove(); }, [player, recorder]);
  useEffect(() => () => { if (Platform.OS === 'web' && uri?.startsWith('blob:')) URL.revokeObjectURL(uri); }, [uri]);
  const toggle = async () => {
    setBusy(true); setError('');
    try {
      player.pause();
      if (recorder.isRecording) { await recorder.stop(); await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }); setUri(recorder.uri); if (recorder.uri) player.replace(recorder.uri); }
      else { const permission = await AudioModule.requestRecordingPermissionsAsync(); if (!permission.granted) throw Error(en ? 'Microphone permission was not granted.' : 'Mikrofon izni verilmedi. Cihaz ayarlarından değiştirebilirsin.'); await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true }); await recorder.prepareToRecordAsync(); recorder.record({ forDuration: 60 }); setUri(null); }
    } catch (e) { setError(e instanceof Error ? e.message : (en ? 'Recording is unavailable on this device.' : 'Bu cihazda kayıt başlatılamadı.')); }
    finally { setBusy(false); }
  };
  return <Card><Text style={s.heading}>{en ? 'Repeat and Listen' : 'Tekrar Et ve Dinle'}</Text><Text style={s.small}>{en ? 'Optional, local practice recording. Not uploaded or scored. Up to 60 seconds; not kept after leaving this lesson.' : 'İsteğe bağlı yerel çalışma kaydı. Yüklenmez ve puanlanmaz. En fazla 60 saniye; dersten ayrılınca kayıt bağlantısı tutulmaz.'}</Text><Button disabled={busy} title={state.isRecording ? (en ? 'Stop recording' : 'Kaydı durdur') : (en ? 'Record my voice' : 'Sesimi kaydet')} onPress={() => void toggle()} /><Text accessibilityLiveRegion="polite" style={s.small}>{state.isRecording ? `${Math.floor(state.durationMillis / 1000)} sn` : ''}</Text>{!!uri && <Button secondary title={playback.playing ? (en ? 'Pause my recording' : 'Kaydımı duraklat') : (en ? 'Listen to my recording' : 'Kaydımı dinle')} onPress={() => { try { if (playback.playing) player.pause(); else { void player.seekTo(0).then(() => player.play()).catch(() => setError(en ? 'Playback failed.' : 'Kayıt dinlenemedi.')); } } catch { setError(en ? 'Playback failed.' : 'Kayıt dinlenemedi.'); } }} />}{!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}</Card>;
}
