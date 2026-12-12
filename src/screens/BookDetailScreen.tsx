import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Image,
  LayoutAnimation,
  Modal,
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  UIManager,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import {
  Book,
  BookCharacter,
  BookCriterionRating,
  BookReadRecord,
  Quote,
  ReadingSession,
  Thought,
  WordDefinition,
} from '../types/models';
import { BookRepo, JournalRepo, SessionRepo } from '../db/repositories';
import { useAppData } from '../context/AppDataContext';
import { useTheme } from '../theme/ThemeContext';
import { BookCover } from '../components/BookCover';
import { AddBookModal } from '../components/AddBookModal';
import { AddSessionModal } from '../components/AddSessionModal';
import { QuickCaptureModal, CaptureKind } from '../components/QuickCaptureModal';
import { RatingModal } from '../components/RatingModal';
import { DatesReadModal } from '../components/DatesReadModal';
import {
  calculateDailyPaceForEndDate,
  calculateReadingSpeedPagesPerHour,
  estimateFinishEtaMs,
} from '../services/gamification';
import { generateBookSummaryPdf } from '../services/backupService';
import { formatLongDate, formatReadableDuration, formatShortDate } from '../utils/ids';

type DetailTab = 'SESSIONS' | 'QUOTES' | 'THOUGHTS' | 'WORDS' | 'CHARACTERS';

