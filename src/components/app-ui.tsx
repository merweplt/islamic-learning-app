import { createThemedStyles, useAppTheme } from '@/hooks/use-theme';
import { AppText as Text, AppTextInput as TextInput } from '@/components/app-text';
import { type ReactNode, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle, type TextInputProps } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { appDesign as d } from '@/constants/theme';
import { addJournalEntry, learningStore, useLearning } from '@/hooks/use-learning';
import { DesignIcon } from './design-ui';
import { useTodayCopy } from '@/hooks/use-today-copy';

export function goBack() { if (router.canGoBack()) router.back(); else router.replace('/'); }
export function PageHeader({ title, subtitle, back = true }: { title: string; subtitle?: string; back?: boolean }) {
  const s = useAppStyles();
  const { language } = useTodayCopy();
  return <View style={s.pageHeader}>
    {back && <Pressable accessibilityRole="button" accessibilityLabel={language === 'en' ? 'Go back' : 'Geri dön'} onPress={goBack} style={({ pressed }) => [s.iconButton, pressed && s.dim]}><Text accessible={false} style={s.back}>{'\u2039'}</Text></Pressable>}
    <View style={s.stack}><Text accessibilityRole="header" style={s.title}>{title}</Text>{!!subtitle && <Text style={s.body}>{subtitle}</Text>}</View>
  </View>;
}
export function Page({ title, subtitle, children, back = true }: { title: string; subtitle?: string; children: ReactNode; back?: boolean; plain?: boolean }) {
  const s = useAppStyles();
  return <SafeAreaView style={s.screen} edges={['top', 'bottom', 'left', 'right']}><KeyboardAvoidingView style={s.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><ScrollView keyboardShouldPersistTaps="handled" contentInsetAdjustmentBehavior="automatic" contentContainerStyle={s.page}>
    <PageHeader title={title} subtitle={subtitle} back={back} />{children}
  </ScrollView></KeyboardAvoidingView></SafeAreaView>;
}
export function SearchField(props: TextInputProps) {
  const s = useAppStyles();
  const { colors: t } = useAppTheme();
  return <View style={s.search}><DesignIcon name="search" size={20} /><TextInput placeholderTextColor={t.textMuted} autoCorrect={false} {...props} style={[s.searchInput, props.style]} /></View>;
}
export function FilterTabs({ options, selected, onSelect }: { options: readonly { id: string; label: string }[]; selected: string; onSelect: (id: string) => void }) {
  const s = useAppStyles();
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>{options.map(option => <Pressable key={option.id} accessibilityRole="button" accessibilityState={{ selected: selected === option.id }} onPress={() => onSelect(option.id)} style={({ pressed }) => [s.chip, selected === option.id && s.chipActive, pressed && s.dim]}><Text style={s.small}>{option.label}</Text></Pressable>)}</ScrollView>;
}
export function ProgressBar({ value, total, label }: { value: number; total: number; label: string }) {
  const s = useAppStyles();
  const progress = Math.max(0, Math.min(1, total > 0 ? value / total : 0));
  return <View accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: total, now: value }} style={s.progressTrack}><View style={[s.progressFill, { width: `${progress * 100}%` }]} /></View>;
}
export function SectionHeader({ title, detail }: { title: string; detail?: string }) {
  const s = useAppStyles();
  return <View style={s.stack}><Text accessibilityRole="header" style={s.heading}>{title}</Text>{!!detail && <Text style={s.small}>{detail}</Text>}</View>;
}
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const s = useAppStyles(); return <View style={[s.card, style]}>{children}</View>; }
export function Button({ title, onPress, secondary = false, disabled = false }: { title: string; onPress: () => void; secondary?: boolean; disabled?: boolean }) {
  const s = useAppStyles(); return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [s.button, secondary && s.secondary, (pressed || disabled) && s.dim]}><Text style={[s.buttonText, secondary && s.secondaryText]}>{title}</Text></Pressable>; }
export function RowLink({ title, detail, onPress, icon = 'arrow' }: { title: string; detail?: string; onPress: () => void; icon?: Parameters<typeof DesignIcon>[0]['name'] }) {
  const s = useAppStyles(); return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.rowLink, pressed && s.dim]}><View style={s.flex}><Text style={s.label}>{title}</Text>{!!detail && <Text style={s.small}>{detail}</Text>}</View><DesignIcon name={icon} size={20} /></Pressable>; }
export function Empty({ title, detail }: { title: string; detail: string }) {
  const s = useAppStyles(); return <Card><Text style={s.heading}>{title}</Text><Text style={s.body}>{detail}</Text></Card>; }
