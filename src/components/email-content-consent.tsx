import { useAppTheme } from '@/hooks/use-theme';
import { AppText as Text } from '@/components/app-text';
import { Pressable, View } from 'react-native';
import { useAppStyles } from './app-ui';
export default function EmailContentConsent({ checked, disabled = false, onChange, en = false }: { checked: boolean; disabled?: boolean; onChange: (checked: boolean) => void; en?: boolean }) {
  const s = useAppStyles();
  const { colors: t } = useAppTheme();
  return <Pressable accessibilityRole="checkbox" aria-checked={checked} accessibilityLabel={en ? 'Receive content emails (optional)' : 'İçerik e-postaları almak istiyorum (isteğe bağlı)'} accessibilityState={{ checked, disabled }} disabled={disabled} onPress={() => onChange(!checked)} style={({ pressed }) => [{ minHeight: 48, flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 8 }, pressed && s.dim]}><View accessible={false} style={{ width: 24, height: 24, borderRadius: 6, borderWidth: 1, borderColor: t.accent, backgroundColor: checked ? t.primary : t.surfaceLow, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: t.onPrimary }}>{checked ? '✓' : ''}</Text></View><Text style={[s.body, { flex: 1 }]}>{en ? 'I would like to receive content and updates by email in the future. Optional; I can turn this off at any time.' : 'İleride içerik ve yenilik e-postaları almak istiyorum. İsteğe bağlıdır; istediğim zaman kapatabilirim.'}</Text></Pressable>;
}
