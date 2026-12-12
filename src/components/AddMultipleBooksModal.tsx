import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Keyboard,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BookStatus } from '../types/models';
import { BookRepo } from '../db/repositories';
import { BookSearchResult, searchBooksDetailed } from '../services/bookSearchService';
import { cacheRemoteCoverAsync } from '../services/mediaStorage';
import { useTheme } from '../theme/ThemeContext';
import { useAppData } from '../context/AppDataContext';
import { IsbnScannerModal } from './IsbnScannerModal';

interface Props {
  visible: boolean;
  onClose: () => void;
  onSavedCount: (count: number) => void;
}

export function AddMultipleBooksModal({ visible, onClose, onSavedCount }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { refreshAll } = useAppData();

  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<BookSearchResult[]>([]);
  const [searchNotice, setSearchNotice] = useState<string | null>(null);
  const [queue, setQueue] = useState<BookSearchResult[]>([]);
  const [targetStatus, setTargetStatus] = useState<BookStatus>('TO_READ');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const searchAbortRef = useRef<AbortController | null>(null);
  const searchSeqRef = useRef(0);

  useEffect(() => {
    if (!visible) {
      searchAbortRef.current?.abort();
      searchAbortRef.current = null;
      setSearching(false);
      setSearchNotice(null);
    }
  }, [visible]);

  useEffect(() => {
    return () => {
      searchAbortRef.current?.abort();
    };
  }, []);

  const runSearch = async (qOverride?: string): Promise<BookSearchResult[]> => {
    Keyboard.dismiss();
    const q = (qOverride ?? query).trim();
    if (!q) {
      searchAbortRef.current?.abort();
      setResults([]);
      setSearchNotice(null);
      return [];
    }

    searchAbortRef.current?.abort();
    const controller = new AbortController();
    searchAbortRef.current = controller;
    const seq = ++searchSeqRef.current;

    setSearching(true);
    setSearchNotice(null);
    try {
      const outcome = await searchBooksDetailed(q, { signal: controller.signal });
      if (controller.signal.aborted || seq !== searchSeqRef.current) return [];
      setResults(outcome.results);
      if (outcome.googleRateLimited && outcome.timedOut) {
        setSearchNotice('Google Books rate-limited & request timed out.');
      } else if (outcome.googleRateLimited) {
        setSearchNotice('Google Books rate limit reached — showing Open Library results.');
      } else if (outcome.timedOut && outcome.results.length === 0) {
        setSearchNotice('Search timed out. Check your connection and try again.');
      }
      return outcome.results;
    } catch {
      if (!controller.signal.aborted && seq === searchSeqRef.current) {
        setSearchNotice('Could not reach online book search.');
      }
      return [];
    } finally {
      if (seq === searchSeqRef.current) {
        setSearching(false);
      }
    }
  };

  const toggleQueue = (item: BookSearchResult) => {
    const key = `${item.source}_${item.externalId}`;
    setQueue((prev) =>
      prev.some((x) => `${x.source}_${x.externalId}` === key)
        ? prev.filter((x) => `${x.source}_${x.externalId}` !== key)
        : [...prev, item]
    );
  };

  const handleSaveAll = async () => {
    if (queue.length === 0) return;
    setSaving(true);
    let added = 0;
    try {
      for (const item of queue) {
        const isbn = item.isbn13 || item.isbn10;
        const dup = await BookRepo.findDuplicate(isbn, item.title, item.authors.join(', '));
        if (dup) continue;

        const saved = await BookRepo.upsert({
          title: item.title,
          author: item.authors.join(', ') || 'Unknown Author',
          isbn,
          totalPages: item.pageCount || 0,
          currentPage: targetStatus === 'FINISHED' ? item.pageCount || 0 : 0,
          publisher: item.publisher,
          publishedDate: item.publishedDate,
          description: item.description,
          genres: item.genres.slice(0, 4),
          coverUrl: item.coverUrl,
          status: targetStatus,
          format: 'PHYSICAL',
        });
        added++;
        if (saved.coverUrl) {
          cacheRemoteCoverAsync(saved.coverUrl, saved.localId).then(async (uri) => {
            if (uri) await BookRepo.upsert({ ...saved, localCoverPath: uri });
          });
        }
      }
      await refreshAll(['books', 'shelf', 'achievements']);
      setQueue([]);
      setResults([]);
      setQuery('');
      onSavedCount(added);
      onClose();
      Alert.alert(
        'Books Added',
        added > 0
          ? `Added ${added} book${added === 1 ? '' : 's'} to your shelf!`
          : 'All selected books were already in your library.'
      );
    } catch (e: any) {
      Alert.alert('Add Books Failed', e?.message || 'Could not add selected books.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View
          style={[
            styles.header,
            {
              borderBottomColor: colors.border,
              paddingTop: Math.max(16, insets.top + 10),
            },
          ]}
        >
          <View style={{ width: 28 }} />
          <Text style={[styles.headerTitle, { color: colors.text }]}>ADD MULTIPLE BOOKS</Text>
          <TouchableOpacity onPress={onClose}>
            <Ionicons name="close" size={24} color={colors.text} />
          </TouchableOpacity>
        </View>

        <View style={styles.searchWrap}>
          <View style={[styles.searchBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Ionicons name="search" size={18} color={colors.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              onSubmitEditing={() => runSearch()}
              placeholder="Search books to queue..."
              placeholderTextColor={colors.textMuted}
              style={[styles.searchInput, { color: colors.text }]}
            />
            <TouchableOpacity onPress={() => runSearch()} style={[styles.goBtn, { backgroundColor: colors.primary }]}>
              {searching ? (
                <ActivityIndicator size="small" color="#FFF" />
              ) : (
                <Text style={{ color: '#FFF', fontWeight: '700', fontSize: 12 }}>Search</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setScannerOpen(true)} style={{ padding: 6 }}>
              <Ionicons name="barcode-outline" size={22} color={colors.primary} />
            </TouchableOpacity>
          </View>

          <View style={styles.statusRow}>
            <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '700' }}>
              Shelf:
            </Text>
            {(
              [
                ['TO_READ', 'To Read'],
                ['READING', 'Reading'],
                ['FINISHED', 'Finished'],
              ] as Array<[BookStatus, string]>
            ).map(([st, label]) => {
              const active = targetStatus === st;
              return (
                <TouchableOpacity
                  key={st}
                  onPress={() => setTargetStatus(st)}
                  style={[
                    styles.statusChip,
                    {
                      backgroundColor: active ? colors.primary : colors.surface,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text style={{ color: active ? '#FFF' : colors.text, fontSize: 12, fontWeight: '600' }}>
                    {label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          {searchNotice ? (
            <View style={[styles.noticeBanner, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Ionicons name="information-circle-outline" size={16} color={colors.primary} />
              <Text style={{ color: colors.textSecondary, fontSize: 12, flex: 1 }}>
                {searchNotice}
              </Text>
            </View>
          ) : null}
        </View>

        <FlatList
          data={results}
          keyExtractor={(item) => `${item.source}_${item.externalId}`}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 20, gap: 8 }}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Ionicons name="library-outline" size={44} color={colors.textMuted} />
              <Text style={{ color: colors.textSecondary, textAlign: 'center', marginTop: 8 }}>
                Search titles or scan ISBNs, tap + to queue multiple books, then save them all at once.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const key = `${item.source}_${item.externalId}`;
            const queued = queue.some((x) => `${x.source}_${x.externalId}` === key);
            return (
              <TouchableOpacity
                onPress={() => toggleQueue(item)}
                style={[
                  styles.resultRow,
                  {
                    backgroundColor: colors.surface,
                    borderColor: queued ? colors.success : colors.border,
                    borderWidth: queued ? 1.5 : 1,
                  },
                ]}
              >
                {item.coverUrl ? (
                  <Image source={{ uri: item.coverUrl }} style={styles.cover} />
                ) : (
                  <View style={[styles.cover, { backgroundColor: colors.cardMuted }]} />
                )}
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={{ color: colors.text, fontWeight: '700', fontSize: 14 }}>
                    {item.title}
                  </Text>
                  <Text numberOfLines={1} style={{ color: colors.textSecondary, fontSize: 12 }}>
                    {item.authors.join(', ') || 'Unknown Author'}
                    {item.pageCount ? ` • ${item.pageCount}p` : ''}
                  </Text>
                </View>
                <Ionicons
                  name={queued ? 'checkmark-circle' : 'add-circle-outline'}
                  size={24}
                  color={queued ? colors.success : colors.primary}
                />
              </TouchableOpacity>
            );
          }}
        />

        <View
          style={[
            styles.footer,
            {
              borderTopColor: colors.border,
              backgroundColor: colors.background,
              paddingBottom: Math.max(22, insets.bottom + 14),
            },
          ]}
        >
          <TouchableOpacity
            onPress={handleSaveAll}
            disabled={queue.length === 0 || saving}
            style={[
              styles.saveBtn,
              { backgroundColor: queue.length > 0 ? colors.primary : colors.cardMuted },
            ]}
          >
            <Text style={{ color: queue.length > 0 ? '#FFF' : colors.textMuted, fontWeight: '800', fontSize: 15 }}>
              {saving
                ? 'Adding...'
                : queue.length > 0
                  ? `Add ${queue.length} Book${queue.length === 1 ? '' : 's'} to Shelf`
                  : 'Select books above'}
            </Text>
          </TouchableOpacity>
        </View>

        <IsbnScannerModal
          visible={scannerOpen}
          onClose={() => setScannerOpen(false)}
          onScanned={async (code) => {
            setScannerOpen(false);
            setQuery(code);
            const res = await runSearch(code);
            if (res[0]) {
              toggleQueue(res[0]);
            }
          }}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  headerTitle: { fontSize: 15, fontWeight: '800', letterSpacing: 1.2 },
  searchWrap: { padding: 14, gap: 10 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 14,
    paddingLeft: 12,
    paddingRight: 6,
    height: 46,
  },
  searchInput: { flex: 1, fontSize: 14 },
  goBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  statusChip: { paddingHorizontal: 11, paddingVertical: 5, borderRadius: 14, borderWidth: 1 },
  noticeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  emptyBox: { alignItems: 'center', justifyContent: 'center', padding: 36 },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 14,
  },
  cover: { width: 42, height: 62, borderRadius: 6 },
  footer: { padding: 16, borderTopWidth: 1 },
  saveBtn: { paddingVertical: 15, borderRadius: 28, alignItems: 'center' },
});
