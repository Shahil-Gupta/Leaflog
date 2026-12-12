import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Book } from '../types/models';
import { useTheme } from '../theme/ThemeContext';
import { formatReadableDuration } from '../utils/ids';

interface Props {
  visible: boolean;
  book: Book;
  elapsedMs: number;
  startPage: number;
  onCancel: () => void;
  onDiscard: () => void;
  onSave: (endPage: number, markFinished: boolean) => Promise<void>;
}

export function EndReadingModal({
  visible,
  book,
  elapsedMs,
  startPage,
  onCancel,
  onDiscard,
  onSave,
}: Props) {
  const { colors } = useTheme();
  const [endPageText, setEndPageText] = useState(String(book.currentPage));
  const [markFinished, setMarkFinished] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setEndPageText(String(Math.max(startPage, book.currentPage)));
      setMarkFinished(false);
    }
  }, [visible, book.currentPage, startPage]);

  const parsedEnd = parseInt(endPageText || '0', 10) || 0;
  const pagesRead = Math.max(0, parsedEnd - startPage);

  const handleSave = async () => {
    if (parsedEnd < startPage) {
      Alert.alert(
        'Check Page Number',
        `Ending page (${parsedEnd}) cannot be less than starting page (${startPage}).`
      );
      return;
    }
    if (book.totalPages > 0 && parsedEnd > book.totalPages) {
      Alert.alert(
        'Check Page Number',
        `Ending page cannot exceed total pages (${book.totalPages}).`
      );
      return;
    }
    setSaving(true);
    try {
      await onSave(parsedEnd, markFinished);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: colors.surfaceElevated }]}>
          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.text }]}>Finish Reading Session</Text>
            <TouchableOpacity onPress={onCancel}>
              <Ionicons name="close" size={22} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <View style={[styles.statsRow, { backgroundColor: colors.surface }]}>
            <View style={styles.statBox}>
              <Text style={[styles.statVal, { color: colors.primary }]}>
                {formatReadableDuration(elapsedMs)}
              </Text>
              <Text style={{ color: colors.textSecondary, fontSize: 12 }}>Duration</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={[styles.statVal, { color: colors.success }]}>+{pagesRead}</Text>
              <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                {book.isPercentageMode ? '% Read' : 'Pages Read'}
              </Text>
            </View>
          </View>

          <Text style={[styles.label, { color: colors.textSecondary }]}>
            Which {book.isPercentageMode ? 'percentage' : 'page'} did you reach? (Started at {startPage})
          </Text>
          <TextInput
            value={endPageText}
            onChangeText={setEndPageText}
            keyboardType="number-pad"
            style={[
              styles.input,
              {
                color: colors.text,
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          />

          <View style={styles.switchRow}>
            <Text style={{ color: colors.text, fontSize: 14 }}>Mark book as Finished</Text>
            <Switch
              value={markFinished}
              onValueChange={(val) => {
                setMarkFinished(val);
                if (val && book.totalPages > 0) {
                  setEndPageText(String(book.totalPages));
                }
              }}
              trackColor={{ true: colors.success }}
            />
          </View>

          <TouchableOpacity
            onPress={handleSave}
            disabled={saving}
            style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
          >
            <Text style={styles.primaryText}>{saving ? 'Saving...' : 'Save Session'}</Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={onDiscard} style={styles.discardBtn}>
            <Text style={{ color: colors.danger, fontWeight: '600', fontSize: 14 }}>
              Don&apos;t save session
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    borderRadius: 22,
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: { fontSize: 18, fontWeight: '700' },
  statsRow: {
    flexDirection: 'row',
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
  },
  statBox: { flex: 1, alignItems: 'center', gap: 2 },
  statVal: { fontSize: 20, fontWeight: '800' },
  label: { fontSize: 13, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
  },
  primaryBtn: {
    marginTop: 18,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
  },
  primaryText: { color: '#FFF', fontWeight: '700', fontSize: 15 },
  discardBtn: {
    marginTop: 12,
    alignItems: 'center',
    paddingVertical: 8,
  },
});
