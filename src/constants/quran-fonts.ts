export type QuranWritingStyle = 'computer' | 'classic';

export const quranFontStyles = {
  computer: {
    title: 'Bilgisayar Hattı', description: 'Kolay Okuma', family: 'ComputerQuran',
    // Noto Naskh Arabic 2.021: UPM 1000; Win ascent/descent 1405/634.
    lineHeight: 2.15, readerScale: 1.1, bookScale: 1,
  },
  classic: {
    title: 'Klasik Mushaf Hattı', description: 'Geleneksel Görünüm', family: 'AmiriQuran',
    // Amiri Quran 1.003: UPM 1000; Win ascent/descent 1864/910.
    lineHeight: 2.8, readerScale: 1.2, bookScale: 1.05,
  },
} as const;

export const getQuranFont = (style?: QuranWritingStyle) => quranFontStyles[style ?? 'computer'];
