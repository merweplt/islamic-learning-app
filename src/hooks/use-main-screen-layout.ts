import { Platform, useWindowDimensions, type ViewStyle } from 'react-native';

// Phones use all available width. Only wide web windows get a centered column.
export function useMainScreenLayout(): ViewStyle {
  const { width } = useWindowDimensions();
  return { width: '100%', alignSelf: 'center', ...(Platform.OS === 'web' && width >= 768 ? { maxWidth: 720 } : {}) };
}
