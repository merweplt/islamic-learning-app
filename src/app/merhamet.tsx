import { AppText as Text } from '@/components/app-text';
import { useState } from 'react';

import { mercyDetails, mercyObjects } from '@/constants/mercy-discovery';
import { discoverMercyObject, loadMercyDiscovery, useMercyDiscovery } from '@/hooks/use-mercy-discovery';
import { Button, Card, Page, useAppStyles } from '@/components/app-ui';
export default function MercyDiscovery() {
  const s = useAppStyles();
  const { visited, completed, error, ready } = useMercyDiscovery(); const [message, setMessage] = useState(''); const [busy, setBusy] = useState(false);
  return <Page title="Merhamet keşfi" subtitle="Er-Rahmân ismiyle beş küçük düşünme durağı."><Text style={s.eyebrow}>{visited.length} / 5 DURAK · {completed ? 'TAMAMLANDI' : 'KEŞFE DEVAM'}</Text>{!!error && <Card><Text style={s.error}>{error}</Text><Button title="Kaydı yeniden yükle" onPress={() => void loadMercyDiscovery()} /></Card>}{mercyObjects.map(object => <Card key={object}><Text style={s.eyebrow}>{mercyDetails[object].label}</Text><Text style={s.heading}>{mercyDetails[object].title}</Text><Text style={s.body}>{mercyDetails[object].body}</Text><Button title={visited.includes(object) ? 'Keşfedildi' : 'Bu durağı keşfettim'} disabled={busy || !ready || !!error || visited.includes(object)} secondary onPress={() => { setBusy(true); void discoverMercyObject(object).catch(() => setMessage('Keşfin kaydedilemedi.')).finally(() => setBusy(false)); }} /></Card>)}{!!message && <Text style={s.error}>{message}</Text>}</Page>;
}
