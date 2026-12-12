import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  Modal,
  PanResponder,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BookRepo } from '../db/repositories';
import { logDevWarning } from '../utils/devLog';
import {
  BookSearchResult,
  DISCOVER_TOPICS,
  fetchDiscoverBooks,
  getCachedDiscoverBooks,
  toHighResCoverUrl,
} from '../services/bookSearchService';
import { cacheRemoteCoverAsync } from '../services/mediaStorage';
import { useTheme } from '../theme/ThemeContext';
import { useAppData } from '../context/AppDataContext';

interface Props {
  visible: boolean;
  onClose: () => void;
}

export function DiscoverBooksModal({ visible, onClose }: Props) {
  const { colors } = useTheme();
  const { refreshAll, patchBookInState } = useAppData();
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const cardWidth = Math.min(screenWidth - 44, 340);

  const [topicId, setTopicId] = useState(DISCOVER_TOPICS[0].id);
  const [deck, setDeck] = useState<BookSearchResult[]>([]);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [addedCount, setAddedCount] = useState(0);
  const [coverReadyMap, setCoverReadyMap] = useState<Record<string, boolean>>({});
  const [coverErrorMap, setCoverErrorMap] = useState<Record<string, boolean>>({});

  const prefetchedUrlsRef = useRef<Set<string>>(new Set());
  const position = useRef(new Animated.ValueXY()).current;
  const screenWidthRef = useRef(screenWidth);
  screenWidthRef.current = screenWidth;

  const prefetchCoverBatch = (books: BookSearchResult[]) => {
    const tasks: Array<Promise<unknown>> = [];
    for (const item of books) {
      const url = item.coverUrl;
      if (!url || prefetchedUrlsRef.current.has(url)) continue;
      prefetchedUrlsRef.current.add(url);
      tasks.push(
        Image.prefetch(url)
          .then((ok) => {
            if (ok) {
              setCoverReadyMap((prev) => (prev[url] ? prev : { ...prev, [url]: true }));
            }
          })
          .catch((err) => logDevWarning('discoverPrefetch', err))
      );
    }
    return tasks;
  };

  useEffect(() => {
    if (!visible) return;
    const controller = new AbortController();
    let cancelled = false;

    setIndex(0);
    position.setValue({ x: 0, y: 0 });

    const cached = getCachedDiscoverBooks(topicId);
    if (cached && cached.length > 0) {
      setDeck(cached);
      setLoading(false);
      prefetchCoverBatch(cached.slice(0, 6));
      return () => {
        cancelled = true;
        controller.abort();
      };
    }

    setLoading(true);
    fetchDiscoverBooks(topicId, controller.signal)
      .then(async (res) => {
        if (cancelled) return;
        const firstTwoTasks = prefetchCoverBatch(res.slice(0, 2));
        prefetchCoverBatch(res.slice(2, 6));
        if (firstTwoTasks.length > 0) {
          await Promise.race([
            Promise.allSettled(firstTwoTasks),
            new Promise((resolve) => setTimeout(resolve, 900)),
          ]);
        }
        if (!cancelled) {
          setDeck(res);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          logDevWarning('discoverFetch', err);
          setDeck([]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [visible, topicId, position]);

  useEffect(() => {
    if (!visible || deck.length === 0) return;
    prefetchCoverBatch(deck.slice(index, index + 6));
  }, [visible, deck, index]);

  const currentBook = deck[index];
  const nextBook = deck[index + 1];

  const handleSwipeComplete = async (direction: 'LEFT' | 'RIGHT') => {
    const swiped = deck[index];
    position.setValue({ x: 0, y: 0 });
    setIndex((i) => i + 1);

    if (direction === 'RIGHT' && swiped) {
      const isbn = swiped.isbn13 || swiped.isbn10;
      const dup = await BookRepo.findDuplicate(isbn, swiped.title, swiped.authors.join(', '));
      if (!dup) {
        const highResCover = toHighResCoverUrl(swiped.coverUrl);
        const saved = await BookRepo.upsert({
          title: swiped.title,
          author: swiped.authors.join(', ') || 'Unknown Author',
          isbn,
          totalPages: swiped.pageCount || 0,
          publishedDate: swiped.publishedDate,
          publisher: swiped.publisher,
          description: swiped.description,
          genres: swiped.genres.slice(0, 4),
          coverUrl: highResCover,
          status: 'TO_READ',
          format: 'PHYSICAL',
        });
        setAddedCount((c) => c + 1);
        await refreshAll(['books', 'shelf']);
        if (saved.coverUrl) {
          cacheRemoteCoverAsync(saved.coverUrl, saved.localId).then(async (uri) => {
            if (uri) {
              const updated = await BookRepo.upsert({ ...saved, localCoverPath: uri });
              patchBookInState(updated);
            }
          });
        }
      }
    }
  };

  const forceSwipe = (direction: 'LEFT' | 'RIGHT') => {
    const w = screenWidthRef.current;
    const x = direction === 'RIGHT' ? w + 100 : -w - 100;
    Animated.timing(position, {
      toValue: { x, y: 0 },
      duration: 240,
      useNativeDriver: true,
    }).start(() => handleSwipeComplete(direction));
  };

  const handleSwipeRef = useRef(forceSwipe);
  handleSwipeRef.current = forceSwipe;

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderMove: (_, gesture) => {
        position.setValue({ x: gesture.dx, y: gesture.dy * 0.35 });
      },
      onPanResponderRelease: (_, gesture) => {
        const threshold = screenWidthRef.current * 0.28;
        if (gesture.dx > threshold) {
          handleSwipeRef.current('RIGHT');
        } else if (gesture.dx < -threshold) {
          handleSwipeRef.current('LEFT');
        } else {
          Animated.spring(position, {
            toValue: { x: 0, y: 0 },
            friction: 5,
            useNativeDriver: true,
          }).start();
        }
      },
    })
  ).current;

  const rotate = useMemo(
    () =>
      position.x.interpolate({
        inputRange: [-screenWidth / 2, 0, screenWidth / 2],
        outputRange: ['-10deg', '0deg', '10deg'],
      }),
    [position.x, screenWidth]
  );
  const likeOpacity = position.x.interpolate({
    inputRange: [20, 110],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  const skipOpacity = position.x.interpolate({
    inputRange: [-110, -20],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  const renderCardCover = (book: BookSearchResult) => {
    const url = book.coverUrl;
    const failed = url ? Boolean(coverErrorMap[url]) : true;
    const loaded = url ? Boolean(coverReadyMap[url]) : false;

    if (!url || failed) {
      return (
        <View
          style={[
            styles.cardCover,
            { backgroundColor: colors.cardMuted, alignItems: 'center', justifyContent: 'center' },
          ]}
        >
          <Ionicons name="book" size={48} color={colors.textMuted} />
        </View>
      );
    }

    return (
      <View style={[styles.cardCover, { backgroundColor: colors.cardMuted, overflow: 'hidden' }]}>
        {!loaded && (
          <View style={styles.coverPlaceholder}>
            <Ionicons name="book-outline" size={34} color={colors.textMuted} />
            <ActivityIndicator size="small" color={colors.primary} style={{ marginTop: 6 }} />
          </View>
        )}
        <Image
          source={{ uri: url }}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
          fadeDuration={120}
          onLoad={() => {
            setCoverReadyMap((prev) => (prev[url] ? prev : { ...prev, [url]: true }));
          }}
          onError={() => {
            setCoverErrorMap((prev) => (prev[url] ? prev : { ...prev, [url]: true }));
          }}
        />
      </View>
    );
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
          <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 13 }}>
            {addedCount > 0 ? `+${addedCount} added` : ''}
          </Text>
          <Text style={[styles.headerTitle, { color: colors.text }]}>DISCOVER BOOKS</Text>
          <TouchableOpacity onPress={onClose}>
            <Ionicons name="close" size={24} color={colors.text} />
          </TouchableOpacity>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ maxHeight: 52 }}
          contentContainerStyle={{ paddingHorizontal: 14, paddingVertical: 8, gap: 8 }}
        >
          {DISCOVER_TOPICS.map((t) => {
            const active = topicId === t.id;
            return (
              <TouchableOpacity
                key={t.id}
                onPress={() => setTopicId(t.id)}
                style={[
                  styles.topicPill,
                  {
                    backgroundColor: active ? colors.primary : colors.surface,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text style={{ color: active ? '#FFF' : colors.text, fontWeight: '700', fontSize: 12 }}>
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View style={styles.deckArea}>
          {loading ? (
            <View style={{ alignItems: 'center', gap: 10 }}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={{ color: colors.textSecondary, fontSize: 13, fontWeight: '600' }}>
                Loading books & covers...
              </Text>
            </View>
          ) : !currentBook ? (
            <View style={{ alignItems: 'center', gap: 12, padding: 28 }}>
              <Ionicons name="sparkles-outline" size={50} color={colors.primary} />
              <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800' }}>
                You&apos;ve reached the end!
              </Text>
              <TouchableOpacity
                onPress={() => setIndex(0)}
                style={[styles.reloadBtn, { backgroundColor: colors.primary }]}
              >
                <Text style={{ color: '#FFF', fontWeight: '700' }}>Browse Again</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              {nextBook && (
                <View
                  style={[
                    styles.card,
                    styles.backCard,
                    { width: cardWidth, backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  {renderCardCover(nextBook)}
                  <Text numberOfLines={2} style={[styles.cardTitle, { color: colors.text }]}>
                    {nextBook.title}
                  </Text>
                </View>
              )}

              <Animated.View
                {...panResponder.panHandlers}
                style={[
                  styles.card,
                  {
                    width: cardWidth,
                    backgroundColor: colors.surfaceElevated,
                    borderColor: colors.border,
                    transform: [{ translateX: position.x }, { translateY: position.y }, { rotate }],
                  },
                ]}
              >
                <Animated.View style={[styles.stamp, styles.likeStamp, { opacity: likeOpacity }]}>
                  <Text style={styles.likeText}>ADD TO SHELF</Text>
                </Animated.View>
                <Animated.View style={[styles.stamp, styles.skipStamp, { opacity: skipOpacity }]}>
                  <Text style={styles.skipText}>SKIP</Text>
                </Animated.View>

                {renderCardCover(currentBook)}

                <Text numberOfLines={2} style={[styles.cardTitle, { color: colors.text }]}>
                  {currentBook.title}
                </Text>
                <Text numberOfLines={1} style={{ color: colors.textSecondary, fontSize: 14, fontWeight: '600' }}>
                  {currentBook.authors.join(', ') || 'Unknown Author'}
                </Text>
                <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                  {[currentBook.publishedDate?.slice(0, 4), currentBook.pageCount ? `${currentBook.pageCount} pages` : null]
                    .filter(Boolean)
                    .join(' • ')}
                </Text>
                {currentBook.description ? (
                  <Text numberOfLines={3} style={{ color: colors.textSecondary, fontSize: 12, textAlign: 'center', lineHeight: 17 }}>
                    {currentBook.description}
                  </Text>
                ) : null}
              </Animated.View>
            </>
          )}
        </View>

        {currentBook && !loading && (
          <View style={[styles.actionsRow, { paddingBottom: Math.max(24, insets.bottom + 16) }]}>
            <TouchableOpacity
              onPress={() => forceSwipe('LEFT')}
              style={[styles.circleBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.danger }]}
            >
              <Ionicons name="close" size={28} color={colors.danger} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => forceSwipe('RIGHT')}
              style={[styles.circleBtn, { backgroundColor: colors.success, borderColor: colors.success }]}
            >
              <Ionicons name="checkmark" size={28} color="#FFF" />
            </TouchableOpacity>
          </View>
        )}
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
  topicPill: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 18, borderWidth: 1 },
  deckArea: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 18 },
  card: {
    position: 'absolute',
    borderRadius: 24,
    borderWidth: 1,
    padding: 18,
    alignItems: 'center',
    gap: 8,
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  backCard: {
    transform: [{ scale: 0.94 }, { translateY: 12 }],
    opacity: 0.7,
  },
  cardCover: {
    width: 170,
    height: 252,
    borderRadius: 12,
    marginBottom: 4,
  },
  coverPlaceholder: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { fontSize: 18, fontWeight: '800', textAlign: 'center' },
  stamp: {
    position: 'absolute',
    top: 22,
    zIndex: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 3,
  },
  likeStamp: { left: 18, borderColor: '#00D277', transform: [{ rotate: '-12deg' }] },
  skipStamp: { right: 18, borderColor: '#EF5350', transform: [{ rotate: '12deg' }] },
  likeText: { color: '#00D277', fontWeight: '900', fontSize: 15 },
  skipText: { color: '#EF5350', fontWeight: '900', fontSize: 15 },
  actionsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 32,
  },
  circleBtn: {
    width: 62,
    height: 62,
    borderRadius: 31,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  reloadBtn: { paddingHorizontal: 22, paddingVertical: 12, borderRadius: 22 },
});
