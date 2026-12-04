import { Pressable, View } from 'react-native';
import { themes } from '@/constants/appearance';
import { useAppTheme } from '@/hooks/use-theme';
import { AppText as Text } from './app-text';
import { Card, useAppStyles } from './app-ui';

export default function ThemeSelection({ en }: { en: boolean }) {
  const s = useAppStyles();
  const { id, colors, error, selectTheme } = useAppTheme();
  return <Card>
    <Text style={s.eyebrow}>{en ? 'APPEARANCE' : 'GÖRÜNÜM'}</Text>
    <Text accessibilityRole="header" style={s.heading}>{en ? 'Theme Selection' : 'Tema Seçimi'}</Text>
    <View accessibilityRole="radiogroup" accessibilityLabel={en ? 'App theme' : 'Uygulama teması'} style={{ gap: 8 }}>
      {themes.map(theme => <Pressable key={theme.id} testID={`theme-${theme.id}`} accessibilityRole="radio" aria-checked={id === theme.id} accessibilityState={{ checked: id === theme.id }} accessibilityLabel={en ? theme.en : theme.name} onPress={() => { void selectTheme(theme.id); }} style={({ pressed }) => [{ padding: 12, minHeight: 70, borderRadius: 14, gap: 8, borderWidth: 1, borderColor: id === theme.id ? colors.primary : colors.border, backgroundColor: id === theme.id ? colors.surface : colors.surfaceLow, opacity: pressed ? 0.7 : 1 }]}>
        <View style={s.between}><Text style={[s.label, { flex: 1 }]}>{en ? theme.en : theme.name}{theme.id === 'night' ? (en ? ' (Night)' : ' (Gece)') : ''}</Text>{id === theme.id && <Text accessible={false} style={{ color: colors.primary, fontSize: 20 }}>✓</Text>}</View>
        <View accessible={false} style={{ flexDirection: 'row', gap: 6 }}>{[theme.primary, theme.background, theme.surface, theme.accent, theme.text].map((color, index) => <View key={index} style={{ width: 22, height: 15, borderRadius: 4, backgroundColor: color, borderWidth: 1, borderColor: colors.border }} />)}</View>
      </Pressable>)}
    </View>
    <Text style={s.small}>{en ? 'Applies immediately throughout the app and is saved on this device.' : 'Seçimin tüm uygulamaya hemen uygulanır ve bu cihazda saklanır.'}</Text>
    {!!error && <Text accessibilityRole="alert" style={s.error}>{en ? 'Your theme preference could not be loaded or saved. Select a theme to try again.' : error}</Text>}
  </Card>;
}
