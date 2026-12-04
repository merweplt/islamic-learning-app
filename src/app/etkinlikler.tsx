import { AppText as Text } from '@/components/app-text';
import { useState } from 'react';

import { router, useLocalSearchParams } from 'expo-router';
import { Button, Page, RowLink, useAppStyles, StorageStatus } from '@/components/app-ui';
import { JourneyActivityRows } from '@/components/journey-ui';
import { useJourneyClock } from '@/hooks/use-journey-clock';
import { useLearning } from '@/hooks/use-learning';
import { useGratitudeNotes } from '@/hooks/use-gratitude-notes';
import { useTodayCopy } from '@/hooks/use-today-copy';
import { journeyActivities } from '@/services/journey-presentation';
import { monthKey } from '@/services/journey';
export default function Activities() {
  const s = useAppStyles();
  const { ay, tur } = useLocalSearchParams<{ ay?: string; tur?: string }>(); const now = useJourneyClock(); const { data } = useLearning(); const gratitude = useGratitudeNotes(); const { language } = useTodayCopy(); const en = language === 'en'; const [limit, setLimit] = useState(40);
  const events = now ? journeyActivities(data, gratitude, en, now).filter(item => (ay !== 'bu-ay' || monthKey(new Date(item.at)) === monthKey(now)) && (!tur || (tur === 'note' ? item.id.startsWith('note:') : tur === 'gratitude' ? item.id.startsWith('gratitude:') : tur === 'lesson' ? item.id.startsWith('lesson:') : tur === 'reading' ? item.id.startsWith('reading:') : true))) : [];
  return <Page plain title={en ? 'Your Activity' : 'Etkinliklerin'} subtitle={en ? 'Your saved steps, in order.' : 'Kaydettiğin adımlar, tarih sırasıyla.'}><StorageStatus />{now && events.length ? <JourneyActivityRows items={events.slice(0, limit)} now={now} en={en} /> : <Text style={s.body}>{en ? 'No dated activity in this view yet.' : 'Bu görünümde henüz tarihli bir etkinlik yok.'}</Text>}{events.length > limit && <Button title={en ? 'Load more' : 'Daha fazla göster'} secondary onPress={() => setLimit(n => n + 40)} />}<Text style={s.small}>{en ? 'Older lessons without dates remain saved. They are not assigned an estimated month.' : 'Tarihi olmayan eski ders kayıtların korunur; bu kayıtlara tahminî ay atanmaz.'}</Text><RowLink title={en ? 'Saved items' : 'Kaydettiklerim'} onPress={() => router.push('/arsiv')} /><RowLink title={en ? 'Reflection journal' : 'Tefekkür Defteri'} onPress={() => router.push('/defter')} /><RowLink title={en ? 'Gratitude Jar' : 'Şükür Kavanozu'} onPress={() => router.push('/sukur')} /></Page>;
}
