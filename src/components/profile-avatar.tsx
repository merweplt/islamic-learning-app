import { createThemedStyles, useAppTheme } from '@/hooks/use-theme';
import { AppText as Text } from '@/components/app-text';
import { useState } from 'react';
import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import type { LocalProfile } from '@/hooks/use-local-profile';
import { DesignIcon } from './design-ui';
export default function ProfileAvatar({ profile, size = 44 }: { profile: LocalProfile | null; size?: number }) {
  const styles = useScreenStyles();
  const { colors: t } = useAppTheme();
  const [failed, setFailed] = useState<string | null>(null);
  const initials = profile?.name.trim().split(/\s+/).slice(0, 2).map(word => Array.from(word)[0]).join('').toLocaleUpperCase('tr');
  return <View accessible={false} style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>{profile?.photoUri && failed !== profile.photoUri ? <Image source={profile.photoUri} contentFit="cover" style={StyleSheet.absoluteFill} accessible={false} onError={() => setFailed(profile.photoUri || null)} /> : initials ? <Text style={{ fontSize: size * 0.32, color: t.text, fontWeight: '600' }}>{initials}</Text> : <DesignIcon name="person" size={size * 0.44} color={t.text} />}</View>;
}
const useScreenStyles = createThemedStyles(t => StyleSheet.create({ avatar: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: t.surface, borderWidth: 1, borderColor: t.border } }));
