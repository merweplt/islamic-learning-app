import { designImages } from './design-images';

// Stitch sample content, not a record of the user's progress.
export const stories = [
  { id: 'yusuf', title: 'Hz. Yusuf — Sabır, Kuyu ve Affetmek', category: 'Sabır & Sebat', tag: 'Sabır & İffet', time: '12 Bölüm', activity: '3 Bulmaca • 1 Kıssa Kartı', description: 'Karanlık bir kuyunun sükûnetinden Mısır’ın adalet kürsüsüne uzanan derin bir sabır, sadakat ve affetme yolculuğu.', image: designImages.stories[0] },
  { id: 'musa', title: 'Hz. Musa: Tur Dağı ve Asa', category: 'Cesaret & Tevekkül', tag: 'Cesaret & Tevekkül', time: '14 dk', activity: '2 İnteraktif Eşleştirme', description: 'Turanın ardındaki nida, asanın hikmeti ve Firavun karşısındaki sarsılmaz tevekkül duruşu.', image: designImages.stories[1] },
  { id: 'ibrahim', title: 'Hz. İbrahim: Hakikatin Peşinde', category: 'Teslimiyet', tag: 'Teslimiyet & Arayış', time: '18 dk', activity: 'Tefekkür Soru Kartı', description: 'Yıldızları, ayı ve güneşi sorgulayan kalp; ateşin gül bahçesine dönüştüğü o mutlak teslimiyet.', image: designImages.stories[2] },
  { id: 'nuh', title: 'Hz. Nuh: Asırları Aşan Azim', category: 'Sabır & Sebat', tag: 'Sabır ve Sebat', time: '11 dk', activity: 'Tefekkür Zaman Çizelgesi', description: 'Karada inşa edilen gemi, alaylara karşı gösterilen çelik gibi bir sebat ve kurtuluş çağrısı.', image: designImages.stories[3] },
  { id: 'kehf', title: 'Ashab-ı Kehf: Mağaranın Muhafızları', category: 'Cesaret & Tevekkül', tag: 'İnanç & Korunma', time: '16 dk', activity: '3 Boyutlu İbret Alanı', description: 'Zulümden mağaraya sığınan yiğitler ve yüzyıllar boyunca zamanın ötesinde korunan bir inanç.', image: designImages.stories[4] },
] as const;

export const gardenPlants = [
  { id: 'yusuf', title: 'Hilm ve Sabır', source: 'Hz. Yûsuf (a.s.)', description: 'Hz. Yûsuf kıssasındaki af ve sükûnet dersinin bahçedeki izi.', notes: '7 Tefekkür Notu', image: designImages.garden[1], locked: false },
  { id: 'musa', title: 'Cesaret & Tevekkül', source: 'Hz. Mûsâ (a.s.)', description: 'Cesaret ve tevekkül ile kök salan bir tefekkür fidanı.', notes: '5 Tefekkür Notu', image: designImages.garden[2], locked: false },
  { id: 'kehf', title: 'Sadakat ve İhlas', source: 'Ashâb-ı Kehf', description: 'İnancı korumanın ve sadakatin bahçedeki izi.', notes: '3 Tefekkür Notu', image: designImages.garden[3], locked: false },
  { id: 'ibrahim', title: 'Teslimiyet Fidanı', source: 'Hz. İbrâhîm (a.s.)', description: 'Bu fidanın yolculuğu henüz tamamlanmadı.', notes: 'Sırada bekliyor', locked: true },
] as const;

export const archiveCards = [
  { id: 'sabir', title: 'Sabır ve Hilm Kartı', badge: 'Ayet-i Kerime & Ahlak', source: 'Yûsuf Suresi 92. Âyet', quote: '“Bugün size kınama yoktur...”', description: 'Kardeşlerinin mahcubiyetine karşı gösterilen asil hilm, intikam yerine bağışlamanın huzurunu fısıldar.', seed: 'Sabır Tohumu', date: '3 gün önce', categories: ['Ayetler', 'Kıssa Kartları'], image: designImages.archive[0] },
  { id: 'tevekkul', title: 'Tevekkül ve Metanet', badge: 'Kıssa & Tefekkür', source: 'Taif Duası ve Gönül Genişliği', quote: '“Yeter ki Senin gazabına uğramayayım; gerisine aldırmam.”', description: 'Zorluk anında yönünü yalnız rıza-i ilahiye çevirmenin nihai sığınağı.', seed: 'Teslimiyet Bağı', date: '1 hafta önce', categories: ['Kıssa Kartları', 'Değerler'], image: designImages.archive[1] },
  { id: 'sukur', title: 'Şükrün Artışı', badge: 'Ayet-i Kerime', source: 'İbrahim Suresi 7. Âyet', quote: '“Andolsun, eğer şükrederseniz elbette size (nimetimi) artırırım...”', description: 'Nimetin farkında olmak, kalpteki bereketi çoğaltan anahtardır.', seed: 'Bereket Kapısı', date: '2 hafta önce', categories: ['Ayetler', 'Değerler'], image: designImages.archive[2] },
  { id: 'adalet', title: 'Adalet ve Merhamet', badge: 'Sosyal Ahlak', source: 'Hucurat Suresi & Kardeşlik Hukuku', quote: '', description: 'Zandan sakınmak, gıybetten uzak durmak ve kardeşler arasını adaletle ıslah etmek: Toplumun kalbini diri tutan ahlaki sütunlar.', seed: 'Hakkaniyet Ölçüsü', date: '3 hafta önce', categories: ['Ayetler', 'Değerler'], image: designImages.archive[3] },
];
