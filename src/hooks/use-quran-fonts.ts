import { useFonts } from 'expo-font';

const fonts = {
  ComputerQuran: require('@/assets/fonts/noto-naskh-arabic/NotoNaskhArabic-Regular.ttf'),
  AmiriQuran: require('@/assets/fonts/amiri-quran/AmiriQuran-Regular.ttf'),
};

// Preload both local faces so changing style never unmounts the reader or flashes a system font.
export const useQuranFonts = () => useFonts(fonts);
