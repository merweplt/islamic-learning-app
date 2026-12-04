import uiFontLicenses from '@/assets/fonts/typography/licenses.json';
import { AppText as Text } from '@/components/app-text';
import readerPhotos from '@/assets/images/reader/real/sources.json';
import { useState } from 'react';
import { Linking } from 'react-native';
import { Button, Card, Page, useAppStyles } from '@/components/app-ui';
import { welcomePhotos } from '@/constants/welcome-photos';
import { exploreTopics } from '@/constants/explore-topics';
import libraryPhotoSources from '@/assets/images/library/sources.json';
const sources = [
  { title: 'İl ve ilçe konumları', detail: 'İlçe koordinatları: Open Admin Data, Turkey Administrative Divisions, CC BY 4.0. İsimler Türkçe karakterlerle normalleştirildi ve TürkiyeAPI idari adlarıyla eşleştirildi. Veri yalnızca konum seçimi içindir; resmî namaz takvimi değildir.', url: 'https://github.com/open-admin-data/turkey-administrative-divisions' },
  { title: 'Bugün · Süleymaniye fotoğrafı', detail: 'Jorge Franganillo · Istanbul: Süleymaniye Mosque, 30 Nisan 2025. Wikimedia Commons üzerinden CC BY 2.0 (https://creativecommons.org/licenses/by/2.0/). Fotoğraf küçültülüp JPEG olarak optimize edildi; üst alanda kadraj ve krem renk geçişi uygulanır. Yapay zekâ ile üretilmedi.', url: 'https://commons.wikimedia.org/wiki/File:Istanbul_S%C3%BCleymaniye_Mosque_(54524972163).jpg' },
  { title: 'Arapça Kur’an metni', detail: 'Tanzil Uthmani metni, Al Quran Cloud üzerinden değiştirilmeden yüklenir. Tanzil Quran Text © 2007–2021 Tanzil Project; Creative Commons Attribution 3.0. Metin uygulamaya gömülmez.', url: 'https://tanzil.net/docs/text_license' },
  { title: 'Meal ve tilavet', detail: 'Türkçe: Diyanet İşleri (tr.diyanet). İngilizce: M. M. Pickthall (en.pickthall). Kâri listesi canlı servisten doğrulanır. İçerik Al Quran Cloud üzerinden eğitim amaçlı çevrimiçi yüklenir. Ticari yayın öncesi hak sahiplerinin şartları yeniden doğrulanmalıdır.', url: 'https://alquran.cloud/terms-and-conditions' },
  { title: 'Quran.com entegrasyonu', detail: 'Quran Foundation API koşulları incelendi. Backend kimliği ve yetkilendirme gerektirdiği için bu MVP’ye anahtar veya gizli bilgi gömülmedi; bu API kullanılmıyor.', url: 'https://api-docs.quran.com/legal/developer-terms/' },
  { title: 'Namaz vakitleri', detail: 'AlAdhan, yöntem 13 (Diyanet hesaplama yöntemi). Sonuçlar seçilen il veya ilçe koordinatlarıyla hesaplanır. Resmî takvim olduğu iddia edilmez; gün, saat dilimi ve vakit sıralaması doğrulanır.', url: 'https://aladhan.com/prayer-times-api' },
  { title: 'Allah’ın 99 İsmi', detail: 'Diyanet Din İşleri Yüksek Kurulu, 16 Şubat 2023 tarihli 19 sayılı karar. Kısa açıklamalar özgün özetlerdir; düşünme soruları dinî alıntı değildir.', url: 'https://kurul.diyanet.gov.tr/tr/kurul/karar/allahin-99-ismi-hakkinda-bilgi-verir-misiniz/56aa0e7b-6fe0-45ce-0892-08dd1c135351' },
  { title: 'Siyer · Açık lisanslı okumalar', detail: 'Vikipedi katkıda bulunanların açık metinlerinden İSLAM için seçilmiş, sadeleştirilmiş ve yeniden düzenlenmiş 16 bölüm. Uyarlanmış siyer metinleri CC BY-SA 4.0 ile sunulur; ticari kullanım bu lisansın atıf, değişiklik bildirimi ve aynı lisansla paylaşım şartlarına tabidir. Her bölümde sabit kaynak sürümleri ve katkı geçmişi bağlantıları bulunur.', url: 'https://creativecommons.org/licenses/by-sa/4.0/deed.tr' },
  { title: 'Peygamber kıssaları', detail: 'TDV İslâm Ansiklopedisi kaynaklarına dayalı kısa, özgün özetler. Her okumanın kendi kaynak bağlantısı vardır. Özetler tam bir tefsir yerine geçmez.', url: 'https://islamansiklopedisi.org.tr/' },
];
export default function Sources() {
  const s = useAppStyles();
  const [message, setMessage] = useState('');
  const [fontLicense, setFontLicense] = useState<string | null>(null);
  const open = (url: string) => { void Linking.openURL(url).catch(() => setMessage('Bağlantı açılamadı. İnternet bağlantını kontrol et.')); };
  return <Page title="Kaynaklar" subtitle="Neyi, nereden okuduğunu bil.">
    {sources.map(source => <Card key={source.title}><Text style={s.heading}>{source.title}</Text><Text style={s.body}>{source.detail}</Text><Button title="Kaynağı aç ↗" secondary onPress={() => open(source.url)} /></Card>)}
    <Text style={s.heading}>Arayüz yazı tipleri</Text>
    {uiFontLicenses.map(font => <Card key={font.family}><Text style={s.label}>{font.family} · {font.purpose}</Text><Text style={s.body}>{font.license}. Yazı tipi dosyaları değiştirilmeden uygulamayla birlikte sunulur.</Text><Button secondary title={fontLicense === font.family ? 'Lisans metnini kapat' : 'Lisans metnini göster'} onPress={() => setFontLicense(fontLicense === font.family ? null : font.family)} />{fontLicense === font.family && <Text selectable style={s.small}>{font.text}</Text>}<Button secondary title="Yazı tipinin kaynağı ↗" onPress={() => open(font.source)} /></Card>)}
    <Text style={s.heading}>Kütüphane ve keşif fotoğrafları</Text>
    {libraryPhotoSources.filter(photo => photo.id !== 'ablution').map(photo => <Card key={photo.id}><Text style={s.label}>{photo.id === 'lantern' ? 'Badşahi Camii kandili' : photo.id === 'window' ? 'Taş kafesli pencere' : 'El-Kâs abdest şadırvanı'}</Text><Text style={s.body}>{photo.author} · {photo.license}. Gerçek fotoğraf küçültüldü ve JPEG olarak optimize edildi. Ekranda kadraja sığdırılır. CC BY-SA uyarlamalar aynı lisansla paylaşılır.</Text><Button title="Fotoğrafın kaynağı ↗" secondary onPress={() => open(photo.page)} /><Button title="Fotoğrafın kullanım lisansı ↗" secondary onPress={() => open(photo.licenseUrl)} /></Card>)}
    {exploreTopics.filter(photo => photo.id !== 'siyer').map(photo => <Card key={photo.id}><Text style={s.label}>{photo.title}</Text><Text style={s.body}>{photo.author} · {photo.license}. Gerçek fotoğraf; boyutu optimize edildi, ekranda kadraja sığdırılır. CC BY-SA fotoğrafların uyarlamaları aynı lisansla paylaşılır.</Text><Button title="Fotoğrafın kaynağı ↗" secondary onPress={() => open(photo.sourceUrl)} /><Button title="Fotoğrafın kullanım lisansı ↗" secondary onPress={() => open(photo.licenseUrl)} /></Card>)}
    <Text style={s.heading}>Karşılama fotoğrafları</Text>
    {welcomePhotos.map(photo => <Card key={photo.id}><Text style={s.label}>{photo.place} · {photo.location}</Text><Text style={s.body}>Fotoğraf: {photo.author} · Wikimedia Commons · {photo.license}. Gerçek mekân fotoğrafı; yapay zekâ ile üretilmedi. Dosya boyutu optimize edildi (Kâbe özgün dosyadır); ekranda kadraja sığdırılır ve okunabilirlik için renk geçişiyle gösterilir. Mescid-i Aksâ fotoğrafının yeniden boyutlandırılmış sürümü de CC BY-SA 3.0 ile paylaşılır.</Text><Button title="Fotoğrafın kaynağı ↗" secondary onPress={() => open(photo.sourceUrl)} /><Button title="Fotoğrafın kullanım lisansı ↗" secondary onPress={() => open(photo.licenseUrl)} /></Card>)}
    <Text style={s.heading}>Dinleme manzaraları</Text>{readerPhotos.map(photo => <Card key={photo.id}><Text style={s.label}>{photo.id}</Text><Text style={s.body}>{photo.author} · {photo.license}. Gerçek doğa fotoğrafı. Boyutu küçültüldü ve JPEG olarak optimize edildi; ekranda kırpılır.</Text><Button title="Fotoğrafın kaynağı ↗" secondary onPress={() => open(photo.page)} /><Button title="Fotoğrafın kullanım lisansı ↗" secondary onPress={() => open(photo.licenseUrl)} /></Card>)}
    {!!message && <Text accessibilityRole="alert" style={s.error}>{message}</Text>}
  </Page>;
}
