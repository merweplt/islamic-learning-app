import { useAppTheme } from '@/hooks/use-theme';
import { AppText as Text } from '@/components/app-text';
import { useEffect, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import { getSurahs, getVerses } from '@/services/quran';
import { useTodayCopy } from '@/hooks/use-today-copy';
import { useQuranFonts } from '@/hooks/use-quran-fonts';
import { Button, Card, useAppStyles } from './app-ui';
export default function RelatedVerse({ surah, ayah }: { surah: number; ayah: number }) {
  const s = useAppStyles();
  const { colors: t } = useAppTheme();
  const { language } = useTodayCopy(); const en = language === 'en'; const [attempt, setAttempt] = useState(0); const [verse, setVerse] = useState<{ arabic: string; meal: string; english?: string } | null>(null); const [failed, setFailed] = useState(false); const [fonts] = useQuranFonts();
  useEffect(() => {
    const controller = new AbortController(); let alive = true;
    const timer = setTimeout(() => controller.abort(), 20000);
    void getSurahs(controller.signal).then(items => {
      const selected = items.find(item => item.number === surah);
      if (!selected) throw Error('Surah not found');
      return getVerses(selected, controller.signal);
    }).then(verses => {
      const found = verses.find(item => item.numberInSurah === ayah);
      if (!found) throw Error('Reference mismatch');
      if (alive) setVerse({ arabic: found.arabic, meal: found.meal, english: found.english });
    }).catch(() => { if (alive) setFailed(true); }).finally(() => clearTimeout(timer));
    return () => { alive = false; clearTimeout(timer); controller.abort(); };
  }, [surah, ayah, attempt]);
  return <Card><Text style={s.heading}>{en ? 'Related Verse' : 'İlgili Ayet'} · {surah}/{ayah}</Text>{verse ? <><Text selectable style={{ fontFamily: fonts ? 'ComputerQuran' : undefined, fontSize: 26, lineHeight: 56, textAlign: 'right', writingDirection: 'rtl', color: t.text }}>{verse.arabic}</Text><Text style={s.body}>{en ? (verse.english || 'English translation unavailable.') : verse.meal}</Text><Text style={s.small}>{en ? 'English: M. M. Pickthall · Arabic: Tanzil Uthmani' : 'Meal: Diyanet · Arapça: Tanzil Uthmani'}</Text></> : failed ? <><Text style={s.small}>{en ? 'The verse could not be loaded. The reference above remains available offline.' : 'Ayet yüklenemedi. Yukarıdaki kaynak numarası çevrimdışı da kullanılabilir.'}</Text><Button secondary title={en ? 'Try again' : 'Yeniden dene'} onPress={() => { setFailed(false); setAttempt(n => n + 1); }} /></> : <ActivityIndicator accessibilityLabel={en ? 'Loading verse' : 'Ayet yükleniyor'} color={t.text} />}<Button title={en ? 'Read the verse in context' : 'Ayeti bağlamıyla oku'} secondary onPress={() => router.push({ pathname: '/okuyucu', params: { sure: surah, ayet: ayah } })} /></Card>;
}
