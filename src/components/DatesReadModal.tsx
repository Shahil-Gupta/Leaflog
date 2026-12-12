import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Book, BookReadRecord } from '../types/models';
import { BookRepo } from '../db/repositories';
import { useTheme } from '../theme/ThemeContext';
import { formatShortDate } from '../utils/ids';
import { BookCover } from './BookCover';

interface Props {
  visible: boolean;
  book: Book;
  onClose: () => void;
  onUpdated: (book: Book, records: BookReadRecord[]) => void;
}

type DateField = 'startedAt' | 'finishedAt';

interface EditingTarget {
  recordId: string;
  field: DateField;
  initialMs: number;
}

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function CalendarPickerModal({
  visible,
  title,
  initialMs,
  onSelect,
  onClear,
  onCancel,
}: {
  visible: boolean;
  title: string;
  initialMs: number;
  onSelect: (ms: number) => void;
  onClear: () => void;
  onCancel: () => void;
}) {
  const { colors } = useTheme();
  const initialDate = useMemo(() => new Date(initialMs), [initialMs]);
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());
  const [selectedY, setSelectedY] = useState(initialDate.getFullYear());
  const [selectedM, setSelectedM] = useState(initialDate.getMonth());
  const [selectedD, setSelectedD] = useState(initialDate.getDate());

  useEffect(() => {
    if (!visible) return;
    const d = new Date(initialMs);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
    setSelectedY(d.getFullYear());
    setSelectedM(d.getMonth());
    setSelectedD(d.getDate());
  }, [visible, initialMs]);

  const cells = useMemo(() => {
    const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const list: Array<number | null> = [];
    for (let i = 0; i < firstDayOfWeek; i++) list.push(null);
    for (let day = 1; day <= daysInMonth; day++) list.push(day);
    while (list.length % 7 !== 0) list.push(null);
    return list;
  }, [viewYear, viewMonth]);

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
  };

  const handleConfirm = () => {
    const chosen = new Date(selectedY, selectedM, selectedD, 12, 0, 0, 0);
    onSelect(chosen.getTime());
  };

  const handleToday = () => {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    setSelectedY(now.getFullYear());
    setSelectedM(now.getMonth());
    setSelectedD(now.getDate());
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.pickerBackdrop}>
        <View
          style={[
            styles.pickerCard,
            { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
          ]}
        >
          <View style={styles.pickerHeader}>
            <Text style={[styles.pickerTitle, { color: colors.text }]}>{title}</Text>
            <TouchableOpacity onPress={handleToday}>
              <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 13 }}>
                Today
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.monthNav}>
            <TouchableOpacity
              onPress={() => setViewYear((y) => y - 1)}
              style={styles.navIconBtn}
            >
              <Ionicons name="play-back" size={14} color={colors.textSecondary} />
            </TouchableOpacity>
            <TouchableOpacity onPress={() => shiftMonth(-1)} style={styles.navIconBtn}>
              <Ionicons name="chevron-back" size={18} color={colors.text} />
            </TouchableOpacity>
            <Text style={[styles.monthLabel, { color: colors.text }]}>
              {MONTHS[viewMonth]} {viewYear}
            </Text>
            <TouchableOpacity onPress={() => shiftMonth(1)} style={styles.navIconBtn}>
              <Ionicons name="chevron-forward" size={18} color={colors.text} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setViewYear((y) => y + 1)}
              style={styles.navIconBtn}
            >
              <Ionicons name="play-forward" size={14} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <View style={styles.weekRow}>
            {WEEKDAYS.map((w) => (
              <Text key={w} style={[styles.weekCell, { color: colors.textMuted }]}>
                {w}
              </Text>
            ))}
          </View>

          <View style={styles.daysGrid}>
            {cells.map((day, idx) => {
              if (day === null) {
                return <View key={`empty_${idx}`} style={styles.dayCell} />;
              }
              const isSelected =
                selectedY === viewYear && selectedM === viewMonth && selectedD === day;
              return (
                <TouchableOpacity
                  key={`day_${day}`}
                  onPress={() => {
                    setSelectedY(viewYear);
                    setSelectedM(viewMonth);
                    setSelectedD(day);
                  }}
                  style={[
                    styles.dayCell,
                    isSelected && { backgroundColor: colors.primary, borderRadius: 18 },
                  ]}
                >
                  <Text
                    style={{
                      color: isSelected ? '#FFF' : colors.text,
                      fontWeight: isSelected ? '800' : '500',
                      fontSize: 13,
                    }}
                  >
                    {day}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.pickerFooter}>
            <TouchableOpacity
              onPress={onClear}
              style={[styles.pickerBtn, { backgroundColor: colors.surface }]}
            >
              <Text style={{ color: colors.danger, fontWeight: '600', fontSize: 13 }}>
                Clear
              </Text>
            </TouchableOpacity>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity
                onPress={onCancel}
                style={[styles.pickerBtn, { backgroundColor: colors.surface }]}
              >
                <Text style={{ color: colors.text, fontWeight: '600', fontSize: 13 }}>
                  Cancel
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleConfirm}
                style={[styles.pickerBtn, { backgroundColor: colors.primary }]}
              >
                <Text style={{ color: '#FFF', fontWeight: '700', fontSize: 13 }}>
                  Save Date
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

export function DatesReadModal({ visible, book, onClose, onUpdated }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [records, setRecords] = useState<BookReadRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<EditingTarget | null>(null);

  const loadRecords = useCallback(async () => {
    setLoading(true);
    try {
      const list = await BookRepo.getReadRecords(book.localId);
      setRecords(list);
    } finally {
      setLoading(false);
    }
  }, [book.localId]);

  useEffect(() => {
    if (visible) {
      loadRecords();
    }
  }, [visible, loadRecords]);

  const completedCount = useMemo(
    () => records.filter((r) => r.finishedAt != null).length,
    [records]
  );

  const handleAddRecord = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const now = Date.now();
      const res = await BookRepo.addReadRecord(book.localId, {
        startedAt: now,
        finishedAt: now,
      });
      setRecords(res.records);
      onUpdated(res.book, res.records);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRecord = async (recordId: string) => {
    if (saving) return;
    setSaving(true);
    try {
      const res = await BookRepo.deleteReadRecord(recordId);
      setRecords(res.records);
      onUpdated(res.book, res.records);
    } finally {
      setSaving(false);
    }
  };

  const handleDateSaved = async (ms: number | null) => {
    if (!editing || saving) return;
    const target = editing;
    setEditing(null);
    setSaving(true);
    try {
      const res = await BookRepo.updateReadRecord(
        target.recordId,
        target.field === 'startedAt' ? { startedAt: ms } : { finishedAt: ms }
      );
      setRecords(res.records);
      onUpdated(res.book, res.records);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        {/* Top Bar */}
        <View
          style={[
            styles.topBar,
            {
              borderBottomColor: colors.border,
              paddingTop: Math.max(14, insets.top + 8),
            },
          ]}
        >
          <TouchableOpacity onPress={onClose} style={{ padding: 6 }}>
            <Ionicons name="arrow-back" size={24} color={colors.text} />
          </TouchableOpacity>
          <Text style={[styles.topTitle, { color: colors.text }]}>Dates Read</Text>
          <View style={[styles.countPill, { backgroundColor: `${colors.primary}20` }]}>
            <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 12 }}>
              {completedCount} {completedCount === 1 ? 'read' : 'reads'}
            </Text>
          </View>
        </View>

        {/* Book Banner */}
        <View style={[styles.bookBanner, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <BookCover book={book} width={44} height={66} borderRadius={6} />
          <View style={{ flex: 1 }}>
            <Text numberOfLines={2} style={[styles.bookTitle, { color: colors.text }]}>
              {book.title}
            </Text>
            <Text numberOfLines={1} style={{ color: colors.textSecondary, fontSize: 13 }}>
              by {book.author}
            </Text>
          </View>
        </View>

        <View style={[styles.sectionHeaderWrap, { borderBottomColor: colors.border }]}>
          <Text style={[styles.sectionHeader, { color: colors.text }]}>DATES READ</Text>
          <Text style={{ color: colors.textMuted, fontSize: 12 }}>
            {completedCount > 0
              ? `Read ${completedCount} ${completedCount === 1 ? 'time' : 'times'}`
              : records.length > 0
                ? 'Currently reading'
                : 'No reads logged'}
          </Text>
        </View>

        <ScrollView
          contentContainerStyle={[
            styles.scrollBody,
            { paddingBottom: Math.max(96, insets.bottom + 84) },
          ]}
        >
          {loading ? (
            <ActivityIndicator color={colors.primary} style={{ marginTop: 32 }} />
          ) : records.length === 0 ? (
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Ionicons name="calendar-outline" size={34} color={colors.textMuted} />
              <Text style={[styles.emptyTitle, { color: colors.text }]}>
                No reading dates yet
              </Text>
              <Text style={{ color: colors.textSecondary, fontSize: 13, textAlign: 'center' }}>
                Tap + below to log when you started and finished this book. You can record multiple reads if you re-read it!
              </Text>
              <TouchableOpacity
                onPress={handleAddRecord}
                style={[styles.emptyAddBtn, { backgroundColor: colors.primary }]}
              >
                <Ionicons name="add" size={18} color="#FFF" />
                <Text style={{ color: '#FFF', fontWeight: '700', fontSize: 14 }}>
                  Add Reading Dates
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            records.map((rec, index) => (
              <View
                key={rec.localId}
                style={[
                  styles.recordCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={styles.recordTopRow}>
                  <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '700' }}>
                    READ #{index + 1}
                    {rec.finishedAt == null ? ' • IN PROGRESS' : ''}
                  </Text>
                  <TouchableOpacity
                    onPress={() => handleDeleteRecord(rec.localId)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    style={{ padding: 2 }}
                  >
                    <Ionicons name="close" size={19} color={colors.textSecondary} />
                  </TouchableOpacity>
                </View>

                <View style={styles.datesRow}>
                  <TouchableOpacity
                    onPress={() =>
                      setEditing({
                        recordId: rec.localId,
                        field: 'startedAt',
                        initialMs: rec.startedAt ?? Date.now(),
                      })
                    }
                    style={styles.dateCol}
                  >
                    <Text style={{ color: colors.textMuted, fontSize: 12 }}>Started</Text>
                    <Text
                      style={[
                        styles.dateValue,
                        {
                          color: rec.startedAt ? colors.text : colors.primary,
                          borderBottomColor: rec.startedAt ? colors.textSecondary : colors.primary,
                        },
                      ]}
                    >
                      {rec.startedAt ? formatShortDate(rec.startedAt) : 'Add date'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() =>
                      setEditing({
                        recordId: rec.localId,
                        field: 'finishedAt',
                        initialMs: rec.finishedAt ?? rec.startedAt ?? Date.now(),
                      })
                    }
                    style={styles.dateCol}
                  >
                    <Text style={{ color: colors.textMuted, fontSize: 12 }}>Finished</Text>
                    <Text
                      style={[
                        styles.dateValue,
                        {
                          color: rec.finishedAt ? colors.text : colors.primary,
                          borderBottomColor: rec.finishedAt ? colors.textSecondary : colors.primary,
                        },
                      ]}
                    >
                      {rec.finishedAt ? formatShortDate(rec.finishedAt) : 'Add date'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))
          )}
        </ScrollView>

        {/* Floating + button to add another read / re-read */}
        <TouchableOpacity
          onPress={handleAddRecord}
          disabled={saving}
          activeOpacity={0.85}
          style={[
            styles.fab,
            {
              backgroundColor: colors.primary,
              bottom: Math.max(24, insets.bottom + 18),
            },
          ]}
        >
          <Ionicons name="add" size={28} color="#FFF" />
        </TouchableOpacity>

        <CalendarPickerModal
          visible={editing !== null}
          title={
            editing?.field === 'startedAt' ? 'Select Started Date' : 'Select Finished Date'
          }
          initialMs={editing?.initialMs ?? Date.now()}
          onSelect={(ms) => handleDateSaved(ms)}
          onClear={() => handleDateSaved(null)}
          onCancel={() => setEditing(null)}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
  },
  topTitle: { fontSize: 17, fontWeight: '700' },
  countPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  bookBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 16,
    marginTop: 14,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  bookTitle: { fontSize: 16, fontWeight: '800' },
  sectionHeaderWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 8,
    borderBottomWidth: 1,
  },
  sectionHeader: { fontSize: 13, fontWeight: '800', letterSpacing: 0.7 },
  scrollBody: { padding: 16, gap: 12 },
  recordCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  recordTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  datesRow: { flexDirection: 'row', gap: 16 },
  dateCol: { flex: 1, gap: 4 },
  dateValue: {
    fontSize: 15,
    fontWeight: '600',
    alignSelf: 'flex-start',
    borderBottomWidth: 1,
    paddingBottom: 2,
  },
  emptyCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
  },
  emptyTitle: { fontSize: 16, fontWeight: '700' },
  emptyAddBtn: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
  },
  fab: {
    position: 'absolute',
    right: 22,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.28,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  pickerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  pickerCard: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 12,
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pickerTitle: { fontSize: 16, fontWeight: '800' },
  monthNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  navIconBtn: { padding: 6 },
  monthLabel: { fontSize: 15, fontWeight: '700' },
  weekRow: { flexDirection: 'row' },
  weekCell: { flex: 1, textAlign: 'center', fontSize: 12, fontWeight: '700' },
  daysGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCell: {
    width: '14.2857%',
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  pickerBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
  },
});
