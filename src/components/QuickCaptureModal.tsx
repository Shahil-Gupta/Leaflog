import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CharacterRole } from '../types/models';
import { JournalRepo } from '../db/repositories';
import { lookupWordDefinition } from '../services/dictionaryService';
import { useTheme } from '../theme/ThemeContext';

export type CaptureKind = 'QUOTE' | 'THOUGHT' | 'WORD' | 'CHARACTER';

interface Props {
  visible: boolean;
  kind: CaptureKind;
  bookId: string;
  defaultPage?: number;
  onClose: () => void;
  onSaved: () => void;
}

export function QuickCaptureModal({
  visible,
  kind,
  bookId,
  defaultPage,
  onClose,
  onSaved,
}: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [text, setText] = useState('');
  const [pageNumber, setPageNumber] = useState('');
  const [title, setTitle] = useState('');
  const [photoPath, setPhotoPath] = useState<string | undefined>();

  // Word
  const [word, setWord] = useState('');
  const [definition, setDefinition] = useState('');
  const [phonetic, setPhonetic] = useState<string | undefined>();
  const [partOfSpeech, setPartOfSpeech] = useState<string | undefined>();
  const [lookingUp, setLookingUp] = useState(false);

  // Character
  const [charName, setCharName] = useState('');
  const [charRole, setCharRole] = useState<CharacterRole>('PROTAGONIST');
  const [charNotes, setCharNotes] = useState('');
  const lookupAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!visible) {
      lookupAbortRef.current?.abort();
      lookupAbortRef.current = null;
      setLookingUp(false);
      return;
    }
    setText('');
    setPageNumber(defaultPage ? String(defaultPage) : '');
    setTitle('');
    setPhotoPath(undefined);
    setWord('');
    setDefinition('');
    setPhonetic(undefined);
    setPartOfSpeech(undefined);
    setCharName('');
    setCharRole('PROTAGONIST');
    setCharNotes('');
  }, [visible, kind, defaultPage]);

  useEffect(() => {
    return () => {
      lookupAbortRef.current?.abort();
    };
  }, []);

  const handleDictionaryLookup = async () => {
    if (!word.trim()) return;
    Keyboard.dismiss();
    lookupAbortRef.current?.abort();
    const controller = new AbortController();
    lookupAbortRef.current = controller;
    setLookingUp(true);
    try {
      const res = await lookupWordDefinition(word, controller.signal);
      if (controller.signal.aborted) return;
      if (res) {
        setDefinition(res.definition);
        setPhonetic(res.phonetic);
        setPartOfSpeech(res.partOfSpeech);
      } else {
        Alert.alert('Not Found', 'Could not find a definition online (or request timed out). You can type one manually.');
      }
    } finally {
      if (!controller.signal.aborted) {
        setLookingUp(false);
      }
    }
  };

  const pickQuotePhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
    });
    if (!res.canceled && res.assets[0]?.uri) {
      setPhotoPath(res.assets[0].uri);
    }
  };

  const handleSave = async () => {
    try {
      if (kind === 'QUOTE') {
        if (!text.trim()) return Alert.alert('Quote required', 'Enter quote text.');
        await JournalRepo.addQuote({
          bookId,
          text: text.trim(),
          pageNumber: pageNumber.trim() || undefined,
          title: title.trim() || undefined,
          localPhotoPath: photoPath,
        });
      } else if (kind === 'THOUGHT') {
        if (!text.trim()) return Alert.alert('Thought required', 'Enter your thought.');
        await JournalRepo.addThought({
          bookId,
          text: text.trim(),
          pageNumber: pageNumber.trim() || undefined,
          title: title.trim() || undefined,
        });
      } else if (kind === 'WORD') {
        if (!word.trim() || !definition.trim()) {
          return Alert.alert('Required', 'Enter both word and definition.');
        }
        await JournalRepo.addDefinition({
          bookId,
          word: word.trim(),
          definition: definition.trim(),
          phonetic,
          partOfSpeech,
        });
      } else {
        if (!charName.trim()) return Alert.alert('Name required', 'Enter character name.');
        await JournalRepo.addCharacter({
          bookId,
          name: charName.trim(),
          role: charRole,
          notes: charNotes.trim() || undefined,
        });
      }
      onSaved();
      onClose();
    } catch (e: any) {
      Alert.alert('Save Failed', e?.message || 'Could not save entry.');
    }
  };

  const titleLabel =
    kind === 'QUOTE'
      ? 'Save Quote'
      : kind === 'THOUGHT'
        ? 'Save Thought'
        : kind === 'WORD'
          ? 'Save Word'
          : 'Add Character';

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.backdrop}>
          <View
            style={[
              styles.sheet,
              {
                backgroundColor: colors.surfaceElevated,
                paddingBottom: Math.max(28, insets.bottom + 18),
              },
            ]}
          >
            <ScrollView
              bounces={false}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
          <View style={styles.header}>
            <Text style={[styles.headerTitle, { color: colors.text }]}>{titleLabel}</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={24} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {(kind === 'QUOTE' || kind === 'THOUGHT') && (
            <View style={styles.form}>
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder="Optional heading / chapter..."
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }]}
              />
              <TextInput
                value={text}
                onChangeText={setText}
                placeholder={kind === 'QUOTE' ? 'Type or paste quote...' : 'Write your reading thought...'}
                placeholderTextColor={colors.textMuted}
                multiline
                numberOfLines={4}
                style={[
                  styles.input,
                  {
                    height: 110,
                    textAlignVertical: 'top',
                    color: colors.text,
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              />
              <TextInput
                value={pageNumber}
                onChangeText={setPageNumber}
                keyboardType="number-pad"
                placeholder="Page number"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }]}
              />
              {kind === 'QUOTE' && (
                <View style={styles.photoRow}>
                  <TouchableOpacity
                    onPress={pickQuotePhoto}
                    style={[styles.photoBtn, { borderColor: colors.border, backgroundColor: colors.surface }]}
                  >
                    <Ionicons name="image-outline" size={18} color={colors.primary} />
                    <Text style={{ color: colors.text, fontSize: 13 }}>
                      {photoPath ? 'Change Page Photo' : 'Attach Page Photo'}
                    </Text>
                  </TouchableOpacity>
                  {photoPath && <Image source={{ uri: photoPath }} style={styles.thumb} />}
                </View>
              )}
            </View>
          )}

          {kind === 'WORD' && (
            <View style={styles.form}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TextInput
                  value={word}
                  onChangeText={setWord}
                  placeholder="Enter word..."
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="none"
                  returnKeyType="search"
                  onSubmitEditing={handleDictionaryLookup}
                  style={[
                    styles.input,
                    { flex: 1, color: colors.text, backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                />
                <TouchableOpacity
                  onPress={handleDictionaryLookup}
                  style={[styles.lookupBtn, { backgroundColor: colors.primary }]}
                >
                  {lookingUp ? (
                    <ActivityIndicator color="#FFF" size="small" />
                  ) : (
                    <Text style={{ color: '#FFF', fontWeight: '700' }}>Lookup</Text>
                  )}
                </TouchableOpacity>
              </View>
              {(phonetic || partOfSpeech) && (
                <Text style={{ color: colors.primary, fontSize: 12 }}>
                  {[partOfSpeech, phonetic].filter(Boolean).join(' • ')}
                </Text>
              )}
              <TextInput
                value={definition}
                onChangeText={setDefinition}
                placeholder="Definition..."
                placeholderTextColor={colors.textMuted}
                multiline
                numberOfLines={3}
                style={[
                  styles.input,
                  {
                    height: 96,
                    textAlignVertical: 'top',
                    color: colors.text,
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              />
            </View>
          )}

          {kind === 'CHARACTER' && (
            <View style={styles.form}>
              <TextInput
                value={charName}
                onChangeText={setCharName}
                placeholder="Character name *"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }]}
              />
              <View style={styles.roleRow}>
                {(['PROTAGONIST', 'ANTAGONIST', 'SUPPORTING', 'OTHER'] as CharacterRole[]).map(
                  (role) => {
                    const active = charRole === role;
                    return (
                      <TouchableOpacity
                        key={role}
                        onPress={() => setCharRole(role)}
                        style={[
                          styles.roleChip,
                          {
                            backgroundColor: active ? colors.primary : colors.surface,
                            borderColor: active ? colors.primary : colors.border,
                          },
                        ]}
                      >
                        <Text style={{ color: active ? '#FFF' : colors.text, fontSize: 12 }}>
                          {role}
                        </Text>
                      </TouchableOpacity>
                    );
                  }
                )}
              </View>
              <TextInput
                value={charNotes}
                onChangeText={setCharNotes}
                placeholder="Traits, relationships, notes..."
                placeholderTextColor={colors.textMuted}
                multiline
                numberOfLines={3}
                style={[
                  styles.input,
                  {
                    height: 90,
                    textAlignVertical: 'top',
                    color: colors.text,
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              />
            </View>
          )}

            <TouchableOpacity
              onPress={handleSave}
              style={[styles.saveBtn, { backgroundColor: colors.primary }]}
            >
              <Text style={styles.saveBtnText}>Save</Text>
            </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  headerTitle: { fontSize: 18, fontWeight: '700' },
  form: { gap: 10 },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  photoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  thumb: { width: 42, height: 42, borderRadius: 6 },
  lookupBtn: {
    paddingHorizontal: 16,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  roleRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  roleChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  saveBtn: {
    marginTop: 16,
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
  },
  saveBtnText: { color: '#FFF', fontWeight: '700', fontSize: 15 },
});
