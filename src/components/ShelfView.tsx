import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  FlatList,
  LayoutAnimation,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  UIManager,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Book,
  MascotCostumeId,
  ShelfEdgeDecorationId,
  ShelfOrientation,
  ShelfPlacement,
  ShelfStyleId,
  SpineStyleId,
} from '../types/models';
import { AppThemeColors } from '../theme/tokens';
import { useTheme } from '../theme/ThemeContext';
import { BookCover } from './BookCover';
import { BookSpineView, SPINE_STYLE_OPTIONS } from './BookSpineView';
import {
  getShelfItemDisplaySize,
  getShelfStyle,
  isHdShelfItem,
  ShelfEdgeDecorationOverlay,
  ShelfItemIllustration,
  ShelfSpotlightCeiling,
  ShelfStyleMeta,
  WalnutPlankSvg,
  WalnutTopCorniceSvg,
} from './ShelfArtwork';
import { logDevWarning } from '../utils/devLog';

if (
  Platform.OS === 'android' &&
  !(globalThis as { nativeFabricUIManager?: unknown }).nativeFabricUIManager &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  try {
    UIManager.setLayoutAnimationEnabledExperimental(true);
  } catch (err) {
    logDevWarning('ShelfViewLayoutAnimation', err);
  }
}

function SnowfallOverlay() {
  const { width: screenW, height: screenH } = useWindowDimensions();
  const flakes = useMemo(
    () =>
      Array.from({ length: 16 }, (_, i) => ({
        id: i,
        x: ((i * 67 + 19) % 94) * (screenW / 100),
        size: 4 + (i % 4) * 1.5,
        duration: 5200 + (i % 5) * 1100,
        delay: (i % 7) * 650,
      })),
    [screenW]
  );

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {flakes.map((f) => (
        <Snowflake key={f.id} {...f} maxTravel={screenH * 0.85} />
      ))}
    </View>
  );
}

