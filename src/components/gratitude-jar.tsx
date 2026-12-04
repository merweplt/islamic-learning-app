import { createThemedStyles, useAppTheme } from '@/hooks/use-theme';
import { AppText as Text, AppTextInput as TextInput } from '@/components/app-text';
import { Image } from 'expo-image';
import { useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { appDesign as d } from '@/constants/theme';
import { addGratitudeNote, gratitudeCategories, useGratitudeNotes, type GratitudeCategory, type GratitudeNote } from '@/hooks/use-gratitude-notes';
import { DesignIcon, Surface, useDesignStyles } from './design-ui';

const dateFormat = new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul',
});

export default function GratitudeJar({ visible, onClose, embedded = false }: { visible: boolean; onClose: () => void; embedded?: boolean }) {
  const ui = useDesignStyles();
  const styles = useScreenStyles();
  const { colors: t } = useAppTheme();
  const notes = useGratitudeNotes();
  const scroll = useRef<ScrollViewInstance>(null);
  const [notesY, setNotesY] = useState(0);
  const [draft, setDraft] = useState('');
  const [category, setCategory] = useState<GratitudeCategory>('Küçük Güzellikler');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [openedNote, setOpenedNote] = useState<GratitudeNote | null>(null);
  const jarNotes = notes.slice(0, 6);
  const canAdd = draft.trim().length > 0 && !saving;

  async function addNote() {
    if (!canAdd) return;
    setSaving(true);
    setMessage('');
    try {
      if (!await addGratitudeNote(draft, category)) return;
      setDraft('');
      setMessage('Notun kavanozuna kaydedildi.');
      Keyboard.dismiss();
      scroll.current?.scrollTo({ y: 0, animated: false });
    } catch {
      setMessage('Not kaydedilemedi. Yazın burada duruyor; tekrar deneyebilirsin.');
    } finally { setSaving(false); }
  }

  const content = (
      <SafeAreaView style={ui.screen}>
        <KeyboardAvoidingView style={ui.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={styles.header}>
            <Text style={ui.heading}>Şükür Kavanozu</Text>
            <Pressable accessibilityRole="button" accessibilityLabel={embedded ? 'Geri dön' : 'Şükür Kavanozu’nu kapat'} onPress={onClose} style={styles.close}>
              <Text style={styles.closeText}>{embedded ? 'Geri' : 'Kapat'}</Text>
            </Pressable>
          </View>
          <ScrollView ref={scroll} contentContainerStyle={ui.content} keyboardShouldPersistTaps="handled">
            <Text style={styles.intro}>Saklamak istediğin küçük bir güzellik.</Text>
            <View testID="gratitude-jar-hero" style={styles.jarHero}>
              <Text style={ui.eyebrow}>SANA AİT BİRİKİM</Text>
              <Text accessibilityRole="header" style={styles.jarHeading}>{notes.length ? `${notes.length} küçük güzellik` : 'İlk güzelliğini bırak'}</Text>
              <View testID="gratitude-jar-large" style={styles.jarIllustration}>
                <Image source={require('@/assets/images/gratitude/gratitude-jar-empty-v2.png')} style={StyleSheet.absoluteFill} contentFit="contain" accessible={false} />
                <View style={styles.jarInterior}>
                  {!notes.length ? <View style={styles.emptyJar}><DesignIcon name="leaf" color={t.secondary} size={28} /><Text style={styles.emptyJarText}>Burada senin güzel anların birikecek.</Text></View> : <View style={styles.paperGrid}>{jarNotes.map((note, index) => <Pressable key={note.id} testID={`jar-note-${note.id}`} accessibilityRole="button" accessibilityLabel={`Şükür notunu aç: ${note.text}`} onPress={() => setOpenedNote(note)} style={({ pressed }) => [styles.notePaper, { backgroundColor: [t.surfaceLow, t.surface, t.surfaceHigh][index % 3], transform: [{ rotate: index % 2 ? '3deg' : '-3deg' }] }, pressed && ui.pressed]}>
                    <Text numberOfLines={1} style={styles.paperCategory}>{note.category ?? 'Şükür'}</Text><Text numberOfLines={2} style={styles.paperText}>{note.text}</Text>
                  </Pressable>)}</View>}
                </View>
              </View>
              <Text style={styles.jarHint}>{notes.length > 6 ? 'Son 6 notun kavanozda. Tamamı aşağıda seni bekliyor.' : notes.length ? 'Bir kâğıda dokun, o güzel anı yeniden oku.' : 'Aşağıya bir not yaz ve kavanozuna bırak.'}</Text>
            </View>
            {!!openedNote && <Surface style={styles.openedPaper}><View style={ui.between}><Text style={ui.eyebrow}>{openedNote.category ?? 'Şükür notu'}</Text><Pressable accessibilityRole="button" accessibilityLabel="Açık notu kapat" onPress={() => setOpenedNote(null)} style={styles.close}><Text style={styles.closeText}>Kapat</Text></Pressable></View><Text selectable style={ui.body}>{openedNote.text}</Text><Text style={ui.small}>{dateFormat.format(new Date(openedNote.createdAt))}</Text></Surface>}
            <Pressable accessibilityRole="button" onPress={() => scroll.current?.scrollTo({ y: notesY, animated: true })} style={({ pressed }) => [styles.pastNotes, pressed && ui.pressed]}>
              <DesignIcon name="archive" size={18} /><Text style={ui.label}>Notların ({notes.length})</Text><DesignIcon name="arrow" size={16} />
            </Pressable>
            <Surface style={styles.writingCard}>
              <Text style={ui.label}>Bugün neye şükrettin?</Text>
              <Text style={ui.small}>Birlikte içilen bir çay, bir telefon, güzel bir hava…</Text>
              <TextInput accessibilityLabel="Şükür notun" placeholder="Kendi kelimelerinle yaz…" placeholderTextColor={t.textMuted}
                value={draft} editable={!saving} onChangeText={value => { setDraft(value); setMessage(''); }} multiline maxLength={1000}
                textAlignVertical="top" style={styles.input} />
              <Text style={styles.counter}>{draft.length}/1000</Text>
              <Text style={ui.small}>Bir kategori seç</Text>
              <View style={styles.categories}>{gratitudeCategories.map(value => <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: category === value }} onPress={() => setCategory(value)}
                style={({ pressed }) => [styles.category, category === value && styles.selectedCategory, pressed && ui.pressed]}>
                <Text style={[styles.categoryText, category === value && styles.selectedCategoryText]}>{value}</Text>
              </Pressable>)}</View>
              <Pressable accessibilityRole="button" accessibilityState={{ disabled: !canAdd }} disabled={!canAdd} onPress={addNote}
                style={({ pressed }) => [ui.action, !canAdd && styles.disabled, pressed && ui.pressed]}>
                <Text style={ui.actionText}>{saving ? 'Kaydediliyor…' : 'Kavanoza Bırak'}</Text><DesignIcon name="leaf" color={t.onPrimary} size={18} />
              </Pressable>
              {message !== '' && <Text accessibilityLiveRegion="polite" style={styles.message}>{message}</Text>}
            </Surface>
            <Text style={ui.small}>Notların bu cihazda saklanır. Uygulamayı silersen notların da silinir.</Text>
            <View onLayout={event => setNotesY(event.nativeEvent.layout.y)} style={ui.between}><Text style={ui.heading}>Sakladığın güzellikler</Text><Text style={ui.small}>{notes.length} not</Text></View>
            {notes.length === 0 ? <Surface><Text style={ui.body}>Henüz bir not eklemedin.</Text></Surface> :
              notes.map(note => <Surface key={note.id}><View style={ui.between}><Text style={ui.small}>{note.category ?? 'Şükür notu'}</Text></View><Text style={ui.body}>{note.text}</Text><Text style={ui.small}>{dateFormat.format(new Date(note.createdAt))}</Text></Surface>)}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
  );
  return embedded ? content : <Modal visible={visible} animationType="slide" onRequestClose={() => { if (openedNote) setOpenedNote(null); else onClose(); }}>{content}</Modal>;
}

