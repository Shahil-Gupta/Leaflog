import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Book } from '../types/models';
import { useTheme } from '../theme/ThemeContext';
import { saveReadingSessionFlow } from '../services/gamification';
import { useAppData } from '../context/AppDataContext';

interface Props {
  visible: boolean;
  book: Book;
  onClose: () => void;
  onSaved: () => void;
}

export function AddSessionModal({ visible, book, onClose, onSaved }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { applySessionResult } = useAppData();

  const [minutes, setMinutes] = useState('25');
  const [startPage, setStartPage] = useState(String(book.currentPage));
  const [endPage, setEndPage] = useState(String(book.currentPage));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setMinutes('25');
      setStartPage(String(book.currentPage));
      setEndPage(String(Math.min(book.totalPages || 99999, book.currentPage + 15)));
    }
  }, [visible, book]);

  const handleSave = async () => {
    const mins = Math.max(1, parseInt(minutes || '0', 10) || 0);
    const sPage = Math.max(0, parseInt(startPage || '0', 10) || 0);
    const ePage = Math.max(sPage, parseInt(endPage || '0', 10) || 0);
    if (book.totalPages > 0 && ePage > book.totalPages) {
      return Alert.alert('Invalid Page', `Max pages for this book is ${book.totalPages}.`);
    }
    setSaving(true);
    try {
      const endMs = Date.now();
      const readTimeMs = mins * 60000;
      const res = await saveReadingSessionFlow({
        book,
        startDate: endMs - readTimeMs,
        endDate: endMs,
        readTimeMs,
        startPage: sPage,
        endPage: ePage,
        isManual: true,
      });
      applySessionResult(res);
      onSaved();
      onClose();
    } catch (e: any) {
      Alert.alert('Save Failed', e?.message || 'Could not save reading session.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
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
          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.text }]}>Log Manual Session</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={24} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <Text style={[styles.label, { color: colors.textSecondary }]}>Minutes Read</Text>
          <TextInput
            value={minutes}
            onChangeText={setMinutes}
            keyboardType="number-pad"
            style={[styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }]}
          />

          <View style={styles.twoCol}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>Start Page</Text>
              <TextInput
                value={startPage}
                onChangeText={setStartPage}
                keyboardType="number-pad"
                style={[styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }]}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>End Page</Text>
              <TextInput
                value={endPage}
                onChangeText={setEndPage}
                keyboardType="number-pad"
                style={[styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }]}
              />
            </View>
          </View>

          <TouchableOpacity
            onPress={handleSave}
            disabled={saving}
            style={[styles.saveBtn, { backgroundColor: colors.primary }]}
          >
            <Text style={styles.saveText}>{saving ? 'Saving...' : 'Save Session'}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  title: { fontSize: 18, fontWeight: '700' },
  label: { fontSize: 12, fontWeight: '600', marginTop: 10, marginBottom: 4 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 16 },
  twoCol: { flexDirection: 'row', gap: 10 },
  saveBtn: { marginTop: 18, paddingVertical: 13, borderRadius: 14, alignItems: 'center' },
  saveText: { color: '#FFF', fontWeight: '700', fontSize: 15 },
});
