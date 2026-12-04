import { useAppTheme } from '@/hooks/use-theme';
import { AppText as Text } from '@/components/app-text';
import { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { usePrayerTimes } from '@/hooks/use-prayer-times';
import { learningStore } from '@/hooks/use-learning';
import { cities, districtsFor, nextPrayer } from '@/services/prayer-times';
import { Button, Card, Page, SearchField, useAppStyles } from '@/components/app-ui';
export default function PrayerTimes() {
  const s = useAppStyles();
  const { colors: t } = useAppTheme();
  const { city, district, locationLabel, schedule, error, now, retry } = usePrayerTimes(); const [choosing, setChoosing] = useState(false); const [query, setQuery] = useState(''); const [selectedCity, setSelectedCity] = useState(city ?? ''); const [selectedDistrict, setSelectedDistrict] = useState<string | null>(district); const [step, setStep] = useState<'city' | 'district'>(city ? 'district' : 'city'); const [saveError, setSaveError] = useState(''); const [busy, setBusy] = useState(false);
  const next = schedule ? nextPrayer(schedule, now) : null;
  return <Page title="Namaz vakitleri" subtitle="İlini ve ilçeni seç, günün vakitlerini gör.">
    <Card><View style={s.between}><View style={s.flex}><Text style={s.eyebrow}>SEÇİLİ KONUM</Text><Text style={s.heading}>{locationLabel || 'Konum seçilmedi'}</Text></View><Button title={choosing ? 'Kapat' : 'Değiştir'} secondary onPress={() => { if (!choosing) { setSelectedCity(city ?? ''); setSelectedDistrict(district); setStep(city ? 'district' : 'city'); setQuery(''); } setChoosing(v => !v); }} /></View></Card>
    {(choosing || !city) && <Card>
      <Text style={s.heading}>{step === 'city' ? '1 · İlini seç' : '2 · İlçeni seç'}</Text>
      {step === 'district' && <View style={s.between}><Text style={s.label}>{selectedCity}</Text><Button title="İli değiştir" secondary disabled={busy} onPress={() => { setStep('city'); setQuery(''); }} /></View>}
      <SearchField value={query} onChangeText={setQuery} accessibilityLabel={step === 'city' ? 'Şehir ara' : 'İlçe ara'} placeholder={step === 'city' ? 'İl adı ara' : 'İlçe adı ara'} />
      {step === 'city' ? <View style={s.wrap}>{cities.filter(c => c.toLocaleLowerCase('tr').includes(query.toLocaleLowerCase('tr'))).map(c => <Pressable accessibilityRole="button" accessibilityState={{ selected: selectedCity === c }} key={c} style={[s.chip, selectedCity === c && s.chipActive]} onPress={() => { setSelectedCity(c); setSelectedDistrict(null); setStep('district'); setQuery(''); }}><Text style={s.small}>{c}</Text></Pressable>)}</View> : <>
        <View style={s.wrap}>{!query && <Pressable accessibilityRole="button" accessibilityState={{ selected: selectedDistrict === null }} onPress={() => setSelectedDistrict(null)} style={[s.chip, selectedDistrict === null && s.chipActive]}><Text style={s.small}>İl merkezi</Text></Pressable>}{districtsFor(selectedCity).filter(d => d.name.toLocaleLowerCase('tr').includes(query.toLocaleLowerCase('tr'))).map(d => <Pressable key={d.name} accessibilityRole="button" accessibilityState={{ selected: selectedDistrict === d.name }} onPress={() => setSelectedDistrict(d.name)} style={[s.chip, selectedDistrict === d.name && s.chipActive]}><Text style={s.small}>{d.name}</Text></Pressable>)}</View>
        {!!query && !districtsFor(selectedCity).some(d => d.name.toLocaleLowerCase('tr').includes(query.toLocaleLowerCase('tr'))) && <Text style={s.small}>Bu aramada ilçe bulunamadı.</Text>}
        <Text style={s.small}>Seçimin: {selectedCity} · {selectedDistrict ?? 'İl merkezi'}</Text>
        <Button title={busy ? 'Kaydediliyor…' : 'Konumu kaydet'} disabled={busy} onPress={() => { setBusy(true); setSaveError(''); void learningStore.update(d => ({ ...d, city: selectedCity, prayerDistrict: selectedDistrict })).then(() => setChoosing(false)).catch(() => setSaveError('Konum kaydedilemedi. Önceki seçimin korunuyor; yeniden dene.')).finally(() => setBusy(false)); }} />
      </>}
    </Card>}
    {!!saveError && <Text style={s.error}>{saveError}</Text>}
    {city && !schedule && !error && <ActivityIndicator accessibilityLabel="Vakitler yükleniyor" color={t.text} />}
    {!!error && <Card><Text accessibilityRole="alert" style={s.error}>{error}</Text><Button title="Yeniden dene" onPress={retry} /></Card>}
    {schedule && <Card><Text style={s.eyebrow}>{new Date(now).toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul', day: 'numeric', month: 'long', year: 'numeric' })}</Text>{schedule.today.map(prayer => <View key={prayer.key} style={[s.between, { padding: 16, borderRadius: 16, backgroundColor: prayer.at === next?.at ? t.surface : t.surfaceLow }]}><Text style={s.label}>{prayer.label}</Text><Text style={s.heading}>{prayer.time}</Text></View>)}</Card>}
    <Text style={s.small}>Kaynak: AlAdhan API · Diyanet hesaplama yöntemi (13) · Europe/Istanbul. Bunlar seçilen il veya ilçe koordinatlarıyla hesaplanan vakitlerdir; resmî Diyanet takvimiyle aynı olduğu iddia edilmez. Yerel cami takvimini ayrıca dikkate al. Güneş, doğuş saatidir.</Text>
  </Page>;
}
