# 🕌 Islamic Learning App

İslam'ı adım adım öğrenmek isteyenler için geliştirilmiş, **Expo / React Native** tabanlı bir mobil öğrenme uygulaması. Kur'an okuma ve dinleme, namaz vakitleri, kıble, dualar, siyer ve kişisel bir öğrenme yolculuğunu tek bir uygulamada birleştirir. iOS, Android ve web'de çalışır.

<p align="center">
  <img src="docs/screenshots/today.png" width="200" alt="Bugün ekranı" />
  <img src="docs/screenshots/library.png" width="200" alt="Kütüphane" />
  <img src="docs/screenshots/quran-reader.png" width="200" alt="Kur'an okuyucu" />
</p>
<p align="center">
  <img src="docs/screenshots/devotions.png" width="200" alt="Dualar ve Zikirler" />
  <img src="docs/screenshots/journey.png" width="200" alt="Yolculuğum" />
  <img src="docs/screenshots/siyer.png" width="200" alt="Siyer-i Nebî" />
</p>

## ✨ Özellikler

**📖 Kur'an**
- 114 sure: Arapça metin, Diyanet Türkçe meali ve İngilizce çeviri
- 604 sayfalık Mushaf düzeninde kitap okuyucu: Arapça, meal veya birlikte görünüm
- Ayet ayet sesli dinleme, kâri seçimi, tekrar ve hız ayarı, kaldığın yerden devam
- İki Arapça yazı stili (Noto Naskh Arabic / Amiri Quran) ve manzaralı tam ekran okuma modu

**🕰 Günlük ibadet**
- Şehre göre namaz vakitleri ve sonraki vakte geri sayım (doğrulanmış API yanıtlarıyla)
- Cihaz pusulasıyla kıble yönü (konum saklanmaz)
- İsteğe bağlı günlük tefekkür hatırlatması

**📚 Öğrenme içeriği**
- Dualar ve zikirler: kategoriler, anlamlar, ezber modu ve zikir sayacı
- Siyer-i Nebî: 16 kronolojik bölüm, dönem filtreleri ve okuma ilerlemesi
- Peygamber kıssaları, Elif-Bâ ve tecvid dersleri, Esmâ-ül Hüsnâ
- Yeni başlayanlar için İslam'a ilk adım, namaz ve abdest rehberleri

**🌱 Kişisel yolculuk**
- Favoriler, tefekkür defteri, şükür kavanozu ve aylık ilerleme özeti
- İsteğe bağlı e-posta hesabı. Hesap açmadan da tüm uygulama kullanılabilir.
- Türkçe / İngilizce arayüz, açık ve koyu tema, hareket azaltma desteği

**📊 Gizlilik odaklı analitik (pilot)**
- Yalnızca kullanıcı onayıyla çalışan ve her an geri alınabilen (opt-in) kullanım analitiği
- Supabase Edge Function ile veri alımı, RLS ile korunan özel şema
- Sonuçlar için ayrı bir web paneli (`analytics-dashboard/`)

## 🛠 Teknolojiler

| Alan | Teknoloji |
|---|---|
| Mobil / Web | Expo SDK 58, React Native 0.88, React 19, Expo Router (dosya tabanlı yönlendirme) |
| Dil | TypeScript |
| Backend | Supabase: Auth, PostgreSQL, Edge Functions, Row Level Security |
| Yerel depolama | AsyncStorage, Expo SecureStore |
| Cihaz API'leri | expo-audio, expo-location, expo-notifications, expo-image-picker |
| Harici API'ler | Al Quran Cloud, AlAdhan (namaz vakitleri) |
| Test | Node.js test runner (81 test) |

## 📁 Proje Yapısı

```
islamic-learning-app/
├── src/
│   ├── app/                # Ekranlar (Expo Router): sekmeler, okuyucu, dualar, siyer...
│   ├── components/         # Yeniden kullanılabilir arayüz bileşenleri
│   ├── hooks/              # Ses, vakitler, tema, oturum gibi özel hook'lar
│   ├── services/           # Kur'an, namaz vakitleri, yerel kayıt, analitik servisleri
│   ├── constants/          # İçerik verileri ve tema
│   └── types/
├── supabase/
│   ├── migrations/         # Veritabanı şeması (hesaplar, analitik)
│   └── functions/          # analytics-ingest Edge Function
├── analytics-dashboard/    # Analitik raporlama paneli (HTML/JS/SQL)
├── scripts/                # Testler ve yardımcı betikler
└── assets/                 # Görseller, fontlar
```

## 🚀 Kurulum

Gerekenler: Node.js 20+ ve npm.

```bash
git clone https://github.com/merweplt/islamic-learning-app.git
cd islamic-learning-app
npm install
npx expo start
```

Açılan menüden Android emülatörü, iOS simülatörü, Expo Go veya web (`w`) seçilebilir.

**İsteğe bağlı hesap ve analitik özellikleri** için `.env.example` dosyasını `.env` olarak kopyalayıp kendi Supabase projenizin adresini ve publishable anahtarını girin. Bu değerler olmadan uygulama yerel modda tam çalışır.

### Testler ve kontroller

```bash
npm test            # 81 birim testi
npx tsc --noEmit    # tip kontrolü
npm run lint        # ESLint
```

## 📜 İçerik Kaynakları ve Lisanslar

- **Kur'an metni:** Tanzil Project (CC BY 3.0), Al Quran Cloud üzerinden değiştirilmeden gösterilir. Meal: Diyanet İşleri Başkanlığı.
- **Siyer metinleri:** Vikipedi katkıcılarının açık metinlerinden uyarlanmıştır (CC BY-SA 4.0). Bölüm bazında kaynak sürümü `docs/siyer-source-manifest.json` dosyasındadır.
- **Fotoğraflar:** Wikimedia Commons (CC0, CC BY, CC BY-SA). Fotoğrafçılar ve lisanslar uygulamadaki **Kaynaklar** ekranında listelenir.
- **Fontlar:** Noto Naskh Arabic ve Amiri Quran (SIL Open Font License). Lisans dosyaları `assets/fonts/` altındadır.
- Dua ve zikirlerin kısa Türkçe anlamları editoryal aktarımdır, uzman onayı taşımaz. Bu durum uygulama içinde de belirtilir.

Kaynak kodu [MIT Lisansı](LICENSE) ile sunulmaktadır.
