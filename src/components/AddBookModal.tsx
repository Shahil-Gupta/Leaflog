import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Book, BookFormat, BookStatus, SpineStyleId } from '../types/models';
import { BookRepo, pickSpineColor } from '../db/repositories';
import { BookSearchResult, searchBooksDetailed } from '../services/bookSearchService';
import { cacheRemoteCoverAsync } from '../services/mediaStorage';
import { SPINE_PALETTE } from '../theme/tokens';
import { useTheme } from '../theme/ThemeContext';
import { useAppData } from '../context/AppDataContext';
import { IsbnScannerModal } from './IsbnScannerModal';
import {
  BookSpineView,
  SPINE_FOIL_PRESETS,
  SPINE_STYLE_OPTIONS,
} from './BookSpineView';

interface Props {
  visible: boolean;
  editingBook?: Book | null;
  initialSearchQuery?: string;
  onClose: () => void;
  onSaved: (book: Book) => void;
}

export function AddBookModal({
  visible,
  editingBook,
  initialSearchQuery,
  onClose,
  onSaved,
}: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { collections, refreshAll, patchBookInState } = useAppData();

  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [totalPages, setTotalPages] = useState('');
  const [currentPage, setCurrentPage] = useState('0');
  const [audioHours, setAudioHours] = useState('');
  const [audioMinutes, setAudioMinutes] = useState('');
  const [isbn, setIsbn] = useState('');
  const [publisher, setPublisher] = useState('');
  const [publishedDate, setPublishedDate] = useState('');
  const [description, setDescription] = useState('');
  const [genresText, setGenresText] = useState('');
  const [coverUrl, setCoverUrl] = useState<string | undefined>();
  const [localCoverPath, setLocalCoverPath] = useState<string | undefined>();
  const [localSpinePath, setLocalSpinePath] = useState<string | undefined>();
  const [spineColorHex, setSpineColorHex] = useState<string>(SPINE_PALETTE[0]);
  const [spineStyle, setSpineStyle] = useState<SpineStyleId>('auto');
  const [spineFoilHex, setSpineFoilHex] = useState<string | undefined>(undefined);
  const [format, setFormat] = useState<BookFormat>('PHYSICAL');
  const [status, setStatus] = useState<BookStatus>('TO_READ');
  const [isPercentageMode, setIsPercentageMode] = useState(false);
  const [selectedCustomCols, setSelectedCustomCols] = useState<string[]>([]);

  const [onlineSearchOpen, setOnlineSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<BookSearchResult[]>([]);
  const [searchNotice, setSearchNotice] = useState<string | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchAbortRef = useRef<AbortController | null>(null);
  const searchSeqRef = useRef(0);

  useEffect(() => {
    if (!visible) {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
        debounceRef.current = null;
      }
      searchAbortRef.current?.abort();
      searchAbortRef.current = null;
    }
  }, [visible]);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      searchAbortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!visible) return;
    if (editingBook) {
      setTitle(editingBook.title);
      setAuthor(editingBook.author);
      setTotalPages(editingBook.totalPages ? String(editingBook.totalPages) : '');
      setCurrentPage(String(editingBook.currentPage || 0));
      const totalMins = Math.round((editingBook.totalAudioMs || 0) / 60000);
      setAudioHours(totalMins > 0 ? String(Math.floor(totalMins / 60)) : '');
      setAudioMinutes(totalMins > 0 ? String(totalMins % 60) : '');
      setIsbn(editingBook.isbn || '');
      setPublisher(editingBook.publisher || '');
      setPublishedDate(editingBook.publishedDate || '');
      setDescription(editingBook.description || '');
      setGenresText(editingBook.genres.join(', '));
      setCoverUrl(editingBook.coverUrl);
      setLocalCoverPath(editingBook.localCoverPath);
      setLocalSpinePath(editingBook.localSpinePath);
      setSpineColorHex(editingBook.spineColorHex || pickSpineColor(editingBook.title));
      setSpineStyle(editingBook.spineStyle || 'auto');
      setSpineFoilHex(editingBook.spineFoilHex);
      setFormat(editingBook.format);
      setStatus(editingBook.status);
      setIsPercentageMode(editingBook.isPercentageMode);
      setSelectedCustomCols(
        editingBook.collectionIds.filter((c) => !c.startsWith('default_'))
      );
      setSearchResults([]);
      setSearchNotice(null);
    } else {
      setTitle('');
      setAuthor('');
      setTotalPages('');
      setCurrentPage('0');
      setAudioHours('');
      setAudioMinutes('');
      setIsbn('');
      setPublisher('');
      setPublishedDate('');
      setDescription('');
      setGenresText('');
      setCoverUrl(undefined);
      setLocalCoverPath(undefined);
      setLocalSpinePath(undefined);
      setSpineColorHex(SPINE_PALETTE[0]);
      setSpineStyle('auto');
      setSpineFoilHex(undefined);
      setFormat('PHYSICAL');
      setStatus('TO_READ');
      setIsPercentageMode(false);
      setSelectedCustomCols([]);
      setSearchResults([]);
      setSearchNotice(null);
      setSearchQuery(initialSearchQuery || '');
    }
  }, [visible, editingBook, initialSearchQuery]);

  const runOnlineSearch = async (queryOverride?: string) => {
    const q = (queryOverride ?? searchQuery).trim();
    if (!q) {
      searchAbortRef.current?.abort();
      searchAbortRef.current = null;
      setSearching(false);
      setSearchResults([]);
      setSearchNotice(null);
      return;
    }

    searchAbortRef.current?.abort();
    const controller = new AbortController();
    searchAbortRef.current = controller;
    const seq = ++searchSeqRef.current;

    setSearching(true);
    setSearchNotice(null);
    try {
      const outcome = await searchBooksDetailed(q, { signal: controller.signal });
      if (controller.signal.aborted || seq !== searchSeqRef.current) return;
      setSearchResults(outcome.results);
      if (outcome.googleRateLimited && outcome.timedOut) {
        setSearchNotice('Google Books rate-limited & request timed out. Showing fallback results.');
      } else if (outcome.googleRateLimited) {
        setSearchNotice('Google Books rate limit reached — showing Open Library results.');
      } else if (outcome.timedOut && outcome.results.length === 0) {
        setSearchNotice('Search timed out. Check your connection or add manually.');
      }
    } catch {
      if (controller.signal.aborted || seq !== searchSeqRef.current) return;
      setSearchNotice('Could not reach online book search.');
    } finally {
      if (seq === searchSeqRef.current) {
        setSearching(false);
      }
    }
  };

  const handleSearchTextChange = (txt: string) => {
    setSearchQuery(txt);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (txt.trim().length < 2) {
      if (!txt.trim()) {
        searchAbortRef.current?.abort();
        setSearching(false);
        setSearchResults([]);
        setSearchNotice(null);
      }
      return;
    }
    debounceRef.current = setTimeout(() => {
      runOnlineSearch(txt);
    }, 480);
  };

  const applySearchResult = (item: BookSearchResult) => {
    setTitle(item.title);
    setAuthor(item.authors.join(', ') || 'Unknown Author');
    if (item.pageCount) setTotalPages(String(item.pageCount));
    setIsbn(item.isbn13 || item.isbn10 || '');
    setPublisher(item.publisher || '');
    setPublishedDate(item.publishedDate || '');
    setDescription(item.description || '');
    setGenresText(item.genres.slice(0, 4).join(', '));
    setCoverUrl(item.coverUrl);
    setLocalCoverPath(undefined);
    setOnlineSearchOpen(false);
  };

  const pickCoverImage = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [2, 3],
      quality: 0.85,
    });
    if (!res.canceled && res.assets[0]?.uri) {
      setLocalCoverPath(res.assets[0].uri);
    }
  };

  const pickSpineImage = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 4],
      quality: 0.85,
    });
    if (!res.canceled && res.assets[0]?.uri) {
      setLocalSpinePath(res.assets[0].uri);
    }
  };

  const performSave = async () => {
    setSaving(true);
    try {
      const parsedTotal = Math.max(0, parseInt(totalPages || '0', 10) || 0);
      const parsedCurrent = Math.max(
        0,
        Math.min(
          parsedTotal > 0 ? parsedTotal : 99999,
          parseInt(currentPage || '0', 10) || 0
        )
      );
      const finalCurrent =
        status === 'FINISHED' && parsedTotal > 0 ? parsedTotal : parsedCurrent;

      const h = Math.max(0, parseInt(audioHours || '0', 10) || 0);
      const m = Math.max(0, parseInt(audioMinutes || '0', 10) || 0);
      const totalAudioMs = format === 'AUDIOBOOK' ? (h * 60 + m) * 60000 : 0;

      const saved = await BookRepo.upsert({
        ...(editingBook || {}),
        title: title.trim(),
        author: author.trim() || 'Unknown Author',
        totalPages: isPercentageMode && parsedTotal === 0 ? 100 : parsedTotal,
        currentPage: finalCurrent,
        totalAudioMs,
        isbn: isbn.trim() || undefined,
        publisher: publisher.trim() || undefined,
        publishedDate: publishedDate.trim() || undefined,
        description: description.trim() || undefined,
        genres: genresText
          .split(',')
          .map((g) => g.trim())
          .filter(Boolean),
        coverUrl,
        localCoverPath,
        localSpinePath,
        spineColorHex,
        spineStyle,
        spineFoilHex,
        format,
        status,
        isPercentageMode,
        collectionIds: selectedCustomCols,
      });

      let finalSaved = saved;
      if (editingBook && editingBook.status !== 'FINISHED' && saved.status === 'FINISHED') {
        const res = await BookRepo.markFinished(saved.localId, saved.finishedAt ?? Date.now());
        finalSaved = res.book;
      }

      // Cache online cover locally in background so it works 100% offline
      if (finalSaved.coverUrl && !finalSaved.localCoverPath) {
        cacheRemoteCoverAsync(finalSaved.coverUrl, finalSaved.localId).then(async (cachedUri) => {
          if (cachedUri) {
            const updated = await BookRepo.upsert({ ...finalSaved, localCoverPath: cachedUri });
            patchBookInState(updated);
          }
        });
      }

      if (editingBook) {
        patchBookInState(finalSaved);
        if (editingBook.status !== finalSaved.status) {
          await refreshAll(['goals']);
        }
      } else {
        await refreshAll(['books', 'shelf']);
      }
      onSaved(finalSaved);
      onClose();
    } catch (e: any) {
      Alert.alert('Save Failed', e?.message || 'Could not save book.');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async () => {
    if (!title.trim()) {
      Alert.alert('Title required', 'Please enter a book title.');
      return;
    }
    if (!editingBook) {
      const dup = await BookRepo.findDuplicate(isbn.trim() || undefined, title.trim(), author.trim());
      if (dup) {
        Alert.alert(
          'Already in Library',
          `"${dup.title}" by ${dup.author} is already in your library. Add another copy anyway?`,
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Add Copy', onPress: performSave },
          ]
        );
        return;
      }
    }
    await performSave();
  };

  const customCollections = collections.filter((c) => !c.isDefault);
  const previewCoverUri = localCoverPath || coverUrl;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        {/* Bookly Centered Title + X */}
        <View
          style={[
            styles.header,
            {
              borderBottomColor: colors.border,
              paddingTop: Math.max(16, insets.top + 10),
            },
          ]}
        >
          <View style={{ width: 32 }} />
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            {editingBook ? 'EDIT BOOK' : 'ADD BOOK'}
          </Text>
          <TouchableOpacity onPress={onClose} style={{ padding: 4 }}>
            <Ionicons name="close" size={24} color={colors.text} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          {!editingBook && (
            <View style={{ gap: 10 }}>
              <TouchableOpacity
                onPress={() => setOnlineSearchOpen(true)}
                style={[styles.booklyActionBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                <Ionicons name="search" size={18} color={colors.primary} />
                <Text style={[styles.booklyActionText, { color: colors.text }]}>Search Online</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setScannerOpen(true)}
                style={[styles.booklyActionBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                <Ionicons name="barcode-outline" size={20} color={colors.primary} />
                <Text style={[styles.booklyActionText, { color: colors.text }]}>Scan ISBN Code</Text>
              </TouchableOpacity>

              <View style={styles.dividerRow}>
                <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
                <Text style={{ color: colors.textMuted, fontSize: 12, paddingHorizontal: 10 }}>
                  or add manually
                </Text>
                <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
              </View>
            </View>
          )}

          {/* Bookly 3-Column Spine + Cover + Format Checkboxes */}
          <View style={styles.mediaFormatRow}>
            <TouchableOpacity
              onPress={pickSpineImage}
              style={[styles.spinePicker, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              {localSpinePath ? (
                <Image source={{ uri: localSpinePath }} style={styles.coverPreview} />
              ) : (
                <View style={{ alignItems: 'center', gap: 4 }}>
                  <Ionicons name="add" size={20} color={colors.primary} />
                  <Text style={{ fontSize: 10, color: colors.textMuted, fontWeight: '600' }}>Spine</Text>
                </View>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={pickCoverImage}
              style={[styles.coverPicker, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              {previewCoverUri ? (
                <Image source={{ uri: previewCoverUri }} style={styles.coverPreview} />
              ) : (
                <View style={{ alignItems: 'center', gap: 4 }}>
                  <Ionicons name="add" size={24} color={colors.primary} />
                  <Text style={{ fontSize: 11, color: colors.textMuted, fontWeight: '600' }}>Cover</Text>
                </View>
              )}
            </TouchableOpacity>

            <View style={styles.formatCol}>
              {(
                [
                  ['PHYSICAL', 'Physical', 'book-outline'],
                  ['EBOOK', 'E-Book', 'tablet-portrait-outline'],
                  ['AUDIOBOOK', 'Audiobook', 'headset-outline'],
                ] as Array<[BookFormat, string, string]>
              ).map(([fmt, label, icon]) => {
                const active = format === fmt;
                return (
                  <TouchableOpacity
                    key={fmt}
                    onPress={() => setFormat(fmt)}
                    style={styles.checkboxRow}
                  >
                    <Ionicons
                      name={active ? 'checkbox' : 'square-outline'}
                      size={20}
                      color={active ? colors.primary : colors.textMuted}
                    />
                    <Ionicons name={icon as any} size={15} color={colors.textSecondary} />
                    <Text style={{ color: colors.text, fontSize: 13, fontWeight: active ? '700' : '500' }}>
                      {label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Book title *</Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="Book title"
            placeholderTextColor={colors.textMuted}
            style={[styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }]}
          />

          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Book author *</Text>
          <TextInput
            value={author}
            onChangeText={setAuthor}
            placeholder="Author name"
            placeholderTextColor={colors.textMuted}
            style={[styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }]}
          />

          {format === 'AUDIOBOOK' ? (
            <View style={styles.twoCol}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Audiobook Hours</Text>
                <TextInput
                  value={audioHours}
                  onChangeText={setAudioHours}
                  keyboardType="number-pad"
                  placeholder="8"
                  placeholderTextColor={colors.textMuted}
                  style={[styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }]}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Minutes</Text>
                <TextInput
                  value={audioMinutes}
                  onChangeText={setAudioMinutes}
                  keyboardType="number-pad"
                  placeholder="30"
                  placeholderTextColor={colors.textMuted}
                  style={[styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }]}
                />
              </View>
            </View>
          ) : null}

          <View style={styles.twoCol}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                {isPercentageMode ? 'Total (%)' : 'Number of pages *'}
              </Text>
              <TextInput
                value={totalPages}
                onChangeText={setTotalPages}
                keyboardType="number-pad"
                placeholder={isPercentageMode ? '100' : '320'}
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }]}
              />
            </View>
            {status === 'READING' && (
              <View style={{ flex: 1 }}>
                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                  {isPercentageMode ? 'Current (%)' : 'Current page'}
                </Text>
                <TextInput
                  value={currentPage}
                  onChangeText={setCurrentPage}
                  keyboardType="number-pad"
                  placeholder="0"
                  placeholderTextColor={colors.textMuted}
                  style={[styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }]}
                />
              </View>
            )}
          </View>

          {/* Bookly Progress In Checkboxes */}
          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Progress in:</Text>
          <View style={styles.inlineCheckRow}>
            <TouchableOpacity
              onPress={() => setIsPercentageMode(false)}
              style={styles.checkboxRow}
            >
              <Ionicons
                name={!isPercentageMode ? 'checkbox' : 'square-outline'}
                size={20}
                color={!isPercentageMode ? colors.primary : colors.textMuted}
              />
              <Text style={{ color: colors.text, fontSize: 14 }}>Pages</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setIsPercentageMode(true)}
              style={styles.checkboxRow}
            >
              <Ionicons
                name={isPercentageMode ? 'checkbox' : 'square-outline'}
                size={20}
                color={isPercentageMode ? colors.primary : colors.textMuted}
              />
              <Text style={{ color: colors.text, fontSize: 14 }}>Percentages</Text>
            </TouchableOpacity>
          </View>

          {/* Bookly Reading Status Checkboxes */}
          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Reading status</Text>
          <View style={{ gap: 8 }}>
            {(
              [
                ['TO_READ', 'Want to read (To Read)'],
                ['READING', "Book I'm currently reading"],
                ['FINISHED', "Book I've read in the past (Finished)"],
                ['DNF', 'Did Not Finish (DNF)'],
              ] as Array<[BookStatus, string]>
            ).map(([st, label]) => {
              const active = status === st;
              return (
                <TouchableOpacity
                  key={st}
                  onPress={() => setStatus(st)}
                  style={styles.checkboxRow}
                >
                  <Ionicons
                    name={active ? 'checkbox' : 'square-outline'}
                    size={20}
                    color={active ? colors.primary : colors.textMuted}
                  />
                  <Text style={{ color: colors.text, fontSize: 14, fontWeight: active ? '700' : '400' }}>
                    {label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Genres</Text>
          <TextInput
            value={genresText}
            onChangeText={setGenresText}
            placeholder="Fiction, Productivity, Sci-Fi"
            placeholderTextColor={colors.textMuted}
            style={[styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }]}
          />

          {customCollections.length > 0 && (
            <>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Collections</Text>
              <View style={styles.chipRow}>
                {customCollections.map((col) => {
                  const active = selectedCustomCols.includes(col.localId);
                  return (
                    <TouchableOpacity
                      key={col.localId}
                      onPress={() =>
                        setSelectedCustomCols((prev) =>
                          active
                            ? prev.filter((id) => id !== col.localId)
                            : [...prev, col.localId]
                        )
                      }
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? colors.primary : colors.surface,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text style={{ color: active ? '#FFF' : colors.text, fontSize: 13 }}>
                        {col.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          )}

          <View style={styles.twoCol}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>ISBN</Text>
              <TextInput
                value={isbn}
                onChangeText={setIsbn}
                placeholder="978..."
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }]}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Published</Text>
              <TextInput
                value={publishedDate}
                onChangeText={setPublishedDate}
                placeholder="2024"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }]}
              />
            </View>
          </View>

          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Publisher</Text>
          <TextInput
            value={publisher}
            onChangeText={setPublisher}
            placeholder="Publisher name"
            placeholderTextColor={colors.textMuted}
            style={[styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }]}
          />

          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Description</Text>
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder="Synopsis or notes..."
            placeholderTextColor={colors.textMuted}
            multiline
            numberOfLines={3}
            style={[
              styles.input,
              {
                height: 80,
                textAlignVertical: 'top',
                color: colors.text,
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          />

          {/* Spine Design Studio */}
          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
            Bookshelf Spine Design
          </Text>
          <View style={[styles.spineStudioCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.spineStudioTop}>
              <View style={styles.spinePreviewWell}>
                <BookSpineView
                  book={{
                    localId: editingBook?.localId || 'preview_spine',
                    title: title.trim() || 'Book Title',
                    author: author.trim() || 'Author Name',
                    genres: genresText
                      .split(',')
                      .map((g) => g.trim())
                      .filter(Boolean),
                    format,
                    status,
                    collectionIds: [],
                    orderInList: 0,
                    totalPages: parseInt(totalPages || '280', 10) || 280,
                    basePages: 0,
                    currentPage: 0,
                    isPercentageMode: false,
                    totalAudioMs: 0,
                    currentAudioMs: 0,
                    readTimes: 0,
                    createdAt: Date.now(),
                    syncDate: Date.now(),
                    isDeleted: false,
                    syncStatus: 'PENDING_UPLOAD',
                    localSpinePath,
                    spineColorHex,
                    spineStyle,
                    spineFoilHex,
                  }}
                  widthOverride={38}
                  heightOverride={132}
                />
              </View>

              <View style={{ flex: 1, gap: 8 }}>
                <Text style={{ color: colors.textSecondary, fontSize: 11.5, fontWeight: '700' }}>
                  Spine Style
                </Text>
                <View style={styles.chipRow}>
                  {SPINE_STYLE_OPTIONS.map((opt) => {
                    const active = spineStyle === opt.id;
                    return (
                      <TouchableOpacity
                        key={opt.id}
                        onPress={() => setSpineStyle(opt.id)}
                        style={[
                          styles.miniChip,
                          {
                            backgroundColor: active ? colors.primary : colors.background,
                            borderColor: active ? colors.primary : colors.border,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            color: active ? '#FFF' : colors.text,
                            fontSize: 11.5,
                            fontWeight: active ? '700' : '500',
                          }}
                        >
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Text style={{ color: colors.textSecondary, fontSize: 11.5, fontWeight: '700', marginTop: 2 }}>
                  Foil Accent
                </Text>
                <View style={styles.chipRow}>
                  {SPINE_FOIL_PRESETS.map((foil) => {
                    const active = spineFoilHex === foil.hex;
                    return (
                      <TouchableOpacity
                        key={foil.label}
                        onPress={() => setSpineFoilHex(foil.hex)}
                        style={[
                          styles.miniChip,
                          {
                            backgroundColor: active ? colors.primary : colors.background,
                            borderColor: active ? colors.primary : colors.border,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            color: active ? '#FFF' : colors.text,
                            fontSize: 11,
                            fontWeight: active ? '700' : '500',
                          }}
                        >
                          {foil.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            </View>

            <Text style={{ color: colors.textSecondary, fontSize: 11.5, fontWeight: '700', marginTop: 4 }}>
              Spine Color
            </Text>
            <View style={styles.swatchRow}>
              {SPINE_PALETTE.map((hex) => {
                const active = spineColorHex === hex;
                return (
                  <TouchableOpacity
                    key={hex}
                    onPress={() => setSpineColorHex(hex)}
                    style={[
                      styles.swatchDot,
                      {
                        backgroundColor: hex,
                        borderColor: active ? colors.primary : 'rgba(0,0,0,0.2)',
                        borderWidth: active ? 2.5 : 1,
                        transform: [{ scale: active ? 1.12 : 1 }],
                      },
                    ]}
                  />
                );
              })}
            </View>
          </View>
        </ScrollView>

        {/* Sticky Bottom Add Book CTA */}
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
            onPress={handleSave}
            disabled={saving}
            style={[styles.submitBtn, { backgroundColor: colors.primary }]}
          >
            <Text style={styles.submitBtnText}>
              {saving ? 'Saving...' : editingBook ? 'Save changes' : 'Add book'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Dedicated Bookly-style Search Online Modal */}
        <Modal
          visible={onlineSearchOpen}
          animationType="slide"
          onRequestClose={() => setOnlineSearchOpen(false)}
        >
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
              <TouchableOpacity onPress={() => setOnlineSearchOpen(false)}>
                <Ionicons name="arrow-back" size={24} color={colors.text} />
              </TouchableOpacity>
              <Text style={[styles.headerTitle, { color: colors.text }]}>SEARCH ONLINE</Text>
              <View style={{ width: 24 }} />
            </View>

            <View style={styles.searchBarWrap}>
              <View style={[styles.searchBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Ionicons name="search" size={18} color={colors.textMuted} />
                <TextInput
                  value={searchQuery}
                  onChangeText={handleSearchTextChange}
                  onSubmitEditing={() => runOnlineSearch()}
                  placeholder="Search title, author, or ISBN..."
                  placeholderTextColor={colors.textMuted}
                  autoFocus
                  returnKeyType="search"
                  style={[styles.searchInput, { color: colors.text }]}
                />
                {searchQuery.length > 0 && (
                  <TouchableOpacity
                    onPress={() => {
                      if (debounceRef.current) clearTimeout(debounceRef.current);
                      searchAbortRef.current?.abort();
                      setSearching(false);
                      setSearchQuery('');
                      setSearchResults([]);
                      setSearchNotice(null);
                    }}
                  >
                    <Ionicons name="close-circle" size={18} color={colors.textMuted} />
                  </TouchableOpacity>
                )}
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

            {searching ? (
              <View style={styles.centerBox}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={{ color: colors.textSecondary, marginTop: 8 }}>
                  Searching Google Books & Open Library...
                </Text>
              </View>
            ) : searchResults.length === 0 ? (
              <View style={styles.centerBox}>
                <MaterialCommunityIcons name="book-search-outline" size={52} color={colors.textMuted} />
                <Text style={{ color: colors.textSecondary, marginTop: 10, textAlign: 'center' }}>
                  Type a book title, author, or 13-digit ISBN to auto-fill cover, pages & details.
                </Text>
              </View>
            ) : (
              <FlatList
                data={searchResults}
                keyExtractor={(item) => `${item.source}_${item.externalId}`}
                contentContainerStyle={{
                  padding: 16,
                  paddingBottom: Math.max(24, insets.bottom + 16),
                  gap: 10,
                }}
                keyboardShouldPersistTaps="handled"
                renderItem={({ item }) => (
                  <TouchableOpacity
                    onPress={() => applySearchResult(item)}
                    style={[styles.resultCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
                  >
                    {item.coverUrl ? (
                      <Image source={{ uri: item.coverUrl }} style={styles.resultCover} />
                    ) : (
                      <View style={[styles.resultCover, { backgroundColor: colors.cardMuted, alignItems: 'center', justifyContent: 'center' }]}>
                        <Ionicons name="book-outline" size={20} color={colors.textMuted} />
                      </View>
                    )}
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text numberOfLines={2} style={{ color: colors.text, fontWeight: '700', fontSize: 15 }}>
                        {item.title}
                      </Text>
                      <Text numberOfLines={1} style={{ color: colors.textSecondary, fontSize: 13 }}>
                        {item.authors.join(', ') || 'Unknown Author'}
                      </Text>
                      <Text style={{ color: colors.textMuted, fontSize: 11 }}>
                        {[
                          item.publishedDate?.slice(0, 4),
                          item.pageCount ? `${item.pageCount} pages` : null,
                          item.source === 'GOOGLE_BOOKS' ? 'Google Books' : 'Open Library',
                        ]
                          .filter(Boolean)
                          .join(' • ')}
                      </Text>
                    </View>
                    <Ionicons name="add-circle" size={24} color={colors.primary} />
                  </TouchableOpacity>
                )}
              />
            )}
          </View>
        </Modal>

        <IsbnScannerModal
          visible={scannerOpen}
          onClose={() => setScannerOpen(false)}
          onScanned={async (code) => {
            setScannerOpen(false);
            setIsbn(code);
            setSearchQuery(code);
            setOnlineSearchOpen(true);
            await runOnlineSearch(code);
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
  headerTitle: { fontSize: 15, fontWeight: '800', letterSpacing: 1.3 },
  body: { padding: 16, paddingBottom: 32, gap: 10 },
  booklyActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 14,
    borderWidth: 1,
  },
  booklyActionText: { fontSize: 15, fontWeight: '700' },
  dividerRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 4 },
  dividerLine: { flex: 1, height: 1 },
  mediaFormatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: 6,
  },
  spinePicker: {
    width: 44,
    height: 112,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  coverPicker: {
    width: 78,
    height: 112,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  coverPreview: { width: '100%', height: '100%' },
  formatCol: { flex: 1, gap: 10, paddingLeft: 4 },
  checkboxRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  inlineCheckRow: { flexDirection: 'row', gap: 22, paddingVertical: 4 },
  fieldLabel: { fontSize: 12, fontWeight: '700', marginTop: 4 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
  },
  spineStudioCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
    gap: 10,
  },
  spineStudioTop: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  spinePreviewWell: {
    width: 66,
    height: 148,
    borderRadius: 12,
    backgroundColor: '#1B2432',
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniChip: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
  },
  swatchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  swatchDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  twoCol: { flexDirection: 'row', gap: 10 },
  footer: {
    padding: 16,
    borderTopWidth: 1,
  },
  submitBtn: {
    paddingVertical: 15,
    borderRadius: 28,
    alignItems: 'center',
  },
  submitBtnText: { color: '#FFF', fontWeight: '800', fontSize: 16 },
  searchBarWrap: { padding: 14, gap: 8 },
  noticeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 46,
  },
  searchInput: { flex: 1, fontSize: 15 },
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  resultCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  resultCover: { width: 48, height: 70, borderRadius: 6 },
});