function Snowflake({
  x,
  size,
  duration,
  delay,
  maxTravel,
}: {
  x: number;
  size: number;
  duration: number;
  delay: number;
  maxTravel: number;
}) {
  const yAnim = useRef(new Animated.Value(-20)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(yAnim, {
          toValue: maxTravel,
          duration,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
        Animated.timing(yAnim, {
          toValue: -20,
          duration: 0,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [delay, duration, maxTravel, yAnim]);

  return (
    <Animated.View
      style={{
        position: 'absolute',
        left: x,
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: 'rgba(255,255,255,0.72)',
        transform: [{ translateY: yAnim }],
      }}
    />
  );
}

type RowItem =
  | { kind: 'BOOK'; book: Book; placement?: ShelfPlacement; orientation: ShelfOrientation }
  | { kind: 'DECORATION'; placement: ShelfPlacement };

interface ShelfRowData {
  rowIndex: number;
  items: RowItem[];
}

interface ShelfRowProps {
  row: ShelfRowData;
  editMode: boolean;
  selectedBookId: string | null;
  selectedDecorId: string | null;
  mascotCostume: MascotCostumeId;
  shelfEdgeDecor: ShelfEdgeDecorationId;
  styleMeta: ShelfStyleMeta;
  colors: AppThemeColors;
  onPressBook: (book: Book) => void;
  onSelectBook: (bookId: string, orientation: ShelfOrientation) => void;
  onSelectDecor: (decorId: string) => void;
  onRemoveDecoration: (placementId: string) => void;
  onOpenAddItem: (rowIndex: number) => void;
}

const ShelfRow = React.memo(function ShelfRow({
  row,
  editMode,
  selectedBookId,
  selectedDecorId,
  mascotCostume,
  shelfEdgeDecor,
  styleMeta,
  colors,
  onPressBook,
  onSelectBook,
  onSelectDecor,
  onRemoveDecoration,
  onOpenAddItem,
}: ShelfRowProps) {
  const isWalnutHd = styleMeta.id === 'walnut_hd';
  return (
    <View style={[styles.shelfRowWrap, isWalnutHd && styles.shelfRowWrapWalnut]}>
      {shelfEdgeDecor === 'spotlights_hd' && <ShelfSpotlightCeiling />}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.itemsRow, isWalnutHd && styles.itemsRowWalnut]}
      >
        {row.items.map((item) => {
          if (item.kind === 'DECORATION') {
            const dec = item.placement;
            const isSelected = editMode && selectedDecorId === dec.localId;
            const itemKey = dec.decorationKey || 'bloo';
            const isHd = isHdShelfItem(itemKey);
            return (
              <TouchableOpacity
                key={dec.localId}
                disabled={!editMode}
                activeOpacity={0.85}
                onPress={() => onSelectDecor(dec.localId)}
                style={[
                  styles.decorItem,
                  isSelected && {
                    borderWidth: 2,
                    borderColor: '#FFFFFF',
                    borderRadius: 12,
                    backgroundColor: 'rgba(255,255,255,0.14)',
                  },
                ]}
              >
                {isHd && <View pointerEvents="none" style={styles.decorShadowHd} />}
                <ShelfItemIllustration
                  itemKey={itemKey}
                  size={getShelfItemDisplaySize(itemKey, 'SHELF')}
                  costume={mascotCostume}
                />
                {editMode && (
                  <TouchableOpacity
                    onPress={() => onRemoveDecoration(dec.localId)}
                    style={[styles.editBadge, { backgroundColor: colors.danger }]}
                  >
                    <Ionicons name="close" size={11} color="#FFF" />
                  </TouchableOpacity>
                )}
              </TouchableOpacity>
            );
          }

          const { book, orientation } = item;
          const isSelected = editMode && selectedBookId === book.localId;

          const handlePress = () => {
            if (!editMode) {
              onPressBook(book);
              return;
            }
            onSelectBook(book.localId, orientation);
          };

          const progressLabel =
            book.totalPages > 0
              ? book.isPercentageMode
                ? `${Math.round((book.currentPage / book.totalPages) * 100)}%`
                : `${book.currentPage}/${book.totalPages}`
              : null;

          if (orientation === 'VERTICAL') {
            return (
              <TouchableOpacity
                key={book.localId}
                onPress={handlePress}
                activeOpacity={0.85}
                style={{ position: 'relative' }}
              >
                <BookSpineView book={book} orientation="VERTICAL" isSelected={isSelected} />
                {editMode && (
                  <View style={[styles.editBadge, { backgroundColor: colors.primary }]}>
                    <Ionicons name="sync" size={10} color="#FFF" />
                  </View>
                )}
              </TouchableOpacity>
            );
          }

          if (orientation === 'HORIZONTAL') {
            return (
              <TouchableOpacity
                key={book.localId}
                onPress={handlePress}
                activeOpacity={0.85}
                style={{ position: 'relative' }}
              >
                <BookSpineView book={book} orientation="HORIZONTAL" isSelected={isSelected} />
                {editMode && (
                  <View style={[styles.editBadge, { backgroundColor: colors.primary }]}>
                    <Ionicons name="sync" size={10} color="#FFF" />
                  </View>
                )}
              </TouchableOpacity>
            );
          }

          return (
            <TouchableOpacity
              key={book.localId}
              onPress={handlePress}
              activeOpacity={0.85}
              style={[
                styles.coverCard,
                isSelected && {
                  borderWidth: 2.5,
                  borderColor: '#FFFFFF',
                  borderRadius: 8,
                  transform: [{ translateY: -4 }],
                },
              ]}
            >
              <BookCover book={book} width={78} height={116} borderRadius={6} />
              {progressLabel && (
                <View style={styles.progressTag}>
                  <Text style={styles.progressTagText}>{progressLabel}</Text>
                </View>
              )}
              {editMode && (
                <View style={[styles.editBadge, { backgroundColor: colors.primary }]}>
                  <Ionicons name="sync" size={10} color="#FFF" />
                </View>
              )}
            </TouchableOpacity>
          );
        })}

        {editMode && (
          <TouchableOpacity
            onPress={() => onOpenAddItem(row.rowIndex)}
            activeOpacity={0.8}
            style={styles.inlineAddBtn}
          >
            <Ionicons name="add" size={22} color="#1E2328" />
          </TouchableOpacity>
        )}
      </ScrollView>

      {/* Bookly Styled Shelf Plank + Edge Decorations */}
      {isWalnutHd ? (
        <View style={styles.plankWrapper}>
          <WalnutPlankSvg />
          <ShelfEdgeDecorationOverlay decoration={shelfEdgeDecor} />
        </View>
      ) : (
        <View style={styles.plankWrapper}>
          <View style={[styles.plankBevel, { backgroundColor: styleMeta.plankTop }]}>
            <View style={styles.plankHighlight} />
          </View>
          <View style={[styles.plankEdge, { backgroundColor: styleMeta.plankFront }]} />
          <View style={[styles.plankShadow, { backgroundColor: styleMeta.plankShadow }]} />
          <ShelfEdgeDecorationOverlay decoration={shelfEdgeDecor} />
        </View>
      )}
    </View>
  );
});

interface Props {
  books: Book[];
  placements: ShelfPlacement[];
  editMode: boolean;
  snowEnabled?: boolean;
  shelfStyle: ShelfStyleId;
  shelfEdgeDecor: ShelfEdgeDecorationId;
  mascotCostume: MascotCostumeId;
  onPressBook: (book: Book) => void;
  onFlipBookOrientation: (bookId: string, next: ShelfOrientation) => Promise<void> | void;
  onCycleSpineStyle?: (book: Book, nextStyle: SpineStyleId) => Promise<void> | void;
  onEditBookAppearance?: (book: Book) => void;
  onMovePlacement: (placementId: string, dir: 'LEFT' | 'RIGHT' | 'UP' | 'DOWN') => Promise<void> | void;
  onOpenAddItem: (rowIndex: number) => void;
  onRemoveDecoration: (placementId: string) => Promise<void> | void;
}

export function buildShelfRows(
  books: Book[],
  placements: ShelfPlacement[],
  extraRows = 0
): ShelfRowData[] {
  const bookMap = new Map(books.map((b) => [b.localId, b]));
  const rowMap = new Map<number, RowItem[]>();
  const placedBookIds = new Set<string>();

  const sortedPlacements = [...placements].sort((a, b) =>
    a.rowIndex !== b.rowIndex ? a.rowIndex - b.rowIndex : a.slotIndex - b.slotIndex
  );

  for (const p of sortedPlacements) {
    if (p.itemType === 'BOOK' && p.bookId) {
      const book = bookMap.get(p.bookId);
      if (!book) continue;
      placedBookIds.add(book.localId);
      const list = rowMap.get(p.rowIndex) || [];
      list.push({ kind: 'BOOK', book, placement: p, orientation: p.orientation || 'VERTICAL' });
      rowMap.set(p.rowIndex, list);
    } else if (p.itemType === 'DECORATION') {
      const list = rowMap.get(p.rowIndex) || [];
      list.push({ kind: 'DECORATION', placement: p });
      rowMap.set(p.rowIndex, list);
    }
  }

  const unplaced = books.filter((b) => !placedBookIds.has(b.localId));
  let nextRow = rowMap.size > 0 ? Math.max(...Array.from(rowMap.keys())) : 0;
  for (const book of unplaced) {
    while ((rowMap.get(nextRow)?.length || 0) >= 8) nextRow++;
    const list = rowMap.get(nextRow) || [];
    list.push({ kind: 'BOOK', book, orientation: 'VERTICAL' });
    rowMap.set(nextRow, list);
  }

  const maxRow =
    Math.max(3, (rowMap.size > 0 ? Math.max(...Array.from(rowMap.keys())) : 1) + 1) + extraRows;
  const result: ShelfRowData[] = [];
  for (let r = 0; r < maxRow; r++) {
    result.push({ rowIndex: r, items: rowMap.get(r) || [] });
  }
  return result;
}

export function ShelfSnapshotRows({
  books,
  placements,
  shelfStyle,
  shelfEdgeDecor,
  mascotCostume,
  maxRows = 3,
}: {
  books: Book[];
  placements: ShelfPlacement[];
  shelfStyle: ShelfStyleId;
  shelfEdgeDecor: ShelfEdgeDecorationId;
  mascotCostume: MascotCostumeId;
  maxRows?: number;
}) {
  const styleMeta = getShelfStyle(shelfStyle);
  const rows = useMemo(
    () => buildShelfRows(books, placements, 0).slice(0, maxRows),
    [books, placements, maxRows]
  );

  const isWalnutHd = styleMeta.id === 'walnut_hd';

  return (
    <View style={{ gap: isWalnutHd ? 0 : 10 }}>
      {isWalnutHd && <WalnutTopCorniceSvg />}
      {rows.map((row) => (
        <View key={row.rowIndex} style={{ position: 'relative' }}>
          {shelfEdgeDecor === 'spotlights_hd' && <ShelfSpotlightCeiling />}
          <View
            style={[
              styles.itemsRow,
              { minHeight: 134, paddingTop: 6 },
              isWalnutHd && styles.itemsRowWalnut,
            ]}
          >
            {row.items.map((item) => {
              if (item.kind === 'DECORATION') {
                const itemKey = item.placement.decorationKey || 'bloo';
                const isHd = isHdShelfItem(itemKey);
                return (
                  <View key={item.placement.localId} style={styles.decorItem}>
                    {isHd && <View pointerEvents="none" style={styles.decorShadowHd} />}
                    <ShelfItemIllustration
                      itemKey={itemKey}
                      size={getShelfItemDisplaySize(itemKey, 'SNAPSHOT')}
                      costume={mascotCostume}
                    />
                  </View>
                );
              }
              if (item.orientation === 'COVER') {
                return (
                  <View key={item.book.localId} style={styles.coverCard}>
                    <BookCover book={item.book} width={72} height={108} borderRadius={6} />
                  </View>
                );
              }
              return (
                <BookSpineView
                  key={item.book.localId}
                  book={item.book}
                  orientation={item.orientation}
                />
              );
            })}
          </View>
          {isWalnutHd ? (
            <View style={styles.plankWrapper}>
              <WalnutPlankSvg />
              <ShelfEdgeDecorationOverlay decoration={shelfEdgeDecor} />
            </View>
          ) : (
            <View style={styles.plankWrapper}>
              <View style={[styles.plankBevel, { backgroundColor: styleMeta.plankTop }]}>
                <View style={styles.plankHighlight} />
              </View>
              <View style={[styles.plankEdge, { backgroundColor: styleMeta.plankFront }]} />
              <View style={[styles.plankShadow, { backgroundColor: styleMeta.plankShadow }]} />
              <ShelfEdgeDecorationOverlay decoration={shelfEdgeDecor} />
            </View>
          )}
        </View>
      ))}
    </View>
  );
}

export function ShelfView({
  books,
  placements,
  editMode,
  snowEnabled = false,
  shelfStyle,
  shelfEdgeDecor,
  mascotCostume,
  onPressBook,
  onFlipBookOrientation,
  onCycleSpineStyle,
  onEditBookAppearance,
  onMovePlacement,
  onOpenAddItem,
  onRemoveDecoration,
}: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const styleMeta = useMemo(() => getShelfStyle(shelfStyle), [shelfStyle]);

  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  const [selectedDecorId, setSelectedDecorId] = useState<string | null>(null);
  const [extraRows, setExtraRows] = useState(0);

  useEffect(() => {
    if (!editMode) {
      setSelectedBookId(null);
      setSelectedDecorId(null);
    }
  }, [editMode]);

  const rows = useMemo<ShelfRowData[]>(
    () => buildShelfRows(books, placements, extraRows),
    [books, placements, extraRows]
  );

  const nextOrientation = useCallback((cur: ShelfOrientation): ShelfOrientation => {
    if (cur === 'COVER') return 'VERTICAL';
    if (cur === 'VERTICAL') return 'HORIZONTAL';
    return 'COVER';
  }, []);

  const animateLayout = useCallback(() => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
  }, []);

  const handleSelectBook = useCallback(
    (bookId: string, orientation: ShelfOrientation) => {
      setSelectedDecorId(null);
      if (selectedBookId === bookId) {
        animateLayout();
        onFlipBookOrientation(bookId, nextOrientation(orientation));
      } else {
        setSelectedBookId(bookId);
      }
    },
    [selectedBookId, animateLayout, onFlipBookOrientation, nextOrientation]
  );

  const handleSelectDecor = useCallback((decorId: string) => {
    setSelectedBookId(null);
    setSelectedDecorId((prev) => (prev === decorId ? null : decorId));
  }, []);

  const handleRemoveDecor = useCallback(
    (placementId: string) => {
      animateLayout();
      if (selectedDecorId === placementId) setSelectedDecorId(null);
      onRemoveDecoration(placementId);
    },
    [animateLayout, selectedDecorId, onRemoveDecoration]
  );

  const selectedBook = useMemo(
    () => (selectedBookId ? books.find((b) => b.localId === selectedBookId) || null : null),
    [books, selectedBookId]
  );

  const selectedBookPlacement = useMemo(
    () => placements.find((p) => p.itemType === 'BOOK' && p.bookId === selectedBookId),
    [placements, selectedBookId]
  );

  const selectedDecorPlacement = useMemo(
    () => placements.find((p) => p.itemType === 'DECORATION' && p.localId === selectedDecorId),
    [placements, selectedDecorId]
  );

  const keyExtractor = useCallback((item: ShelfRowData) => String(item.rowIndex), []);

  const renderRow = useCallback(
    ({ item }: { item: ShelfRowData }) => {
      const rowSelectedBookId =
        editMode &&
        selectedBookId &&
        item.items.some((x) => x.kind === 'BOOK' && x.book.localId === selectedBookId)
          ? selectedBookId
          : null;
      const rowSelectedDecorId =
        editMode &&
        selectedDecorId &&
        item.items.some((x) => x.kind === 'DECORATION' && x.placement.localId === selectedDecorId)
          ? selectedDecorId
          : null;

      return (
        <ShelfRow
          row={item}
          editMode={editMode}
          selectedBookId={rowSelectedBookId}
          selectedDecorId={rowSelectedDecorId}
          mascotCostume={mascotCostume}
          shelfEdgeDecor={shelfEdgeDecor}
          styleMeta={styleMeta}
          colors={colors}
          onPressBook={onPressBook}
          onSelectBook={handleSelectBook}
          onSelectDecor={handleSelectDecor}
          onRemoveDecoration={handleRemoveDecor}
          onOpenAddItem={onOpenAddItem}
        />
      );
    },
    [
      editMode,
      selectedBookId,
      selectedDecorId,
      mascotCostume,
      shelfEdgeDecor,
      styleMeta,
      colors,
      onPressBook,
      handleSelectBook,
      handleSelectDecor,
      handleRemoveDecor,
      onOpenAddItem,
    ]
  );

  const isWalnutHd = styleMeta.id === 'walnut_hd';

  return (
    <View style={{ flex: 1, backgroundColor: 'transparent' }}>
      <FlatList
        data={rows}
        keyExtractor={keyExtractor}
        renderItem={renderRow}
        contentContainerStyle={[
          styles.container,
          isWalnutHd && styles.containerWalnut,
          { paddingBottom: Math.max(130, insets.bottom + 100) },
        ]}
        showsVerticalScrollIndicator={false}
        initialNumToRender={5}
        maxToRenderPerBatch={4}
        windowSize={5}
        removeClippedSubviews={Platform.OS === 'android'}
        ListHeaderComponent={isWalnutHd ? <WalnutTopCorniceSvg /> : undefined}
        ListFooterComponent={
          editMode ? (
            <TouchableOpacity
              onPress={() => {
                animateLayout();
                setExtraRows((r) => r + 1);
              }}
              style={[
                styles.addRowBtn,
                {
                  backgroundColor: styleMeta.isLightBg
                    ? 'rgba(0,0,0,0.06)'
                    : 'rgba(255,255,255,0.14)',
                  borderColor: styleMeta.isLightBg
                    ? 'rgba(0,0,0,0.12)'
                    : 'rgba(255,255,255,0.24)',
                },
              ]}
            >
              <Ionicons
                name="add-circle-outline"
                size={18}
                color={styleMeta.isLightBg ? '#1E2328' : '#FFFFFF'}
              />
              <Text
                style={{
                  color: styleMeta.isLightBg ? '#1E2328' : '#FFFFFF',
                  fontWeight: '700',
                  fontSize: 13,
                }}
              >
                Add Shelf Row
              </Text>
            </TouchableOpacity>
          ) : undefined
        }
      />

      {/* Selected Book or Decoration Edit Bar */}
      {editMode && (selectedBook || selectedDecorId) && (
        <View
          style={[
            styles.selectionBar,
            {
              backgroundColor: colors.surfaceElevated,
              borderColor: colors.border,
              bottom: Math.max(120, insets.bottom + 88),
            },
          ]}
        >
          {selectedBook && (
            <>
              <TouchableOpacity
                onPress={() => {
                  animateLayout();
                  const cur = selectedBookPlacement?.orientation || 'VERTICAL';
                  onFlipBookOrientation(selectedBook.localId, nextOrientation(cur));
                }}
                style={[styles.selBtn, { backgroundColor: colors.primary }]}
              >
                <Ionicons name="sync" size={14} color="#FFF" />
                <Text style={{ color: '#FFF', fontWeight: '700', fontSize: 12 }}>Flip</Text>
              </TouchableOpacity>

              {onCycleSpineStyle && (
                <TouchableOpacity
                  onPress={() => {
                    const order = SPINE_STYLE_OPTIONS.map((o) => o.id);
                    const cur = selectedBook.spineStyle || 'auto';
                    const next = order[(order.indexOf(cur) + 1) % order.length];
                    onCycleSpineStyle(selectedBook, next);
                  }}
                  style={[styles.selBtn, { backgroundColor: colors.surface }]}
                >
                  <Ionicons name="sparkles-outline" size={14} color={colors.primary} />
                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>Spine</Text>
                </TouchableOpacity>
              )}

              {onEditBookAppearance && (
                <TouchableOpacity
                  onPress={() => onEditBookAppearance(selectedBook)}
                  style={[styles.selBtn, { backgroundColor: colors.surface }]}
                >
                  <Ionicons name="color-palette-outline" size={14} color={colors.text} />
                </TouchableOpacity>
              )}
            </>
          )}

          {(selectedBookPlacement || selectedDecorPlacement) && (
            <>
              {(['LEFT', 'RIGHT', 'UP', 'DOWN'] as const).map((dir) => {
                const targetId = (selectedBookPlacement || selectedDecorPlacement)!.localId;
                const icon =
                  dir === 'LEFT'
                    ? 'arrow-back'
                    : dir === 'RIGHT'
                      ? 'arrow-forward'
                      : dir === 'UP'
                        ? 'arrow-up'
                        : 'arrow-down';
                return (
                  <TouchableOpacity
                    key={dir}
                    onPress={() => {
                      animateLayout();
                      onMovePlacement(targetId, dir);
                    }}
                    style={[styles.selBtn, { backgroundColor: colors.surface }]}
                  >
                    <Ionicons name={icon} size={15} color={colors.text} />
                  </TouchableOpacity>
                );
              })}
            </>
          )}

          {selectedDecorId && (
            <TouchableOpacity
              onPress={() => {
                animateLayout();
                const id = selectedDecorId;
                setSelectedDecorId(null);
                onRemoveDecoration(id);
              }}
              style={[styles.selBtn, { backgroundColor: colors.danger }]}
            >
              <Ionicons name="trash-outline" size={14} color="#FFF" />
              <Text style={{ color: '#FFF', fontWeight: '700', fontSize: 12 }}>Remove</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {snowEnabled && <SnowfallOverlay />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: 18,
    flexGrow: 1,
  },
  containerWalnut: {
    paddingTop: 4,
  },
  shelfRowWrap: {
    marginBottom: 24,
    position: 'relative',
  },
  shelfRowWrapWalnut: {
    marginBottom: 0,
  },
  itemsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 16,
    gap: 6,
    minHeight: 148,
  },
  itemsRowWalnut: {
    paddingHorizontal: 22,
    minHeight: 152,
  },
  coverCard: {
    position: 'relative',
    shadowColor: '#000',
    shadowOpacity: 0.28,
    shadowRadius: 5,
    shadowOffset: { width: 2, height: 3 },
    elevation: 6,
  },
  progressTag: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    backgroundColor: 'rgba(18,22,28,0.84)',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 6,
  },
  progressTagText: { color: '#FFF', fontSize: 9, fontWeight: '700' },
  spineCard: {
    width: 34,
    borderRadius: 4,
    paddingVertical: 8,
    paddingHorizontal: 3,
    justifyContent: 'space-between',
    alignItems: 'center',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.28,
    shadowRadius: 4,
    shadowOffset: { width: 2, height: 2 },
    elevation: 5,
  },
  spineCrease: {
    position: 'absolute',
    left: 2,
    top: 0,
    bottom: 0,
    width: 2,
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  spineBandTop: { width: '78%', height: 2.5, backgroundColor: 'rgba(255,255,255,0.5)', borderRadius: 2 },
  spineBandBottom: { width: '78%', height: 2.5, backgroundColor: 'rgba(255,255,255,0.5)', borderRadius: 2 },
  spineText: {
    color: '#FFF',
    fontSize: 8.5,
    fontWeight: '800',
    textAlign: 'center',
  },
  horizontalWrap: {
    width: 90,
    justifyContent: 'flex-end',
    position: 'relative',
    shadowColor: '#000',
    shadowOpacity: 0.24,
    shadowRadius: 3,
    shadowOffset: { width: 1, height: 2 },
    elevation: 4,
  },
  horizontalSpine: {
    height: 24,
    borderRadius: 4,
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  horizontalText: { color: '#FFF', fontSize: 10, fontWeight: '700' },
  pageEdge: {
    height: 6,
    marginHorizontal: 4,
    backgroundColor: '#F3EFE6',
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },
  decorItem: {
    paddingBottom: 0,
    paddingHorizontal: 2,
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  decorShadowHd: {
    position: 'absolute',
    bottom: -1,
    width: '74%',
    height: 7,
    borderRadius: 99,
    backgroundColor: 'rgba(34, 20, 8, 0.24)',
  },
  inlineAddBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#1E2328',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    marginLeft: 6,
    shadowColor: '#000',
    shadowOpacity: 0.24,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  editBadge: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plankWrapper: {
    position: 'relative',
  },
  plankBevel: {
    height: 11,
    marginHorizontal: 0,
    overflow: 'hidden',
  },
  plankHighlight: {
    height: 2.5,
    backgroundColor: 'rgba(255,255,255,0.28)',
  },
  plankEdge: {
    height: 10,
    marginHorizontal: 0,
  },
  plankShadow: {
    height: 7,
    marginHorizontal: 0,
  },
  addRowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginHorizontal: 24,
    marginTop: 6,
    paddingVertical: 11,
    borderRadius: 14,
    borderWidth: 1,
  },
  selectionBar: {
    position: 'absolute',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 24,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 8,
  },
  selBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 16,
  },
});
