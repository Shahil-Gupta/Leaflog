import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Easing,
  Image,
  Modal,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import { BookRepo } from '../db/repositories';
import { useAppData } from '../context/AppDataContext';
import { useTheme } from '../theme/ThemeContext';
import { formatReadableDuration, formatStopwatch } from '../utils/ids';
import { logDevWarning } from '../utils/devLog';
import { SaveSessionResult, saveReadingSessionFlow } from '../services/gamification';
import { QuickCaptureModal, CaptureKind } from '../components/QuickCaptureModal';
import { EndReadingModal } from '../components/EndReadingModal';
import { BookCover } from '../components/BookCover';

const STALE_TIMER_GAP_MS = 4 * 60 * 60 * 1000; // 4 hours
const STALE_TIMER_CAP_MS = 2 * 60 * 60 * 1000; // Cap added forgotten time at 2 hours

const AMBIENT_TRACKS: Array<{ label: string; icon: string; source: number | null }> = [
  { label: 'Off', icon: 'volume-mute-outline', source: null },
  { label: 'Light Rain', icon: 'rainy-outline', source: require('../../assets/sounds/rain.wav') },
  { label: 'Fireplace', icon: 'flame-outline', source: require('../../assets/sounds/fireplace.wav') },
  { label: 'Coffee Shop', icon: 'cafe-outline', source: require('../../assets/sounds/coffeeshop.wav') },
  { label: 'Forest', icon: 'leaf-outline', source: require('../../assets/sounds/forest.wav') },
];

const COUNTDOWN_PRESETS = [15, 25, 45, 60];

interface TimerClockProps {
  isPaused: boolean;
  clockEpoch: number;
  accumulatedRef: React.MutableRefObject<number>;
  lastResumedRef: React.MutableRefObject<number | null>;
  countdownTargetMs: number | null;
  onCountdownReached: () => void;
  pulseAnim: Animated.Value;
  borderColor: string;
}

const TimerClockDisplay = React.memo(function TimerClockDisplay({
  isPaused,
  clockEpoch,
  accumulatedRef,
  lastResumedRef,
  countdownTargetMs,
  onCountdownReached,
  pulseAnim,
  borderColor,
}: TimerClockProps) {
  const getElapsed = useCallback(() => {
    if (!isPaused && lastResumedRef.current !== null) {
      return accumulatedRef.current + (Date.now() - lastResumedRef.current);
    }
    return accumulatedRef.current;
  }, [isPaused, accumulatedRef, lastResumedRef]);

  const [displayMs, setDisplayMs] = useState<number>(() => getElapsed());

  useEffect(() => {
    setDisplayMs(getElapsed());
    if (isPaused) return;

    const id = setInterval(() => {
      const total = getElapsed();
      setDisplayMs(total);
      if (countdownTargetMs !== null && total >= countdownTargetMs) {
        onCountdownReached();
      }
    }, 250);

    return () => clearInterval(id);
  }, [isPaused, clockEpoch, countdownTargetMs, getElapsed, onCountdownReached]);

  const countdownRemaining =
    countdownTargetMs !== null ? Math.max(0, countdownTargetMs - displayMs) : null;

  return (
    <View style={styles.timerWrap}>
      <Animated.View
        style={[
          styles.timerRing,
          {
            borderColor,
            transform: [{ scale: pulseAnim }],
          },
        ]}
      >
        <Text style={styles.stopwatch}>{formatStopwatch(displayMs)}</Text>
        <Text style={styles.timerStatus}>{isPaused ? 'PAUSED' : 'READING'}</Text>
        {countdownRemaining !== null && (
          <Text style={styles.countdownTag}>
            Countdown: {formatStopwatch(countdownRemaining)}
          </Text>
        )}
      </Animated.View>
    </View>
  );
});

