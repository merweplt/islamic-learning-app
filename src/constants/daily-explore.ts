import { libraryPhotos, type LibraryItem } from './library-catalog';
export const dailyExplore: LibraryItem[] = [
  { id: 'siyer', title: 'Peygamberimizin\nHayatı', en: 'The Prophet’s\nLife', detail: 'Hayatından ilham veren örnekler.', detailEn: 'Lessons to reflect upon from his life.', href: { pathname: '/siyer', params: { bolum: 'cocukluk' } }, image: libraryPhotos.medina, icon: 'moon' },
  { id: 'quran', title: 'Kur’an-ı Kerim’i\nKeşfet', en: 'Discover\nthe Qur’an', detail: 'Oku, dinle, anlamını keşfet.', detailEn: 'Read, listen and explore its meaning.', href: '/kuran', image: libraryPhotos.quran, icon: 'book' },
  { id: 'ihlas', title: 'İhlas Suresi\nve Anlamı', en: 'Surah Ikhlas\nand Its Meaning', detail: 'Kısa bir sureyle derinleş.', detailEn: 'Reflect on a short surah.', href: { pathname: '/okuyucu', params: { sure: 112, ayet: 1 } }, image: libraryPhotos.quran, icon: 'book' },
  { id: 'kissalar', title: 'Hz. Yûsuf’un\nKıssası', en: 'The Story\nof Yusuf', detail: 'Sabır ve affetmek üzerine.', detailEn: 'Reflect on patience and forgiveness.', href: { pathname: '/kissalar', params: { bolum: 'yusuf' } }, image: libraryPhotos.mosque, icon: 'garden' },
  { id: 'dua', title: 'Dua ile\nBir Mola', en: 'Pause\nfor a Prayer', detail: 'Namaz sonrası selâm duasını öğren.', detailEn: 'Learn a prayer for peace after salah.', href: '/dualar/namaz-sonrasi-selam', image: libraryPhotos.beads, icon: 'hands' },
  { id: 'tecvid', title: 'Tecvid\nÖğreniyorum', en: 'Learning\nTajwid', detail: 'Harfleri fark et, tekrar et.', detailEn: 'Notice the letters and practise.', href: { pathname: '/tecvid', params: { bolum: 'giris' } }, image: libraryPhotos.quran, icon: 'sound' },
  { id: 'ahlak', title: 'Güzel\nAhlak', en: 'Ethics in\nDaily Life', detail: 'Küçük bir iyilikle başla.', detailEn: 'Begin with a small kindness.', href: { pathname: '/ahlak', params: { bolum: 'merhamet' } }, image: libraryPhotos.nature, icon: 'leaf' },
];
