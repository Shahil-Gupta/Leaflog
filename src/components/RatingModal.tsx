import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Book, BookCriterionRating, RatingCriterion } from '../types/models';
import { BookRepo, JournalRepo } from '../db/repositories';
import { useTheme } from '../theme/ThemeContext';

const CRITERIA: Array<{ key: RatingCriterion; label: string }> = [
  { key: 'PLOT', label: 'Plot' },
  { key: 'CHARACTERS', label: 'Characters' },
  { key: 'WRITING', label: 'Writing Style' },
  { key: 'PACING', label: 'Pacing' },
  { key: 'ENJOYMENT', label: 'Emotional Impact' },
];

interface Props {
  visible: boolean;
  book: Book;
  existingRatings: BookCriterionRating[];
  onClose: () => void;
  onSaved: () => void;
}

export function RatingModal({
  visible,
  book,
  existingRatings,
  onClose,
  onSaved,
}: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [scores, setScores] = useState<Record<RatingCriterion, number>>({
    PLOT: 4,
    CHARACTERS: 4,
    WRITING: 4,
    PACING: 4,
    ENJOYMENT: 4,
  });
  const [review, setReview] = useState(book.review || '');

  useEffect(() => {
    if (!visible) return;
    const next: Record<RatingCriterion, number> = {
      PLOT: book.rating || 4,
      CHARACTERS: book.rating || 4,
      WRITING: book.rating || 4,
      PACING: book.rating || 4,
      ENJOYMENT: book.rating || 4,
    };
    for (const r of existingRatings) {
      next[r.criterion] = r.score;
    }
    setScores(next);
    setReview(book.review || '');
  }, [visible, book, existingRatings]);

  const avg =
    Object.values(scores).reduce((a, b) => a + b, 0) / CRITERIA.length;

  const handleSave = async () => {
    try {
      await JournalRepo.saveRatings(
        book.localId,
        CRITERIA.map((c) => ({ criterion: c.key, score: scores[c.key] }))
      );
      await BookRepo.upsert({
        ...book,
        rating: Number(avg.toFixed(1)),
        review: review.trim() || undefined,
      });
      onSaved();
      onClose();
    } catch (e: any) {
      Alert.alert('Save Failed', e?.message || 'Could not save rating.');
    }
  };

  const handleClearRating = async () => {
    try {
      await JournalRepo.saveRatings(book.localId, []);
      await BookRepo.upsert({
        ...book,
        rating: undefined,
        review: undefined,
      });
      onSaved();
      onClose();
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Could not clear rating.');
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
            <Text style={[styles.title, { color: colors.text }]}>
              Rate Book ({avg.toFixed(1)} ★)
            </Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={24} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView style={{ maxHeight: 420 }}>
            {CRITERIA.map((c) => (
              <View key={c.key} style={styles.criterionRow}>
                <Text style={{ color: colors.text, fontWeight: '600', fontSize: 14 }}>
                  {c.label}
                </Text>
                <View style={styles.stars}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <TouchableOpacity
                      key={star}
                      onPress={() => setScores((s) => ({ ...s, [c.key]: star }))}
                    >
                      <Ionicons
                        name={scores[c.key] >= star ? 'star' : 'star-outline'}
                        size={24}
                        color="#FBBF24"
                      />
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            ))}

            <Text style={[styles.label, { color: colors.textSecondary }]}>Written Review</Text>
            <TextInput
              value={review}
              onChangeText={setReview}
              placeholder="Write your thoughts on this book..."
              placeholderTextColor={colors.textMuted}
              multiline
              numberOfLines={4}
              style={[
                styles.input,
                {
                  color: colors.text,
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                },
              ]}
            />
          </ScrollView>

          <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
            {(book.rating || book.review) ? (
              <TouchableOpacity
                onPress={handleClearRating}
                style={[
                  styles.saveBtn,
                  {
                    flex: 1,
                    marginTop: 0,
                    backgroundColor: colors.surface,
                    borderWidth: 1,
                    borderColor: colors.danger,
                  },
                ]}
              >
                <Text style={[styles.saveText, { color: colors.danger }]}>Clear</Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              onPress={handleSave}
              style={[styles.saveBtn, { flex: 2, marginTop: 0, backgroundColor: colors.primary }]}
            >
              <Text style={styles.saveText}>Save Rating</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  title: { fontSize: 18, fontWeight: '700' },
  criterionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
  },
  stars: { flexDirection: 'row', gap: 6 },
  label: { fontSize: 12, fontWeight: '600', marginTop: 12, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    height: 96,
    textAlignVertical: 'top',
    fontSize: 14,
  },
  saveBtn: { marginTop: 16, paddingVertical: 13, borderRadius: 14, alignItems: 'center' },
  saveText: { color: '#FFF', fontWeight: '700', fontSize: 15 },
});
