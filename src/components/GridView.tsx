import React, { useCallback, useMemo } from 'react';
import {
  FlatList,
  Platform,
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
import { BookCover } from './BookCover';

interface Props {
  books: Book[];
  onPressBook: (book: Book) => void;
}

interface GridCellProps {
  item: Book;
  itemWidth: number;
  coverHeight: number;
  colors: AppThemeColors;
  onPressBook: (book: Book) => void;
}

const GridCell = React.memo(function GridCell({
  item,
  itemWidth,
  coverHeight,
  colors,
  onPressBook,
}: GridCellProps) {
  const pct =
    item.totalPages > 0
      ? Math.min(100, Math.round((item.currentPage / item.totalPages) * 100))
      : 0;
  const formatIcon =
    item.format === 'AUDIOBOOK'
      ? 'headset'
      : item.format === 'EBOOK'
        ? 'tablet-portrait-outline'
        : null;

  return (
    <TouchableOpacity
      onPress={() => onPressBook(item)}
      activeOpacity={0.85}
      style={[styles.cell, { width: itemWidth }]}
    >
      <View style={styles.coverWrap}>
        <BookCover
          book={item}
          width={itemWidth}
          height={coverHeight}
          borderRadius={10}
        />
        {formatIcon && (
          <View style={styles.formatPill}>
            <Ionicons name={formatIcon as any} size={11} color="#FFF" />
          </View>
        )}
        {item.readTimes > 1 && (
          <View style={styles.readsPill}>
            <Text style={styles.pctText}>{item.readTimes}×</Text>
          </View>
        )}
        {item.totalPages > 0 && (
          <View style={styles.progressBarWrap}>
            <View
              style={[
                styles.progressBarFill,
                {
                  width: `${pct}%`,
                  backgroundColor:
                    item.status === 'FINISHED' ? colors.success : colors.primary,
                },
              ]}
            />
          </View>
        )}
        {item.totalPages > 0 && (
          <View style={styles.pctPill}>
            <Text style={styles.pctText}>{pct}%</Text>
          </View>
        )}
      </View>
      <Text numberOfLines={2} style={[styles.title, { color: colors.text }]}>
        {item.title}
      </Text>
      <Text numberOfLines={1} style={[styles.author, { color: colors.textSecondary }]}>
        {item.author}
      </Text>
    </TouchableOpacity>
  );
});

export function GridView({ books, onPressBook }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();

  const itemWidth = useMemo(() => Math.floor((screenWidth - 48) / 3), [screenWidth]);
  const coverHeight = useMemo(() => Math.round(itemWidth * 1.48), [itemWidth]);
  const rowStride = coverHeight + 52 + 16;

  const keyExtractor = useCallback((item: Book) => item.localId, []);

  const getItemLayout = useCallback(
    (_: ArrayLike<Book> | null | undefined, index: number) => ({
      length: rowStride,
      offset: rowStride * index,
      index,
    }),
    [rowStride]
  );

  const renderItem = useCallback(
    ({ item }: { item: Book }) => (
      <GridCell
        item={item}
        itemWidth={itemWidth}
        coverHeight={coverHeight}
        colors={colors}
        onPressBook={onPressBook}
      />
    ),
    [itemWidth, coverHeight, colors, onPressBook]
  );

  return (
    <FlatList
      data={books}
      numColumns={3}
      keyExtractor={keyExtractor}
      contentContainerStyle={[
        styles.list,
        { paddingBottom: Math.max(114, insets.bottom + 94) },
      ]}
      columnWrapperStyle={{ gap: 10 }}
      showsVerticalScrollIndicator={false}
      initialNumToRender={12}
      maxToRenderPerBatch={9}
      windowSize={5}
      removeClippedSubviews={Platform.OS === 'android'}
      getItemLayout={getItemLayout}
      renderItem={renderItem}
    />
  );
}

const styles = StyleSheet.create({
  list: {
    padding: 14,
    gap: 16,
  },
  cell: {
    gap: 4,
  },
  coverWrap: {
    position: 'relative',
    borderRadius: 10,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  formatPill: {
    position: 'absolute',
    top: 6,
    left: 6,
    backgroundColor: 'rgba(18,22,28,0.75)',
    padding: 4,
    borderRadius: 8,
  },
  readsPill: {
    position: 'absolute',
    top: 6,
    right: 6,
    backgroundColor: 'rgba(18,22,28,0.82)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  pctPill: {
    position: 'absolute',
    bottom: 8,
    right: 6,
    backgroundColor: 'rgba(18,22,28,0.82)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  pctText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '700',
  },
  progressBarWrap: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 4,
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  progressBarFill: {
    height: '100%',
  },
  title: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
  },
  author: {
    fontSize: 11,
  },
});