export function StorageStatus() {
  const s = useAppStyles();
  const { colors: t } = useAppTheme(); const { ready, error } = useLearning(); const { language } = useTodayCopy(); const en = language === 'en'; return !ready ? <ActivityIndicator color={t.primary} accessibilityLabel={en ? 'Loading records' : 'Kayıtlar yükleniyor'} /> : error ? <Card><Text accessibilityRole="alert" style={s.error}>{error}</Text><Button title={en ? 'Reload records' : 'Kayıtları yeniden yükle'} onPress={() => void learningStore.load()} secondary /></Card> : null; }
export function JournalComposer({ context }: { context: string }) {
  const s = useAppStyles();
  const { colors: t } = useAppTheme();
  const { language } = useTodayCopy(); const en = language === 'en';
  const [draft, setDraft] = useState(''); const [busy, setBusy] = useState(false); const [message, setMessage] = useState('');
  return <Card><Text style={s.heading}>{en ? 'A moment to reflect' : 'Bir düşünce bırak'}</Text><TextInput multiline accessibilityLabel={en ? "Reflection note" : "Tefekkür notun"} placeholder={en ? "What stayed with you?" : "Aklında ne kaldı?"} placeholderTextColor={t.textMuted} value={draft} onChangeText={setDraft} maxLength={2000} style={[s.input, { minHeight: 100, textAlignVertical: 'top' }]} />
    <Button title={busy ? (en ? 'Saving…' : 'Kaydediliyor…') : (en ? 'Save to my journal' : 'Defterime kaydet')} disabled={busy || !draft.trim()} onPress={() => { setBusy(true); setMessage(''); void addJournalEntry(draft, context).then(() => { setDraft(''); setMessage(en ? 'Your note was saved to your journal.' : 'Notun tefekkür defterine kaydedildi.'); }).catch(() => setMessage(en ? 'Could not save. Your draft is preserved; try again.' : 'Not kaydedilemedi. Yazın korunuyor; yeniden dene.')).finally(() => setBusy(false)); }} />{!!message && <Text accessibilityLiveRegion="polite" style={s.small}>{message}</Text>}
  </Card>;
}
export const useAppStyles = createThemedStyles(t => StyleSheet.create({
  screen: { flex: 1, backgroundColor: t.background }, flex: { flex: 1 }, page: { width: '100%', maxWidth: d.width.page, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 32, gap: 20 },
  pageHeader: { gap: 20, paddingBottom: 4 },
  iconButton: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: t.surface, borderRadius: 22 }, back: { fontSize: 30, lineHeight: 34, color: t.primary },
  title: { ...d.type.title, fontFamily: d.type.serif, color: t.text, fontWeight: '600', letterSpacing: -0.5 }, heading: { ...d.type.heading, fontFamily: d.type.serif, color: t.text, fontWeight: '600', letterSpacing: -0.2 }, label: { fontSize: 16, lineHeight: 24, color: t.text, fontWeight: '600' },
  body: { fontSize: 15, lineHeight: 25, color: t.textMuted }, small: { fontSize: 12, lineHeight: 20, color: t.textMuted }, eyebrow: { fontSize: 10, lineHeight: 16, letterSpacing: 1.6, color: t.secondary, fontWeight: '600' },
  card: { borderRadius: d.radius.card, padding: 18, gap: 14, backgroundColor: t.surfaceLow, borderWidth: 1, borderColor: t.border },
  stack: { gap: 8 }, row: { flexDirection: 'row', alignItems: 'center', gap: 12 }, between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }, wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  rowLink: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderColor: t.border },
  button: { minHeight: 52, backgroundColor: t.primary, paddingHorizontal: 20, paddingVertical: 14, borderRadius: d.radius.control, alignItems: 'center', justifyContent: 'center' }, buttonText: { color: t.onPrimary, fontSize: 14, lineHeight: 22, fontWeight: '600' }, secondary: { backgroundColor: t.surface }, secondaryText: { color: t.primary }, dim: { opacity: 0.5 },
  input: { borderWidth: 1, borderColor: t.border, backgroundColor: t.surfaceLow, padding: 16, borderRadius: 16, minHeight: 50, color: t.text, fontSize: 15, lineHeight: 24 }, error: { color: t.error, fontSize: 13, lineHeight: 22 }, divider: { height: 1, backgroundColor: t.border },
  search: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, borderWidth: 1, borderColor: t.border, borderRadius: d.radius.control, backgroundColor: t.surfaceLow }, searchInput: { flex: 1, minWidth: 0, minHeight: 50, color: t.text, fontSize: 15, lineHeight: 24, paddingVertical: 12 },
  progressTrack: { height: 5, borderRadius: 3, backgroundColor: t.border, overflow: 'hidden' }, progressFill: { height: '100%', borderRadius: 3, backgroundColor: t.primary },
  chip: { minHeight: 44, borderRadius: d.radius.control, backgroundColor: t.surface, paddingHorizontal: 14, paddingVertical: 11, alignItems: 'center', justifyContent: 'center' }, chipActive: { backgroundColor: t.primaryLight, borderWidth: 1, borderColor: t.accent },
}));
