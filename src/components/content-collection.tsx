import { useAppTheme } from '@/hooks/use-theme';
import CourseEntry from './course-entry';
import { AppText as Text } from '@/components/app-text';
import { Image } from 'expo-image';
import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { completeContent, learningStore, toggleContent, useLearning } from '@/hooks/use-learning';
import { useHydrated } from '@/hooks/use-hydrated';
import { useJourneyVisit } from '@/hooks/use-journey-visit';
import { Button, Card, FilterTabs, JournalComposer, Page, ProgressBar, RowLink, useAppStyles, StorageStatus } from './app-ui';
export type ReadingItem = { id: string; category: string; title: string; body: string; question: string; source: string; sourceTitle: string; era?: string; sections?: readonly { title: string; text: string }[]; attribution?: string; licenseUrl?: string; references?: readonly { title: string; url: string; history: string }[] };
export default function ContentCollection({ title, subtitle, kind, items }: { title: string; subtitle: string; kind: 'siyer' | 'story' | 'value'; items: ReadingItem[] }) {
  const s = useAppStyles();
  const { colors: t } = useAppTheme();
  const { bolum } = useLocalSearchParams<{ bolum?: string }>(); const { data } = useLearning(); const [category, setCategory] = useState('Tümü'); const [message, setMessage] = useState('');
  const hydrated = useHydrated();
  const selected = hydrated ? items.find(item => item.id === bolum) : undefined; const position = items.findIndex(item => item.id === bolum);
  useJourneyVisit(selected ? { kind, id: selected.id } : undefined);
  const open = (id: string) => { router.setParams({ bolum: id }); if (kind === 'siyer') void learningStore.update(d => ({ ...d, lastSiyer: id })).catch(() => setMessage('Son bölümün kaydedilemedi.')); };
  const key = `${kind}:${selected?.id}`; const saved = data.savedContent.includes(key); const completed = data.completedContent.includes(key);
  if (selected) return <Page key={selected.id} title={selected.title} subtitle={selected.category}>
    <Button title="Bölümlere dön" secondary onPress={() => router.setParams({ bolum: undefined })} /><StorageStatus />
    <Card><Text style={s.eyebrow}>{selected.sections ? 'SİYER OKUMASI' : 'KISA OKUMA'} · {position + 1}/{items.length} · YAKLAŞIK {Math.max(1, Math.ceil(selected.body.split(/\s+/).length / 180))} DK</Text>{!!selected.era && <Text style={s.small}>{selected.era}</Text>}
      {selected.sections ? selected.sections.map(section => <View key={section.title} style={{ gap: 12 }}><Text style={s.heading}>{section.title}</Text><Text selectable style={[s.body, { fontSize: 17, lineHeight: 31 }]}>{section.text}</Text></View>) : <Text selectable style={[s.body, { fontSize: 17, lineHeight: 31 }]}>{selected.body}</Text>}
      <Text style={s.small}>{selected.attribution ? 'Açık kaynaklardan uyarlanmış öğretici okuma. Rivayetlerin ayrıntıları farklılaşabilir; doğrudan hadis veya hutbe metni değildir. Kaynaklar ve lisans aşağıdadır.' : 'Kaynağa dayalı özgün özet. Tam metin için kaynak bağlantısını açabilirsin.'}</Text></Card>
    <View style={s.row}><View style={s.flex}><Button title={saved ? 'Kaydı kaldır' : 'Kaydet'} secondary onPress={() => { void toggleContent(key).catch(() => setMessage('Kayıt değiştirilemedi.')); }} /></View><View style={s.flex}><Button title={completed ? 'Okundu' : 'Okudum'} disabled={completed} onPress={() => { void completeContent(key).catch(() => setMessage('İlerlemen kaydedilemedi.')); }} /></View></View>
    <ReadingReflection key={`reflection:${key}`} question={selected.question} optional={kind === 'siyer'} />
    <JournalComposer key={`journal:${key}`} context={key} />
    {selected.attribution ? <Card><Text style={s.heading}>Kaynak ve kullanım izni</Text><Text selectable style={s.small}>{selected.attribution}</Text>{selected.references?.map(reference => <View key={reference.url} style={{ gap: 8 }}><Button title={`Kaynak: ${reference.title} ↗`} secondary onPress={() => { void Linking.openURL(reference.url).catch(() => setMessage('Kaynak açılamadı.')); }} /><Button title={`${reference.title} · Katkıda bulunanlar ↗`} secondary onPress={() => { void Linking.openURL(reference.history).catch(() => setMessage('Katkı geçmişi açılamadı.')); }} /></View>)}{!!selected.licenseUrl && <Button title="CC BY-SA 4.0 · Lisans koşulları ↗" secondary onPress={() => { void Linking.openURL(selected.licenseUrl!).catch(() => setMessage('Lisans bağlantısı açılamadı.')); }} />}</Card> : <Button title={`${selected.sourceTitle} ↗`} secondary onPress={() => { void Linking.openURL(selected.source).catch(() => setMessage('Kaynak açılamadı.')); }} />}
    {!!message && <Text accessibilityRole="alert" style={s.error}>{message}</Text>}
    {position > 0 && <Button title="Önceki bölüm" secondary onPress={() => open(items[position - 1].id)} />}
    {position < items.length - 1 && <Button title="Sonraki bölüm" onPress={() => open(items[position + 1].id)} />}
  </Page>;
  const categories = ['Tümü', ...new Set(items.map(i => i.category))]; const filtered = items.filter(i => category === 'Tümü' || i.category === category);
  return <Page title={title} subtitle={subtitle}><StorageStatus />
    {kind === 'siyer' && <View style={{ gap: 8 }}><Image source={require('@/assets/images/welcome/nabawi.jpg')} contentFit="cover" contentPosition={{ top: '74%', left: '50%' }} style={{ width: '100%', height: 140, borderRadius: 18 }} accessibilityLabel="Mescid-i Nebevî’nin günümüzdeki görünümü" /><Text style={s.small}>Mescid-i Nebevî · Günümüzden gerçek mekân fotoğrafı</Text></View>}
    {kind === 'siyer' && data.lastSiyer && <Card><RowLink title="Kaldığın bölüme dön" detail={items.find(i => i.id === data.lastSiyer)?.title} onPress={() => open(data.lastSiyer!)} /></Card>}
    <FilterTabs options={categories.map(c => ({ id: c, label: c }))} selected={category} onSelect={setCategory} />
    {kind==='siyer'&&<ProgressBar value={items.filter(i=>data.completedContent.includes(`${kind}:${i.id}`)).length} total={items.length} label="Siyer okuma ilerlemen"/>}<Text style={s.eyebrow}>{items.filter(i => data.completedContent.includes(`${kind}:${i.id}`)).length} / {items.length} OKUMA TAMAMLANDI</Text>
    {kind === 'siyer' && <Card style={{ backgroundColor: t.surface }}><Text style={s.heading}>Bir hayatı adım adım oku</Text><Text style={s.body}>Ayrıntılı anlatımlar, dönem bilgileri ve bölüm içi başlıklarla ilerle. Kaydettiğin ve tamamladığın bölümler korunur.</Text><Text style={s.small}>Vikipedi’nin açık lisanslı metinlerinden uyarlanmıştır. Bölümlerde kaynak sürümü, katkı geçmişi ve CC BY-SA 4.0 lisans bağlantısı bulunur.</Text></Card>}
    {filtered.map((item, index) => <Pressable accessibilityRole="button" key={item.id} onPress={() => open(item.id)} style={({ pressed }) => [s.card, pressed && s.dim]}><View style={s.between}><Text style={s.eyebrow}>{String(index + 1).padStart(2, '0')} · {item.category}</Text><Text style={s.small}>{data.completedContent.includes(`${kind}:${item.id}`) ? 'Okundu' : data.savedContent.includes(`${kind}:${item.id}`) ? 'Kaydedildi' : 'Oku →'}</Text></View><Text style={s.heading}>{item.title}</Text>{kind==='siyer'&&<Text style={s.small}>{item.era} · {item.sections?.length||1} başlık · {Math.max(1,Math.ceil(item.body.split(/\s+/).length/180))} dk okuma</Text>}<Text numberOfLines={2} style={s.body}>{item.body}</Text></Pressable>)}
    {kind==='siyer'&&<CourseEntry courseId="tarih"/>}
    {!!message && <Text style={s.error}>{message}</Text>}
  </Page>;
}

function ReadingReflection({ question, optional }: { question: string; optional: boolean }) {
  const s = useAppStyles();
  const { colors: t } = useAppTheme();
  const [expanded, setExpanded] = useState(!optional);
  return <>
    {optional && <Button title={expanded ? 'Düşünme sorusunu gizle' : 'Düşünme sorusunu göster'} secondary onPress={() => setExpanded(value => !value)} />}
    {expanded && <Card style={{ backgroundColor: t.surface }}><Text style={s.eyebrow}>BİR DÜŞÜNME ANI</Text><Text style={s.heading}>{question}</Text><Text style={s.small}>Uygulama için hazırlanmış düşünme sorusu; dinî alıntı değildir.</Text></Card>}
  </>;
}
