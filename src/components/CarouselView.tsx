import React, { useCallback, useMemo, useRef } from 'react';
import {
  Animated,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Book } from '../types/models';
import { AppThemeColors } from '../theme/tokens';
import { useTheme } from '../theme/ThemeContext';
import { formatShortDate } from '../utils/ids';
import { BookCover } from './BookCover';

const SPACING = 14;

interface Props {
  books: Book[];
  onPressBook: (book: Book) => void;
  onStartReading: (book: Book) => void;
}

interface CarouselCardProps {
  item: Book;
  index: number;
  cardWidth: number;
  snapInterval: number;
  scrollX: Animated.Value;
  colors: AppThemeColors;
  onPressBook: (book: Book) => void;
  onStartReading: (book: Book) => void;
}

const CarouselCard = React.memo(function CarouselCard({
  item,
  index,
  cardWidth,
  snapInterval,
  scrollX,
  colors,
  onPressBook,
  onStartReading,
}: CarouselCardProps) {
  const inputRange = [
    (index - 1) * snapInterval,
    index * snapInterval,
    (index + 1) * snapInterval,
  ];
  const scale = scrollX.interpolate({
    inputRange,
    outputRange: [0.88, 1, 0.88],
    extrapolate: 'clamp',
  });
  const opacity = scrollX.interpolate({
    inputRange,
    outputRange: [0.68, 1, 0.68],
    extrapolate: 'clamp',
  });
  const translateY = scrollX.interpolate({
    inputRange,
    outputRange: [12, 0, 12],
    extrapolate: 'clamp',
  });

  const pct =
    item.totalPages > 0
      ? Math.min(100, Math.round((item.currentPage / item.totalPages) * 100))
      : 0;

  return (
    <Animated.View
      style={{
        width: cardWidth,
        marginRight: SPACING,
        transform: [{ scale }, { translateY }],
        opacity,
      }}
    >
      <TouchableOpacity
        activeOpacity={0.92}
        onPress={() => onPressBook(item)}
        style={[
          styles.card,
          {
            backgroundColor: colors.surfaceElevated,
            borderColor: colors.border,
          },
        ]}
      >
        <View style={styles.coverShadow}>
          <BookCover book={item} width={156} height={232} borderRadius={12} />
        </View>
        <Text numberOfLines={2} style={[styles.title, { color: colors.text }]}>
          {item.title}
        </Text>
        <Text numberOfLines={1} style={[styles.author, { color: colors.textSecondary }]}>
          {item.author}
        </Text>

        <View style={styles.progressSection}>
          <View style={[styles.barTrack, { backgroundColor: colors.cardMuted }]}>
            <View
              style={[
                styles.barFill,
                {
                  width: `${pct}%`,
                  backgroundColor: item.status === 'FINISHED' ? colors.success : colors.primary,
                },
              ]}
            />
          </View>
          <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '600' }}>
            {item.totalPages > 0
              ? item.isPercentageMode
                ? `${item.currentPage}% completed`
                : `${item.currentPage} / ${item.totalPages} pages (${pct}%)`
              : item.status}
          </Text>
          {(item.startedAt || item.finishedAt || item.readTimes > 0) && (
            <Text numberOfLines={1} style={{ color: colors.textMuted, fontSize: 11 }}>
              {item.finishedAt
                ? `Finished ${formatShortDate(item.finishedAt)}`
                : item.startedAt
                  ? `Started ${formatShortDate(item.startedAt)}`
                  : ''}
              {item.readTimes > 1 ? ` • Read ${item.readTimes}×` : ''}
            </Text>
          )}
        </View>

        <TouchableOpacity
          onPress={() => onStartReading(item)}
          style={[styles.startBtn, { backgroundColor: colors.primary }]}
        >
          <Ionicons name="play" size={16} color="#FFF" />
          <Text style={styles.startBtnText}>
            {item.currentPage > 0 && item.status === 'READING'
              ? 'Continue reading'
              : 'Start reading'}
          </Text>
        </TouchableOpacity>
      </TouchableOpacity>
    </Animated.View>
  );
});

export function CarouselView({ books, onPressBook, onStartReading }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const scrollX = useRef(new Animated.Value(0)).current;

  const cardWidth = useMemo(() => Math.min(266, screenWidth * 0.7), [screenWidth]);
  const snapInterval = cardWidth + SPACING;

  const keyExtractor = useCallback((item: Book) => item.localId, []);

  const getItemLayout = useCallback(
    (_: ArrayLike<Book> | null | undefined, index: number) => ({
      length: snapInterval,
      offset: snapInterval * index,
      index,
    }),
    [snapInterval]
  );

  const renderItem = useCallback(
    ({ item, index }: { item: Book; index: number }) => (
      <CarouselCard
        item={item}
        index={index}
        cardWidth={cardWidth}
        snapInterval={snapInterval}
        scrollX={scrollX}
        colors={colors}
        onPressBook={onPressBook}
        onStartReading={onStartReading}
      />
    ),
    [cardWidth, snapInterval, scrollX, colors, onPressBook, onStartReading]
  );

  return (
    <Animated.FlatList
      data={books}
      horizontal
      keyExtractor={keyExtractor}
      showsHorizontalScrollIndicator={false}
      snapToInterval={snapInterval}
      decelerationRate="fast"
      initialNumToRender={3}
      maxToRenderPerBatch={3}
      windowSize={5}
      getItemLayout={getItemLayout}
      onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], {
        useNativeDriver: true,
      })}
      scrollEventThrottle={16}
      contentContainerStyle={{
        paddingHorizontal: (screenWidth - cardWidth) / 2,
        paddingTop: 22,
        paddingBottom: Math.max(114, insets.bottom + 94),
      }}
      renderItem={renderItem}
    />
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 18,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 5,
  },
  coverShadow: {
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 14,
  },
  author: {
    fontSize: 13,
    marginTop: 3,
  },
  progressSection: {
    width: '100%',
    alignItems: 'center',
    gap: 6,
    marginTop: 14,
  },
  barTrack: {
    width: '100%',
    height: 7,
    borderRadius: 4,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 4,
  },
  startBtn: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 24,
  },
  startBtnText: {
    color: '#FFF',
    fontWeight: '700',
    fontSize: 14,
  },
});