export function ReadingTimerScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const insets = useSafeAreaInsets();
  const { bookId } = route.params as { bookId: string };
  const { colors } = useTheme();
  const { books, activeTimer, persistActiveTimer, patchBookInState, applySessionResult } = useAppData();

  const book = useMemo(
    () => books.find((b) => b.localId === bookId) || null,
    [books, bookId]
  );

  const [isPaused, setIsPaused] = useState(true);
  const [clockEpoch, setClockEpoch] = useState(0);
  const startedAtRef = useRef<number>(Date.now());
  const accumulatedRef = useRef<number>(0);
  const lastResumedRef = useRef<number | null>(null);
  const startPageRef = useRef<number>(book?.currentPage ?? 0);
  const initializedBookRef = useRef<string | null>(null);

  const [captureKind, setCaptureKind] = useState<CaptureKind | null>(null);
  const [pagePromptOpen, setPagePromptOpen] = useState(false);
  const [pageDraft, setPageDraft] = useState('');
  const [endModalOpen, setEndModalOpen] = useState(false);
  const [endModalElapsedMs, setEndModalElapsedMs] = useState(0);
  const [celebrationResult, setCelebrationResult] = useState<SaveSessionResult | null>(null);

  const [ambientIdx, setAmbientIdx] = useState(0);
  const loadedTrackIdxRef = useRef<number>(0);
  const [countdownModalOpen, setCountdownModalOpen] = useState(false);
  const [countdownTargetMs, setCountdownTargetMs] = useState<number | null>(null);
  const countdownFiredRef = useRef(false);

  const getCurrentElapsedMs = useCallback(() => {
    if (!isPaused && lastResumedRef.current !== null) {
      return accumulatedRef.current + (Date.now() - lastResumedRef.current);
    }
    return accumulatedRef.current;
  }, [isPaused]);

  const handleCountdownReached = useCallback(() => {
    if (countdownFiredRef.current) return;
    countdownFiredRef.current = true;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch((err) =>
      logDevWarning('timerCountdownHaptics', err)
    );
    Alert.alert('Timer Complete', 'Your reading countdown goal was reached!');
  }, []);

  // Breathing animation for timer ring
  const pulseAnim = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (isPaused) {
      pulseAnim.stopAnimation();
      Animated.timing(pulseAnim, {
        toValue: 1,
        duration: 250,
        useNativeDriver: true,
      }).start();
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.045,
          duration: 1900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [isPaused, pulseAnim]);

  // Ambient Audio Player (expo-audio): only call replace() when track changes
  const audioPlayer = useAudioPlayer(null);
  useEffect(() => {
    setAudioModeAsync({
      playsInSilentMode: true,
      interruptionMode: 'mixWithOthers',
    }).catch((err) => logDevWarning('timerAudioMode', err));
  }, []);

  useEffect(() => {
    const track = AMBIENT_TRACKS[ambientIdx];
    try {
      if (!track?.source) {
        loadedTrackIdxRef.current = 0;
        audioPlayer.pause();
        return;
      }
      if (loadedTrackIdxRef.current !== ambientIdx) {
        audioPlayer.replace(track.source);
        audioPlayer.loop = true;
        audioPlayer.volume = 0.55;
        loadedTrackIdxRef.current = ambientIdx;
      }
      if (isPaused) {
        audioPlayer.pause();
      } else {
        audioPlayer.play();
      }
    } catch (err) {
      logDevWarning('timerAudioPlayback', err);
    }
  }, [ambientIdx, isPaused, audioPlayer]);

  const startFreshTimerForBook = useCallback(
    (targetBook: NonNullable<typeof book>) => {
      const now = Date.now();
      startedAtRef.current = now;
      accumulatedRef.current = 0;
      lastResumedRef.current = now;
      startPageRef.current = targetBook.currentPage;
      setIsPaused(false);
      setClockEpoch((e) => e + 1);
      persistActiveTimer({
        bookId: targetBook.localId,
        startedAtMs: now,
        accumulatedMs: 0,
        lastResumedAtMs: now,
        isPaused: false,
        startPage: targetBook.currentPage,
      }).catch((err) => logDevWarning('persistFreshTimer', err));
    },
    [persistActiveTimer]
  );

  // Restore or initialize persisted active timer safely (without overwriting another book or silently saving multi-day gaps)
  useEffect(() => {
    if (!book) return;
    if (initializedBookRef.current === book.localId) return;
    initializedBookRef.current = book.localId;

    if (activeTimer && activeTimer.bookId === book.localId) {
      startedAtRef.current = activeTimer.startedAtMs;
      startPageRef.current = activeTimer.startPage;

      const unpausedGap =
        !activeTimer.isPaused && activeTimer.lastResumedAtMs
          ? Math.max(0, Date.now() - activeTimer.lastResumedAtMs)
          : 0;

      if (unpausedGap > STALE_TIMER_GAP_MS) {
        const totalElapsed = activeTimer.accumulatedMs + unpausedGap;
        accumulatedRef.current = activeTimer.accumulatedMs;
        lastResumedRef.current = null;
        setIsPaused(true);
        setClockEpoch((e) => e + 1);

        Alert.alert(
          'Timer Left Running',
          `Your timer for "${book.title}" was left running for ${formatReadableDuration(totalElapsed)}. How would you like to handle the elapsed time?`,
          [
            {
              text: 'Discard',
              style: 'destructive',
              onPress: () => startFreshTimerForBook(book),
            },
            {
              text: 'Cap at 2h',
              onPress: () => {
                const capped = Math.min(
                  totalElapsed,
                  activeTimer.accumulatedMs + STALE_TIMER_CAP_MS
                );
                accumulatedRef.current = capped;
                lastResumedRef.current = null;
                setIsPaused(true);
                setClockEpoch((e) => e + 1);
                persistActiveTimer({
                  bookId: book.localId,
                  startedAtMs: startedAtRef.current,
                  accumulatedMs: capped,
                  lastResumedAtMs: null,
                  isPaused: true,
                  startPage: startPageRef.current,
                }).catch((err) => logDevWarning('persistCappedTimer', err));
              },
            },
            {
              text: 'Keep All',
              onPress: () => {
                accumulatedRef.current = totalElapsed;
                lastResumedRef.current = null;
                setIsPaused(true);
                setClockEpoch((e) => e + 1);
                persistActiveTimer({
                  bookId: book.localId,
                  startedAtMs: startedAtRef.current,
                  accumulatedMs: totalElapsed,
                  lastResumedAtMs: null,
                  isPaused: true,
                  startPage: startPageRef.current,
                }).catch((err) => logDevWarning('persistKeptTimer', err));
              },
            },
          ],
          { cancelable: false }
        );
        return;
      }

      accumulatedRef.current = activeTimer.accumulatedMs;
      lastResumedRef.current = activeTimer.lastResumedAtMs;
      setIsPaused(activeTimer.isPaused);
      setClockEpoch((e) => e + 1);
      return;
    }

    if (activeTimer && activeTimer.bookId !== book.localId) {
      const otherBook = books.find((b) => b.localId === activeTimer.bookId);
      const otherElapsed =
        activeTimer.accumulatedMs +
        (!activeTimer.isPaused && activeTimer.lastResumedAtMs
          ? Math.max(0, Date.now() - activeTimer.lastResumedAtMs)
          : 0);

      if (otherBook && (!activeTimer.isPaused || otherElapsed > 5000)) {
        accumulatedRef.current = 0;
        lastResumedRef.current = null;
        setIsPaused(true);
        setClockEpoch((e) => e + 1);

        Alert.alert(
          'Active Timer Running',
          `You already have a reading timer running for "${otherBook.title}" (${formatReadableDuration(otherElapsed)}).`,
          [
            {
              text: 'Keep Previous Timer',
              style: 'cancel',
              onPress: () => navigation.goBack(),
            },
            {
              text: 'Discard & Start New',
              style: 'destructive',
              onPress: () => startFreshTimerForBook(book),
            },
          ],
          { cancelable: false }
        );
        return;
      }
    }

    startFreshTimerForBook(book);
  }, [book, activeTimer, books, navigation, persistActiveTimer, startFreshTimerForBook]);

  if (!book) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.text }}>Book not found.</Text>
      </View>
    );
  }

  const togglePause = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch((err) =>
      logDevWarning('timerToggleHaptics', err)
    );
    if (isPaused) {
      const now = Date.now();
      lastResumedRef.current = now;
      setIsPaused(false);
      setClockEpoch((e) => e + 1);
      await persistActiveTimer({
        bookId: book.localId,
        startedAtMs: startedAtRef.current,
        accumulatedMs: accumulatedRef.current,
        lastResumedAtMs: now,
        isPaused: false,
        startPage: startPageRef.current,
      });
    } else {
      const now = Date.now();
      if (lastResumedRef.current !== null) {
        accumulatedRef.current += Math.max(0, now - lastResumedRef.current);
      }
      lastResumedRef.current = null;
      setIsPaused(true);
      setClockEpoch((e) => e + 1);
      await persistActiveTimer({
        bookId: book.localId,
        startedAtMs: startedAtRef.current,
        accumulatedMs: accumulatedRef.current,
        lastResumedAtMs: null,
        isPaused: true,
        startPage: startPageRef.current,
      });
    }
  };

  const handleStopPress = () => {
    setEndModalElapsedMs(getCurrentElapsedMs());
    setEndModalOpen(true);
  };

  const handleUpdateMidSessionPage = async () => {
    try {
      const val = Math.max(0, parseInt(pageDraft || '0', 10) || 0);
      const clamped = book.totalPages > 0 ? Math.min(book.totalPages, val) : val;
      const updated = await BookRepo.upsert({ ...book, currentPage: clamped });
      patchBookInState(updated);
      setPagePromptOpen(false);
    } catch (e: any) {
      Alert.alert('Update Failed', e?.message || 'Could not update page number.');
    }
  };

  const handleSaveSession = async (endPage: number, markFinished: boolean) => {
    try {
      audioPlayer.pause();
    } catch (err) {
      logDevWarning('timerAudioPause', err);
    }

    try {
      const finalElapsed = getCurrentElapsedMs();
      const result = await saveReadingSessionFlow({
        book,
        startDate: startedAtRef.current,
        endDate: Date.now(),
        readTimeMs: Math.max(1000, finalElapsed),
        startPage: startPageRef.current,
        endPage,
        markFinished,
      });

      await persistActiveTimer(null);
      applySessionResult(result);
      setEndModalOpen(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch((err) =>
        logDevWarning('timerHaptics', err)
      );
      setCelebrationResult(result);
    } catch (e: any) {
      Alert.alert('Save Failed', e?.message || 'Could not save reading session.');
    }
  };

  const handleDiscardSession = async () => {
    try {
      audioPlayer.pause();
    } catch (err) {
      logDevWarning('timerDiscardPause', err);
    }
    await persistActiveTimer(null);
    setEndModalOpen(false);
    navigation.goBack();
  };

  const handleShareSession = async () => {
    if (!celebrationResult) return;
    try {
      const { session, updatedBook, updatedProfile } = celebrationResult;
      const pct =
        updatedBook.totalPages > 0
          ? Math.round((updatedBook.currentPage / updatedBook.totalPages) * 100)
          : 0;
      const unitLabel = updatedBook.isPercentageMode ? '%' : ' pages';
      await Share.share({
        message: `Just read "${updatedBook.title}" for ${formatReadableDuration(session.readTimeMs)} (+${session.pagesRead}${unitLabel}, ${pct}% complete) on LeafLog! 🔥 ${updatedProfile.currentStreak}-day streak • Level ${updatedProfile.level}`,
      });
    } catch (e: any) {
      Alert.alert('Share Failed', e?.message || 'Could not open share sheet.');
    }
  };

  const coverUri = book.localCoverPath || book.coverUrl;
  const currentTrack = AMBIENT_TRACKS[ambientIdx];

  return (
    <View style={[styles.container, { paddingBottom: Math.max(24, insets.bottom + 16) }]}>
      {coverUri ? (
        <Image source={{ uri: coverUri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
      ) : (
        <View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: book.spineColorHex || '#1E293B' },
          ]}
        />
      )}
      <BlurView intensity={80} tint="dark" style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(10,14,20,0.56)' }]} />

      {/* Top Bar */}
      <View style={[styles.topBar, { paddingTop: Math.max(16, insets.top + 8) }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="chevron-down" size={26} color="#FFF" />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => {
            setPageDraft(String(book.currentPage));
            setPagePromptOpen(true);
          }}
          style={styles.pagePill}
        >
          <Ionicons name="bookmark-outline" size={14} color="#FFF" />
          <Text style={styles.pagePillText}>
            {book.totalPages > 0
              ? book.isPercentageMode
                ? `${book.currentPage}%`
                : `${book.currentPage} / ${book.totalPages}`
              : `Page ${book.currentPage}`}
          </Text>
          <Ionicons name="pencil" size={12} color="rgba(255,255,255,0.8)" />
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setCountdownModalOpen(true)}
          style={styles.backBtn}
        >
          <Ionicons
            name="hourglass-outline"
            size={22}
            color={countdownTargetMs ? colors.primaryLight : '#FFF'}
          />
        </TouchableOpacity>
      </View>

      {/* Book Mini Header */}
      <View style={styles.bookHeader}>
        <BookCover book={book} width={68} height={100} borderRadius={8} />
        <Text numberOfLines={2} style={styles.bookTitle}>
          {book.title}
        </Text>
        <Text numberOfLines={1} style={styles.bookAuthor}>
          {book.author}
        </Text>
      </View>

      {/* Isolated Breathing Stopwatch (prevents full-screen BlurView re-renders every tick) */}
      <TimerClockDisplay
        isPaused={isPaused}
        clockEpoch={clockEpoch}
        accumulatedRef={accumulatedRef}
        lastResumedRef={lastResumedRef}
        countdownTargetMs={countdownTargetMs}
        onCountdownReached={handleCountdownReached}
        pulseAnim={pulseAnim}
        borderColor={isPaused ? 'rgba(255,255,255,0.28)' : colors.primary}
      />

      {/* 2x2 Quick Capture Grid */}
      <View style={styles.captureGrid}>
        {(
          [
            ['QUOTE', 'Quote', 'format-quote-close'],
            ['CHARACTER', 'Character', 'account-outline'],
            ['THOUGHT', 'Thought', 'lightbulb-outline'],
            ['WORD', 'Word', 'alphabetical'],
          ] as Array<[CaptureKind, string, string]>
        ).map(([kind, label, icon]) => (
          <TouchableOpacity
            key={kind}
            onPress={() => setCaptureKind(kind)}
            style={styles.captureTile}
          >
            <MaterialCommunityIcons name={icon as any} size={20} color="#FFF" />
            <Text style={styles.captureLabel}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Ambient Sound Bar */}
      <View style={styles.ambientBar}>
        <TouchableOpacity
          onPress={() =>
            setAmbientIdx((i) => (i - 1 + AMBIENT_TRACKS.length) % AMBIENT_TRACKS.length)
          }
          style={styles.ambientStep}
        >
          <Ionicons name="chevron-back" size={18} color="#FFF" />
        </TouchableOpacity>
        <View style={styles.ambientCenter}>
          <Ionicons
            name={currentTrack.icon as any}
            size={16}
            color={ambientIdx === 0 ? 'rgba(255,255,255,0.6)' : colors.primaryLight}
          />
          <Text style={styles.ambientText}>Ambient: {currentTrack.label}</Text>
        </View>
        <TouchableOpacity
          onPress={() => setAmbientIdx((i) => (i + 1) % AMBIENT_TRACKS.length)}
          style={styles.ambientStep}
        >
          <Ionicons name="chevron-forward" size={18} color="#FFF" />
        </TouchableOpacity>
      </View>

      {/* Bottom Controls */}
      <View style={styles.controls}>
        <TouchableOpacity
          onPress={togglePause}
          style={[styles.ctrlBtn, { backgroundColor: 'rgba(255,255,255,0.18)' }]}
        >
          <Ionicons name={isPaused ? 'play' : 'pause'} size={20} color="#FFF" />
          <Text style={styles.ctrlText}>{isPaused ? 'RESUME' : 'PAUSE'}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={handleStopPress}
          style={[styles.ctrlBtn, { backgroundColor: colors.primary }]}
        >
          <Ionicons name="stop" size={20} color="#FFF" />
          <Text style={styles.ctrlText}>STOP</Text>
        </TouchableOpacity>
      </View>

      {/* Mid-session Page Update Modal */}
      <Modal
        visible={pagePromptOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPagePromptOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.smallModal, { backgroundColor: colors.surfaceElevated }]}>
            <Text style={[styles.smallModalTitle, { color: colors.text }]}>
              Update Current {book.isPercentageMode ? 'Percentage' : 'Page'}
            </Text>
            <TextInput
              value={pageDraft}
              onChangeText={setPageDraft}
              keyboardType="number-pad"
              autoFocus
              style={[
                styles.pageInput,
                { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity
                onPress={() => setPagePromptOpen(false)}
                style={[styles.smallBtn, { backgroundColor: colors.surface }]}
              >
                <Text style={{ color: colors.text }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleUpdateMidSessionPage}
                style={[styles.smallBtn, { backgroundColor: colors.primary }]}
              >
                <Text style={{ color: '#FFF', fontWeight: '700' }}>Update</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Countdown Modal */}
      <Modal
        visible={countdownModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCountdownModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.smallModal, { backgroundColor: colors.surfaceElevated }]}>
            <Text style={[styles.smallModalTitle, { color: colors.text }]}>
              Reading Countdown Timer
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
              {COUNTDOWN_PRESETS.map((mins) => (
                <TouchableOpacity
                  key={mins}
                  onPress={() => {
                    countdownFiredRef.current = false;
                    setCountdownTargetMs(getCurrentElapsedMs() + mins * 60000);
                    setCountdownModalOpen(false);
                  }}
                  style={[styles.presetChip, { backgroundColor: colors.primary }]}
                >
                  <Text style={{ color: '#FFF', fontWeight: '700' }}>{mins} min</Text>
                </TouchableOpacity>
              ))}
              <TouchableOpacity
                onPress={() => {
                  setCountdownTargetMs(null);
                  setCountdownModalOpen(false);
                }}
                style={[styles.presetChip, { backgroundColor: colors.surface }]}
              >
                <Text style={{ color: colors.text }}>Clear</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <QuickCaptureModal
        visible={captureKind !== null}
        kind={captureKind || 'QUOTE'}
        bookId={book.localId}
        defaultPage={book.currentPage}
        onClose={() => setCaptureKind(null)}
        onSaved={() => {}}
      />

      <EndReadingModal
        visible={endModalOpen}
        book={book}
        elapsedMs={endModalElapsedMs}
        startPage={startPageRef.current}
        onCancel={() => setEndModalOpen(false)}
        onDiscard={handleDiscardSession}
        onSave={handleSaveSession}
      />

      {/* Celebratory Session Saved & Share Card Modal */}
      <Modal
        visible={celebrationResult !== null}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setCelebrationResult(null);
          navigation.goBack();
        }}
      >
        <View style={styles.modalBackdrop}>
          {celebrationResult && (
            <View style={[styles.celebrationCard, { backgroundColor: colors.surfaceElevated }]}>
              <View style={[styles.celebrateBadge, { backgroundColor: `${colors.success}22` }]}>
                <Ionicons name="checkmark-circle" size={42} color={colors.success} />
              </View>
              <Text style={[styles.celebrateTitle, { color: colors.text }]}>
                Session Saved!
              </Text>
              <Text style={{ color: colors.textSecondary, fontSize: 13, textAlign: 'center' }}>
                {celebrationResult.updatedBook.title}
              </Text>

              <View style={[styles.celebrateStats, { backgroundColor: colors.surface }]}>
                <View style={styles.celebrateStat}>
                  <Text style={{ color: colors.primary, fontSize: 18, fontWeight: '800' }}>
                    {formatReadableDuration(celebrationResult.session.readTimeMs)}
                  </Text>
                  <Text style={{ color: colors.textMuted, fontSize: 11 }}>Time</Text>
                </View>
                <View style={styles.celebrateStat}>
                  <Text style={{ color: colors.success, fontSize: 18, fontWeight: '800' }}>
                    +{celebrationResult.session.pagesRead}
                    {celebrationResult.updatedBook.isPercentageMode ? '%' : ''}
                  </Text>
                  <Text style={{ color: colors.textMuted, fontSize: 11 }}>
                    {celebrationResult.updatedBook.isPercentageMode ? 'Progress' : 'Pages'}
                  </Text>
                </View>
                <View style={styles.celebrateStat}>
                  <Text style={{ color: '#FF7043', fontSize: 18, fontWeight: '800' }}>
                    {celebrationResult.updatedProfile.currentStreak}d
                  </Text>
                  <Text style={{ color: colors.textMuted, fontSize: 11 }}>Streak</Text>
                </View>
              </View>

              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={[styles.rewardChip, { backgroundColor: colors.surface }]}>
                  <Text style={{ color: colors.primary, fontWeight: '800', fontSize: 13 }}>
                    +{celebrationResult.xpEarned} XP
                  </Text>
                </View>
                <View style={[styles.rewardChip, { backgroundColor: colors.surface }]}>
                  <Text style={{ color: colors.accent, fontWeight: '800', fontSize: 13 }}>
                    +{celebrationResult.diamondsEarned} 💎
                  </Text>
                </View>
              </View>

              {celebrationResult.leveledUp && (
                <Text style={{ color: colors.success, fontWeight: '800', fontSize: 14 }}>
                  🎉 Level {celebrationResult.updatedProfile.level} Reached!
                </Text>
              )}

              {celebrationResult.unlockedAchievements.length > 0 && (
                <Text style={{ color: colors.warning, fontWeight: '700', fontSize: 12, textAlign: 'center' }}>
                  Unlocked: {celebrationResult.unlockedAchievements.map((a) => a.title).join(', ')}
                </Text>
              )}

              <View style={{ flexDirection: 'row', gap: 10, width: '100%', marginTop: 4 }}>
                <TouchableOpacity
                  onPress={handleShareSession}
                  style={[
                    styles.smallBtn,
                    {
                      backgroundColor: colors.surface,
                      borderWidth: 1,
                      borderColor: colors.border,
                      flexDirection: 'row',
                      justifyContent: 'center',
                      gap: 6,
                    },
                  ]}
                >
                  <Ionicons name="share-outline" size={16} color={colors.text} />
                  <Text style={{ color: colors.text, fontWeight: '700' }}>Share</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    setCelebrationResult(null);
                    navigation.goBack();
                  }}
                  style={[styles.smallBtn, { backgroundColor: colors.primary }]}
                >
                  <Text style={{ color: '#FFF', fontWeight: '800' }}>Done</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'space-between' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  backBtn: { padding: 8 },
  pagePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
  },
  pagePillText: { color: '#FFF', fontWeight: '700', fontSize: 13 },
  bookHeader: { alignItems: 'center', paddingHorizontal: 24, gap: 6 },
  bookTitle: { color: '#FFF', fontSize: 18, fontWeight: '700', textAlign: 'center' },
  bookAuthor: { color: 'rgba(255,255,255,0.75)', fontSize: 13 },
  timerWrap: { alignItems: 'center', justifyContent: 'center' },
  timerRing: {
    width: 224,
    height: 224,
    borderRadius: 112,
    borderWidth: 4,
    backgroundColor: 'rgba(0,0,0,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  stopwatch: {
    color: '#FFF',
    fontSize: 38,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  timerStatus: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.4,
  },
  countdownTag: {
    color: '#61CEFF',
    fontSize: 11,
    fontWeight: '600',
  },
  captureGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 24,
    gap: 10,
  },
  captureTile: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingVertical: 12,
    borderRadius: 14,
  },
  captureLabel: { color: '#FFF', fontWeight: '600', fontSize: 14 },
  ambientBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 24,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  ambientStep: { padding: 6 },
  ambientCenter: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  ambientText: { color: '#FFF', fontSize: 13, fontWeight: '600' },
  controls: {
    flexDirection: 'row',
    paddingHorizontal: 24,
    gap: 12,
  },
  ctrlBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    borderRadius: 28,
  },
  ctrlText: { color: '#FFF', fontWeight: '800', fontSize: 15 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.58)',
    justifyContent: 'center',
    padding: 24,
  },
  smallModal: {
    borderRadius: 18,
    padding: 18,
    gap: 14,
  },
  smallModalTitle: { fontSize: 16, fontWeight: '700', textAlign: 'center' },
  pageInput: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    fontSize: 18,
    textAlign: 'center',
    fontWeight: '700',
  },
  smallBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  presetChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  celebrationCard: {
    borderRadius: 24,
    padding: 22,
    alignItems: 'center',
    gap: 12,
  },
  celebrateBadge: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  celebrateTitle: { fontSize: 22, fontWeight: '800' },
  celebrateStats: {
    flexDirection: 'row',
    width: '100%',
    borderRadius: 16,
    padding: 14,
  },
  celebrateStat: { flex: 1, alignItems: 'center', gap: 2 },
  rewardChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 14,
  },
});
