import { AppText as Text } from '@/components/app-text';
import { View } from 'react-native';
import { useLearning } from '@/hooks/use-learning';
import { Card, Empty, JournalComposer, Page, useAppStyles, StorageStatus } from '@/components/app-ui';
export default function Journal() {
  const s = useAppStyles(); const { data } = useLearning(); return <Page title="Tefekkür Defteri" subtitle="Aklında kalanlar, kendi kelimelerinle."><StorageStatus /><JournalComposer context="gunluk" />{data.journal.length === 0 && <Empty title="İlk sayfanı aç" detail="Buraya veya bir okuma bölümüne yazdığın düşünceler defterinde birikir." />}{data.journal.map(note => <Card key={note.id}><View style={s.between}><Text style={s.eyebrow}>{note.context === 'gunluk' ? 'GÜNLÜK' : note.context}</Text><Text style={s.small}>{new Date(note.createdAt).toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul' })}</Text></View><Text selectable style={s.body}>{note.text}</Text></Card>)}</Page>; }