export function BookDetailScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const insets = useSafeAreaInsets();
  const { bookId } = route.params as { bookId: string };
  const { colors } = useTheme();
  const { books, sessions: allSessions, refreshAll, patchBookInState } = useAppData();

  const book = books.find((b) => b.localId === bookId) || null;

  const [bookSessions, setBookSessions] = useState<ReadingSession[]>([]);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [thoughts, setThoughts] = useState<Thought[]>([]);
  const [definitions, setDefinitions] = useState<WordDefinition[]>([]);
  const [characters, setCharacters] = useState<BookCharacter[]>([]);
  const [ratings, setRatings] = useState<BookCriterionRating[]>([]);
  const [readRecords, setReadRecords] = useState<BookReadRecord[]>([]);
  const [activeTab, setActiveTab] = useState<DetailTab>('SESSIONS');

  const [editOpen, setEditOpen] = useState(false);
  const [addSessionOpen, setAddSessionOpen] = useState(false);
  const [captureKind, setCaptureKind] = useState<CaptureKind | null>(null);
  const [ratingOpen, setRatingOpen] = useState(false);
  const [datesReadOpen, setDatesReadOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);

  const [borrowModalOpen, setBorrowModalOpen] = useState(false);
  const [borrowedFrom, setBorrowedFrom] = useState('');
  const [lentTo, setLentTo] = useState('');

  const [endGoalModalOpen, setEndGoalModalOpen] = useState(false);
  const [daysInput, setDaysInput] = useState('14');

  const loadExtras = useCallback(async () => {
    const [s, q, t, d, c, r, rr] = await Promise.all([
      SessionRepo.getByBook(bookId),
      JournalRepo.getQuotes(bookId),
      JournalRepo.getThoughts(bookId),
      JournalRepo.getDefinitions(bookId),
      JournalRepo.getCharacters(bookId),
      JournalRepo.getRatings(bookId),
      BookRepo.getReadRecords(bookId),
    ]);
    setBookSessions(s);
    setQuotes(q);
    setThoughts(t);
    setDefinitions(d);
    setCharacters(c);
    setRatings(r);
    setReadRecords(rr);
  }, [bookId]);

  useEffect(() => {
    loadExtras();
  }, [loadExtras, allSessions.length]);

  useFocusEffect(
    useCallback(() => {
      loadExtras();
    }, [loadExtras])
  );

  const pctBookIds = React.useMemo(
    () => new Set(books.filter((b) => b.isPercentageMode).map((b) => b.localId)),
    [books]
  );

  if (!book) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.text }}>Book not found.</Text>
      </View>
    );
  }

  const pct =
    book.totalPages > 0
      ? Math.min(100, Math.round((book.currentPage / book.totalPages) * 100))
      : 0;
  const speed = book.isPercentageMode ? 0 : calculateReadingSpeedPagesPerHour(bookSessions);
  const etaMs = estimateFinishEtaMs(book, bookSessions, allSessions, pctBookIds);
  const totalBookTimeMs = bookSessions.reduce((s, item) => s + item.readTimeMs, 0);
  const endGoalPace = book.targetEndDate
    ? calculateDailyPaceForEndDate(book, book.targetEndDate, speed)
    : null;
  const completedReadsCount =
    readRecords.filter((r) => r.finishedAt != null).length || book.readTimes || 0;
  const latestReadRecord = readRecords[readRecords.length - 1];
  const displayStartedAt = latestReadRecord?.startedAt ?? book.startedAt;
  const displayFinishedAt = latestReadRecord?.finishedAt ?? book.finishedAt;

  const markStatus = async (status: Book['status']) => {
    if (status === 'FINISHED') {
      const res = await BookRepo.markFinished(book.localId, Date.now());
      patchBookInState(res.book);
      setReadRecords(res.records);
      await refreshAll(['goals', 'achievements']);
    } else {
      const updated = await BookRepo.upsert({
        ...book,
        status,
        startedAt: status === 'READING' ? (book.startedAt ?? Date.now()) : book.startedAt,
        currentPage: book.currentPage,
      });
      patchBookInState(updated);
      const latestReads = await BookRepo.getReadRecords(book.localId);
      setReadRecords(latestReads);
      if (book.status === 'FINISHED') {
        await refreshAll(['goals', 'achievements']);
      }
    }
    setOptionsOpen(false);
  };

  const handleDeleteBook = () => {
    setOptionsOpen(false);
    Alert.alert('Delete Book', `Remove "${book.title}" and its reading sessions?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await BookRepo.softDelete(book.localId);
          await refreshAll(['books', 'shelf', 'sessions', 'goals']);
          navigation.goBack();
        },
      },
    ]);
  };

  const handleExportPdf = async () => {
    try {
      await generateBookSummaryPdf({
        book,
        sessions: bookSessions,
        quotes,
        thoughts,
        definitions,
        characters,
      });
    } catch (e: any) {
      Alert.alert('PDF Error', e?.message || 'Could not generate PDF.');
    }
  };

  return (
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
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ padding: 6 }}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text numberOfLines={1} style={[styles.topTitle, { color: colors.text }]}>
          Book Details
        </Text>
        <TouchableOpacity onPress={() => setOptionsOpen(true)} style={{ padding: 6 }}>
          <Ionicons name="ellipsis-horizontal" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollBody,
          { paddingBottom: Math.max(36, insets.bottom + 28) },
        ]}
      >
        {/* Hero */}
        <View style={styles.hero}>
          <BookCover book={book} width={104} height={154} borderRadius={10} />
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={[styles.title, { color: colors.text }]}>{book.title}</Text>
            <Text style={{ color: colors.textSecondary, fontSize: 14 }}>{book.author}</Text>

            <View style={styles.badgesRow}>
              <View style={[styles.badge, { backgroundColor: colors.surface }]}>
                <Text style={{ color: colors.textSecondary, fontSize: 11, fontWeight: '700' }}>
                  {book.format}
                </Text>
              </View>
              <View style={[styles.badge, { backgroundColor: colors.surface }]}>
                <Text style={{ color: colors.primary, fontSize: 11, fontWeight: '700' }}>
                  {book.status}
                </Text>
              </View>
              {book.rating ? (
                <TouchableOpacity
                  onPress={() => setRatingOpen(true)}
                  style={[styles.badge, { backgroundColor: colors.surface }]}
                >
                  <Text style={{ color: '#F59E0B', fontSize: 11, fontWeight: '700' }}>
                    ★ {book.rating.toFixed(1)}
                  </Text>
                </TouchableOpacity>
              ) : null}
              {completedReadsCount > 0 ? (
                <TouchableOpacity
                  onPress={() => setDatesReadOpen(true)}
                  style={[styles.badge, { backgroundColor: `${colors.primary}18` }]}
                >
                  <Text style={{ color: colors.primary, fontSize: 11, fontWeight: '700' }}>
                    Read {completedReadsCount}×
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>

            <TouchableOpacity
              onPress={() => navigation.navigate('ReadingTimer', { bookId: book.localId })}
              style={[styles.continueBtn, { backgroundColor: colors.primary }]}
            >
              <Ionicons name="play" size={16} color="#FFF" />
              <Text style={styles.continueText}>Continue reading</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Secondary Actions */}
        <View style={styles.actionRow}>
          <TouchableOpacity
            onPress={() => setAddSessionOpen(true)}
            style={[styles.secondaryBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <Ionicons name="add-circle-outline" size={17} color={colors.primary} />
            <Text style={{ color: colors.text, fontSize: 12, fontWeight: '600' }}>Session</Text>
          </TouchableOpacity>
          {book.status !== 'FINISHED' && (
            <TouchableOpacity
              onPress={() => markStatus('FINISHED')}
              style={[styles.secondaryBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <Ionicons name="checkmark-circle-outline" size={17} color={colors.success} />
              <Text style={{ color: colors.text, fontSize: 12, fontWeight: '600' }}>Finish</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            onPress={() => setRatingOpen(true)}
            style={[styles.secondaryBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <Ionicons name="star-outline" size={17} color="#F59E0B" />
            <Text style={{ color: colors.text, fontSize: 12, fontWeight: '600' }}>Rate</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={handleExportPdf}
            style={[styles.secondaryBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <Ionicons name="document-outline" size={17} color={colors.accent} />
            <Text style={{ color: colors.text, fontSize: 12, fontWeight: '600' }}>PDF</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() =>
              Share.share({
                message: `📚 ${book.title} by ${book.author} — ${pct}% (${book.currentPage}/${book.totalPages} pages), ${formatReadableDuration(totalBookTimeMs)} read${book.rating ? ` • ★ ${book.rating.toFixed(1)}/5` : ''}`,
              })
            }
            style={[styles.secondaryBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <Ionicons name="share-outline" size={17} color={colors.primary} />
            <Text style={{ color: colors.text, fontSize: 12, fontWeight: '600' }}>Share</Text>
          </TouchableOpacity>
        </View>

        {/* Progress & Finish ETA Card */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.cardHeader}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>Progress & ETA</Text>
            <Text style={{ color: colors.primary, fontWeight: '700' }}>{pct}%</Text>
          </View>
          <View style={[styles.progressTrack, { backgroundColor: colors.cardMuted }]}>
            <View style={[styles.progressFill, { width: `${pct}%`, backgroundColor: colors.primary }]} />
          </View>
          <View style={styles.metricsGrid}>
            <View style={styles.metricItem}>
              <Text style={[styles.metricVal, { color: colors.text }]}>
                {book.currentPage}/{book.totalPages || '?'}
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: 11 }}>
                {book.isPercentageMode ? 'Percent' : 'Pages'}
              </Text>
            </View>
            <View style={styles.metricItem}>
              <Text style={[styles.metricVal, { color: colors.text }]}>
                {formatReadableDuration(totalBookTimeMs)}
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: 11 }}>Time Read</Text>
            </View>
            <View style={styles.metricItem}>
              <Text style={[styles.metricVal, { color: colors.text }]}>
                {speed > 0 ? `${speed} p/h` : '—'}
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: 11 }}>Speed</Text>
            </View>
            <View style={styles.metricItem}>
              <Text style={[styles.metricVal, { color: colors.success }]}>
                {etaMs ? formatReadableDuration(etaMs) : '—'}
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: 11 }}>Finish ETA</Text>
            </View>
          </View>
        </View>

        {/* Reading Dates & Read Count Card */}
        <TouchableOpacity
          onPress={() => setDatesReadOpen(true)}
          activeOpacity={0.85}
          style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <View style={styles.cardHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
              <Ionicons name="time-outline" size={17} color={colors.primary} />
              <Text style={[styles.cardTitle, { color: colors.text }]}>Reading Dates</Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={[styles.badge, { backgroundColor: `${colors.primary}18` }]}>
                <Text style={{ color: colors.primary, fontSize: 11, fontWeight: '700' }}>
                  {completedReadsCount > 0
                    ? `Read ${completedReadsCount} ${completedReadsCount === 1 ? 'time' : 'times'}`
                    : 'Add dates'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
            </View>
          </View>

          <View style={{ gap: 4 }}>
            <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
              Started reading{' '}
              <Text style={{ color: colors.text, fontWeight: '600' }}>
                {displayStartedAt ? formatLongDate(displayStartedAt) : 'Not set'}
              </Text>
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
              Finished reading{' '}
              <Text style={{ color: colors.text, fontWeight: '700' }}>
                {displayFinishedAt ? formatLongDate(displayFinishedAt) : 'Not finished'}
              </Text>
            </Text>
            {readRecords.length > 1 ? (
              <Text style={{ color: colors.primary, fontSize: 11, fontWeight: '600', marginTop: 2 }}>
                {readRecords.length} read records saved • Tap to view or edit all
              </Text>
            ) : null}
          </View>
        </TouchableOpacity>

        {/* End Date Goal & Borrow/Lend */}
        <View style={styles.twoBtnRow}>
          <TouchableOpacity
            onPress={() => setEndGoalModalOpen(true)}
            style={[styles.infoTile, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <Ionicons name="calendar-outline" size={18} color={colors.primary} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontWeight: '600', fontSize: 13 }}>
                End Date Goal
              </Text>
              <Text numberOfLines={1} style={{ color: colors.textSecondary, fontSize: 11 }}>
                {endGoalPace
                  ? book.isPercentageMode
                    ? `${endGoalPace.pagesPerDay}%/day`
                    : `${endGoalPace.pagesPerDay}p/day (${endGoalPace.minutesPerDay}m/day)`
                  : 'Set target finish date'}
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              setBorrowedFrom(book.borrowedFrom || '');
              setLentTo(book.lentTo || '');
              setBorrowModalOpen(true);
            }}
            style={[styles.infoTile, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <Ionicons name="swap-horizontal-outline" size={18} color={colors.accent} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontWeight: '600', fontSize: 13 }}>
                Borrow / Lend
              </Text>
              <Text numberOfLines={1} style={{ color: colors.textSecondary, fontSize: 11 }}>
                {book.borrowedFrom
                  ? `From: ${book.borrowedFrom}`
                  : book.lentTo
                    ? `To: ${book.lentTo}`
                    : 'Not borrowed/lent'}
              </Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Journal & Sessions Switcher */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, paddingVertical: 4 }}
        >
          {(
            [
              ['SESSIONS', `Sessions (${bookSessions.length})`],
              ['QUOTES', `Quotes (${quotes.length})`],
              ['THOUGHTS', `Thoughts (${thoughts.length})`],
              ['WORDS', `Words (${definitions.length})`],
              ['CHARACTERS', `Characters (${characters.length})`],
            ] as Array<[DetailTab, string]>
          ).map(([tab, label]) => {
            const active = activeTab === tab;
            return (
              <TouchableOpacity
                key={tab}
                onPress={() => {
                  if (
                    Platform.OS === 'android' &&
                    !(globalThis as { nativeFabricUIManager?: unknown }).nativeFabricUIManager &&
                    UIManager.setLayoutAnimationEnabledExperimental
                  ) {
                    try {
                      UIManager.setLayoutAnimationEnabledExperimental(true);
                    } catch (err) {
                      if (__DEV__) console.warn('[LeafLog:BookDetailLayoutAnimation]', err);
                    }
                  }
                  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                  setActiveTab(tab);
                }}
                style={[
                  styles.tabPill,
                  {
                    backgroundColor: active ? colors.primary : colors.surface,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text style={{ color: active ? '#FFF' : colors.text, fontWeight: '600', fontSize: 13 }}>
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {activeTab !== 'SESSIONS' && (
          <TouchableOpacity
            onPress={() =>
              setCaptureKind(
                activeTab === 'QUOTES'
                  ? 'QUOTE'
                  : activeTab === 'THOUGHTS'
                    ? 'THOUGHT'
                    : activeTab === 'WORDS'
                      ? 'WORD'
                      : 'CHARACTER'
              )
            }
            style={[styles.addJournalBtn, { borderColor: colors.primary }]}
          >
            <Ionicons name="add" size={18} color={colors.primary} />
            <Text style={{ color: colors.primary, fontWeight: '700' }}>
              Add {activeTab.toLowerCase().slice(0, -1)}
            </Text>
          </TouchableOpacity>
        )}

        {/* Tab List Content */}
        {activeTab === 'SESSIONS' &&
          (bookSessions.length === 0 ? (
            <Text style={[styles.emptyTab, { color: colors.textMuted }]}>
              No reading sessions yet. Tap Continue reading or Add Session.
            </Text>
          ) : (
            bookSessions.map((s) => (
              <View
                key={s.localId}
                style={[styles.itemCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: 14 }}>
                    {formatReadableDuration(s.readTimeMs)} • +{s.pagesRead}
                    {book.isPercentageMode ? '%' : ' pages'}
                  </Text>
                  <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                    {book.isPercentageMode ? `${s.startPage}% → ${s.endPage}%` : `p.${s.startPage} → p.${s.endPage}`} • {formatShortDate(s.startDate)}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={async () => {
                    await SessionRepo.softDelete(s.localId);
                    await refreshAll(['sessions', 'goals']);
                    await loadExtras();
                  }}
                >
                  <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
                </TouchableOpacity>
              </View>
            ))
          ))}

        {activeTab === 'QUOTES' &&
          (quotes.length === 0 ? (
            <Text style={[styles.emptyTab, { color: colors.textMuted }]}>No quotes saved yet.</Text>
          ) : (
            quotes.map((q) => (
              <View
                key={q.localId}
                style={[styles.itemCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                <View style={{ flex: 1, gap: 4 }}>
                  {q.title ? (
                    <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '700' }}>{q.title}</Text>
                  ) : null}
                  <Text style={{ color: colors.text, fontSize: 14, fontStyle: 'italic' }}>
                    “{q.text}”
                  </Text>
                  {q.localPhotoPath ? (
                    <Image source={{ uri: q.localPhotoPath }} style={{ width: 90, height: 60, borderRadius: 6, marginTop: 4 }} />
                  ) : null}
                  <Text style={{ color: colors.textMuted, fontSize: 11 }}>
                    {q.pageNumber ? `Page ${q.pageNumber} • ` : ''}
                    {formatShortDate(q.dateAdded)}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={async () => {
                    await JournalRepo.deleteQuote(q.localId);
                    await loadExtras();
                  }}
                >
                  <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
                </TouchableOpacity>
              </View>
            ))
          ))}

        {activeTab === 'THOUGHTS' &&
          (thoughts.length === 0 ? (
            <Text style={[styles.emptyTab, { color: colors.textMuted }]}>No thoughts saved yet.</Text>
          ) : (
            thoughts.map((t) => (
              <View
                key={t.localId}
                style={[styles.itemCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                <View style={{ flex: 1, gap: 4 }}>
                  {t.title ? (
                    <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '700' }}>{t.title}</Text>
                  ) : null}
                  <Text style={{ color: colors.text, fontSize: 14 }}>{t.text}</Text>
                  <Text style={{ color: colors.textMuted, fontSize: 11 }}>
                    {t.pageNumber ? `Page ${t.pageNumber} • ` : ''}
                    {formatShortDate(t.dateAdded)}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={async () => {
                    await JournalRepo.deleteThought(t.localId);
                    await loadExtras();
                  }}
                >
                  <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
                </TouchableOpacity>
              </View>
            ))
          ))}

        {activeTab === 'WORDS' &&
          (definitions.length === 0 ? (
            <Text style={[styles.emptyTab, { color: colors.textMuted }]}>No vocabulary words saved yet.</Text>
          ) : (
            definitions.map((d) => (
              <View
                key={d.localId}
                style={[styles.itemCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15 }}>
                    {d.word}{' '}
                    <Text style={{ color: colors.textMuted, fontWeight: '400', fontSize: 12 }}>
                      {[d.partOfSpeech, d.phonetic].filter(Boolean).join(' ')}
                    </Text>
                  </Text>
                  <Text style={{ color: colors.textSecondary, fontSize: 13 }}>{d.definition}</Text>
                </View>
                <TouchableOpacity
                  onPress={async () => {
                    await JournalRepo.deleteDefinition(d.localId);
                    await loadExtras();
                  }}
                >
                  <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
                </TouchableOpacity>
              </View>
            ))
          ))}

        {activeTab === 'CHARACTERS' &&
          (characters.length === 0 ? (
            <Text style={[styles.emptyTab, { color: colors.textMuted }]}>No characters added yet.</Text>
          ) : (
            characters.map((c) => (
              <View
                key={c.localId}
                style={[styles.itemCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: 14 }}>
                    {c.name}{' '}
                    <Text style={{ color: colors.primary, fontSize: 11 }}>({c.role})</Text>
                  </Text>
                  {c.notes ? (
                    <Text style={{ color: colors.textSecondary, fontSize: 13 }}>{c.notes}</Text>
                  ) : null}
                </View>
                <TouchableOpacity
                  onPress={async () => {
                    await JournalRepo.deleteCharacter(c.localId);
                    await loadExtras();
                  }}
                >
                  <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
                </TouchableOpacity>
              </View>
            ))
          ))}
      </ScrollView>

      {/* Book Options Modal */}
      <Modal
        visible={optionsOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setOptionsOpen(false)}
      >
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={() => setOptionsOpen(false)}
        >
          <View
            style={[
              styles.optionsCard,
              {
                backgroundColor: colors.surfaceElevated,
                paddingBottom: Math.max(24, insets.bottom + 16),
              },
            ]}
          >
            <TouchableOpacity
              onPress={() => {
                setOptionsOpen(false);
                setEditOpen(true);
              }}
              style={styles.optRow}
            >
              <Ionicons name="create-outline" size={20} color={colors.text} />
              <Text style={{ color: colors.text, fontSize: 15 }}>Edit book & spine</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => markStatus('FINISHED')} style={styles.optRow}>
              <Ionicons name="checkmark-circle-outline" size={20} color={colors.success} />
              <Text style={{ color: colors.text, fontSize: 15 }}>Mark as Finished</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => markStatus('DNF')} style={styles.optRow}>
              <Ionicons name="pause-circle-outline" size={20} color={colors.warning} />
              <Text style={{ color: colors.text, fontSize: 15 }}>Did Not Finish (DNF)</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={async () => {
                const res = await BookRepo.restartReading(book.localId, Date.now());
                patchBookInState(res.book);
                setReadRecords(res.records);
                if (book.status === 'FINISHED') {
                  await refreshAll(['goals']);
                }
                setOptionsOpen(false);
              }}
              style={styles.optRow}
            >
              <Ionicons name="refresh-outline" size={20} color={colors.primary} />
              <Text style={{ color: colors.text, fontSize: 15 }}>Restart / Read again</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleDeleteBook} style={styles.optRow}>
              <Ionicons name="trash-outline" size={20} color={colors.danger} />
              <Text style={{ color: colors.danger, fontSize: 15 }}>Delete book</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Borrow / Lend Modal */}
      <Modal
        visible={borrowModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setBorrowModalOpen(false)}
      >
        <View style={styles.centerBackdrop}>
          <View style={[styles.dialogCard, { backgroundColor: colors.surfaceElevated }]}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>Borrowed / Lent Tracking</Text>
            <TextInput
              value={borrowedFrom}
              onChangeText={setBorrowedFrom}
              placeholder="Borrowed from (name)..."
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }]}
            />
            <TextInput
              value={lentTo}
              onChangeText={setLentTo}
              placeholder="Lent to (name)..."
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }]}
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity
                onPress={() => setBorrowModalOpen(false)}
                style={[styles.dialogBtn, { backgroundColor: colors.surface }]}
              >
                <Text style={{ color: colors.text }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={async () => {
                  const updated = await BookRepo.upsert({
                    ...book,
                    borrowedFrom: borrowedFrom.trim() || undefined,
                    lentTo: lentTo.trim() || undefined,
                  });
                  patchBookInState(updated);
                  setBorrowModalOpen(false);
                }}
                style={[styles.dialogBtn, { backgroundColor: colors.primary }]}
              >
                <Text style={{ color: '#FFF', fontWeight: '700' }}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* End Date Goal Modal */}
      <Modal
        visible={endGoalModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setEndGoalModalOpen(false)}
      >
        <View style={styles.centerBackdrop}>
          <View style={[styles.dialogCard, { backgroundColor: colors.surfaceElevated }]}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>
              Finish in how many days?
            </Text>
            <TextInput
              value={daysInput}
              onChangeText={setDaysInput}
              keyboardType="number-pad"
              style={[styles.input, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }]}
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity
                onPress={() => setEndGoalModalOpen(false)}
                style={[styles.dialogBtn, { backgroundColor: colors.surface }]}
              >
                <Text style={{ color: colors.text }}>Cancel</Text>
              </TouchableOpacity>
              {book.targetEndDate ? (
                <TouchableOpacity
                  onPress={async () => {
                    const updated = await BookRepo.upsert({
                      ...book,
                      targetEndDate: undefined,
                    });
                    patchBookInState(updated);
                    setEndGoalModalOpen(false);
                  }}
                  style={[styles.dialogBtn, { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.danger }]}
                >
                  <Text style={{ color: colors.danger, fontWeight: '700' }}>Clear</Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity
                onPress={async () => {
                  const days = Math.max(1, parseInt(daysInput || '14', 10) || 14);
                  const target = new Date();
                  target.setDate(target.getDate() + days);
                  const updated = await BookRepo.upsert({
                    ...book,
                    targetEndDate: target.getTime(),
                  });
                  patchBookInState(updated);
                  setEndGoalModalOpen(false);
                }}
                style={[styles.dialogBtn, { backgroundColor: colors.primary }]}
              >
                <Text style={{ color: '#FFF', fontWeight: '700' }}>Set Goal</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <AddBookModal
        visible={editOpen}
        editingBook={book}
        onClose={() => setEditOpen(false)}
        onSaved={() => {}}
      />

      <AddSessionModal
        visible={addSessionOpen}
        book={book}
        onClose={() => setAddSessionOpen(false)}
        onSaved={loadExtras}
      />

      <QuickCaptureModal
        visible={captureKind !== null}
        kind={captureKind || 'QUOTE'}
        bookId={book.localId}
        defaultPage={book.currentPage}
        onClose={() => setCaptureKind(null)}
        onSaved={loadExtras}
      />

      <RatingModal
        visible={ratingOpen}
        book={book}
        existingRatings={ratings}
        onClose={() => setRatingOpen(false)}
        onSaved={() => {
          refreshAll(['books']);
          loadExtras();
        }}
      />

      <DatesReadModal
        visible={datesReadOpen}
        book={book}
        onClose={() => setDatesReadOpen(false)}
        onUpdated={(updatedBook, nextRecords) => {
          patchBookInState(updatedBook);
          setReadRecords(nextRecords);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
  },
  topTitle: { fontSize: 17, fontWeight: '700' },
  scrollBody: { padding: 16, gap: 14 },
  hero: { flexDirection: 'row', gap: 14 },
  title: { fontSize: 20, fontWeight: '800' },
  badgesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  continueBtn: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 22,
  },
  continueText: { color: '#FFF', fontWeight: '700', fontSize: 14 },
  actionRow: { flexDirection: 'row', gap: 8 },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  card: {
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    gap: 10,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 15, fontWeight: '700' },
  progressTrack: { height: 8, borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 4 },
  metricsGrid: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  metricItem: { alignItems: 'center', flex: 1 },
  metricVal: { fontSize: 14, fontWeight: '700' },
  twoBtnRow: { flexDirection: 'row', gap: 10 },
  infoTile: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  tabPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 18,
    borderWidth: 1,
  },
  addJournalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  emptyTab: { textAlign: 'center', paddingVertical: 24, fontSize: 13 },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.48)',
    justifyContent: 'flex-end',
  },
  optionsCard: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 20,
    gap: 8,
  },
  optRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  centerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    padding: 24,
  },
  dialogCard: { borderRadius: 18, padding: 18, gap: 12 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15 },
  dialogBtn: { flex: 1, paddingVertical: 11, borderRadius: 10, alignItems: 'center' },
});