const useScreenStyles = createThemedStyles(t => StyleSheet.create({
  header: { width: '100%', maxWidth: d.width.page, alignSelf: 'center', paddingLeft: 20, paddingRight: 8, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  close: { minHeight: 44, minWidth: 60, alignItems: 'center', justifyContent: 'center' }, closeText: { fontSize: 14, fontWeight: '500', color: t.primary },
  intro: { fontSize: 15, lineHeight: 24, color: t.textMuted, textAlign: 'center' },
  jarHero: { alignItems: 'center', gap: 4 },
  jarIllustration: { width: '100%', maxWidth: 360, aspectRatio: 1, alignSelf: 'center' },
  jarInterior: { position: 'absolute', top: '37%', bottom: '13%', left: '19%', right: '19%', justifyContent: 'flex-end' },
  paperGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignContent: 'flex-end', gap: 7 },
  notePaper: { width: '46%', minHeight: 47, borderRadius: 4, paddingHorizontal: 7, paddingVertical: 5, borderWidth: 1, borderColor: t.border + '70', boxShadow: '0px 2px 3px rgba(60,70,45,0.12)' },
  paperCategory: { fontSize: 8, lineHeight: 12, color: t.secondary },
  paperText: { fontSize: 10, lineHeight: 14, color: t.primary },
  emptyJar: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 10 },
  emptyJarText: { textAlign: 'center', fontFamily: d.type.serif, fontSize: 18, lineHeight: 25, color: t.primary },
  jarHeading: { fontFamily: d.type.serif, fontSize: 27, lineHeight: 35, fontWeight: '600', color: t.primary, textAlign: 'center' },
  jarHint: { fontSize: 12, lineHeight: 20, color: t.textMuted, textAlign: 'center' },
  openedPaper: { backgroundColor: t.surfaceLow },
  pastNotes: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: t.surfaceHigh },
  writingCard: { backgroundColor: t.surfaceLow },
  input: { minHeight: 120, borderWidth: 1, borderColor: t.surfaceHighest, borderRadius: d.radius.control, backgroundColor: t.surfaceLow, padding: 14, fontSize: 16, lineHeight: 25, color: t.text },
  categories: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  category: { minHeight: 44, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 22, backgroundColor: t.surface },
  selectedCategory: { backgroundColor: t.primary },
  categoryText: { fontSize: 12, lineHeight: 20, color: t.textMuted },
  selectedCategoryText: { color: t.onPrimary },
  counter: { color: t.textMuted, fontSize: 11, textAlign: 'right' }, disabled: { opacity: 0.4 }, message: { fontSize: 13, lineHeight: 20, color: t.primary },
}));
