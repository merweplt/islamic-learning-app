import type { Href } from 'expo-router';
import type { designIcons } from '@/components/design-ui';
export const libraryPhotos = { lantern: require('@/assets/images/library/lantern.jpg'), window: require('@/assets/images/library/window.jpg'), fountain: require('@/assets/images/library/ablution.jpg'), mosque: require('@/assets/images/today/suleymaniye-sunset.jpg'), medina: require('@/assets/images/welcome/nabawi.jpg'), quran: require('@/assets/images/explore/quran.jpg'), nature: require('@/assets/images/library/ethics-courtyard-v1.jpg'), beads: require('@/assets/images/explore/beads.jpg'), kaaba: require('@/assets/images/welcome/kaaba.jpg') };
export type LibraryItem = { id: string; title: string; en: string; short?: string; shortEn?: string; detail?: string; detailEn?: string; href: Href; image?: number; icon: keyof typeof designIcons };
export const beginners: LibraryItem[] = [
  { id: 'giris', title: 'İslam’a\nİlk Adım', en: 'First Steps\nin Islam', detail: 'Temel konularla başla.', detailEn: 'Start with the basics.', href: { pathname: '/ogren/[id]', params: { id: 'giris' } }, image: libraryPhotos.window, icon: 'book' },
  { id: 'namaz', title: 'Namaz\nÖğrenmek', en: 'Learning\nto Pray', detail: 'Adım adım rehber.', detailEn: 'A step-by-step guide.', href: { pathname: '/ogren/[id]', params: { id: 'namaz' } }, image: libraryPhotos.mosque, icon: 'moon' },
  { id: 'abdest', title: 'Abdest ve\nTemizlik', en: 'Wudu and\nCleanliness', detail: 'İlk adımları öğren.', detailEn: 'Learn the first steps.', href: { pathname: '/ogren/[id]', params: { id: 'abdest' } }, image: libraryPhotos.fountain, icon: 'water' },
];
export const featured: LibraryItem[] = [
  { id: 'quran', title: 'Kur’an-ı Kerim', en: 'The Qur’an', detail: 'Oku, dinle, anlamını keşfet.', detailEn: 'Read, listen, explore its meaning.', href: '/kuran', image: require('@/assets/images/library/quran-rehal-v1.png'), icon: 'book' },
  { id: 'kissalar', title: 'Peygamber Kıssaları', en: 'Stories of the Prophets', detail: 'İlham veren hayatlar.', detailEn: 'Lives to reflect upon.', href: '/kissalar', image: libraryPhotos.medina, icon: 'garden' },
  { id: 'dualar', title: 'Dualar ve Zikirler', en: 'Prayers and Dhikr', detail: 'Günlük hayatın rehberi.', detailEn: 'A companion for daily life.', href: '/dualar', image: libraryPhotos.beads, icon: 'beads' },
];
const recommendationPhotos = {
  reading: require('@/assets/images/library/recommendations/reading-v1.jpg'),
  patience: require('@/assets/images/library/recommendations/patience-v1.jpg'),
  prayers: require('@/assets/images/library/recommendations/prayers-v1.jpg'),
};
export const recommendations: LibraryItem[] = [
  { id: 'ihlas', title: 'İhlas Suresi\nve Anlamı', en: 'Surah Ikhlas\nand Its Meaning', href: { pathname: '/okuyucu', params: { sure: 112, ayet: 1 } }, image: recommendationPhotos.reading, icon: 'book' },
  { id: 'sabir', title: 'Sabır\nÜzerine', en: 'A Moment\nfor Patience', href: { pathname: '/ahlak', params: { bolum: 'sabir' } }, image: recommendationPhotos.patience, icon: 'leaf' },
  { id: 'gunluk-dualar', title: 'Günlük\nDualar', en: 'Daily\nPrayers', href: '/dualar', image: recommendationPhotos.prayers, icon: 'hands' },
];
export const libraryCategories: LibraryItem[] = [
  { ...featured[0], short: 'Kur’an', shortEn: 'Qur’an' },
  { id: 'siyer', title: 'Siyer · Peygamberimizin Hayatı', en: 'The Prophet’s Life', short: 'Peygamberimiz', shortEn: 'Our Prophet', href: '/siyer', icon: 'moon' },
  { ...beginners[0], id: 'inanc', title: 'İnanç', en: 'Faith', short: 'İnanç', shortEn: 'Faith', href: { pathname: '/ogren/[id]', params: { id: 'inanc' } } },
  { ...beginners[1], id: 'ibadet', title: 'İbadet', en: 'Worship', short: 'İbadet', shortEn: 'Worship', href: { pathname: '/ogren/[id]', params: { id: 'ibadet' } } },
  { id: 'ahlak', title: 'İslam Ahlakı', en: 'Islamic Ethics', short: 'Ahlak', shortEn: 'Ethics', href: '/ahlak', icon: 'leaf' },
  { id: 'aile', title: 'Aile ve Toplum', en: 'Family and Society', short: 'Aile ve Toplum', shortEn: 'Family', href: { pathname: '/ogren/[id]', params: { id: 'aile' } }, icon: 'heart' },
  { ...featured[2], short: 'Dua ve Zikir', shortEn: 'Prayer & Dhikr' },
  { id: 'tarih', title: 'İslam Tarihi', en: 'Islamic History', short: 'İslam Tarihi', shortEn: 'History', href: { pathname: '/ogren/[id]', params: { id: 'tarih' } }, icon: 'archive' },
  { id: 'elifba', title: 'Elif Bâ', en: 'Arabic Alphabet', href: '/elifba', icon: 'book' },
  { id: 'tecvid', title: 'Tecvid', en: 'Tajwid', href: '/tecvid', icon: 'sound' },
  { id: 'isimler', title: 'Allah’ın 99 İsmi', en: 'The 99 Names of Allah', href: '/isimler', icon: 'sun' },
  { id: 'hadis', title: 'Hadisler', en: 'Hadith', href: { pathname: '/ogren/[id]', params: { id: 'hadis' } }, icon: 'archive' },
  { ...beginners[2], title: 'Abdest ve Temizlik', en: 'Wudu and Cleanliness' },
];
