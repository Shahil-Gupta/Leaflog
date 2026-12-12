import React, { useCallback, useMemo, useState } from 'react';
import {
  LayoutAnimation,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  UIManager,
  View,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import {
  Book,
  BookFilterOptions,
  BookFormat,
  BookStatus,
  DEFAULT_COLLECTION_IDS,
  LibraryViewMode,
  ShelfOrientation,
  SpineStyleId,
} from '../types/models';
import { BookRepo, CollectionRepo, ShelfRepo } from '../db/repositories';
import { useAppData } from '../context/AppDataContext';
import { useTheme } from '../theme/ThemeContext';
import { ShelfView } from '../components/ShelfView';
import { CarouselView } from '../components/CarouselView';
import { GridView } from '../components/GridView';
import { AddBookModal } from '../components/AddBookModal';
import { AddMultipleBooksModal } from '../components/AddMultipleBooksModal';
import { DiscoverBooksModal } from '../components/DiscoverBooksModal';
import { TbrWheelModal } from '../components/TbrWheelModal';
import { LibraryStyleModal } from '../components/LibraryStyleModal';
import { AddShelfItemModal } from '../components/AddShelfItemModal';
import { ShareBookshelfModal } from '../components/ShareBookshelfModal';
import { getShelfStyle, ShelfWallpaper } from '../components/ShelfArtwork';
import { getEffectiveStreak } from '../services/gamification';
import { logDevWarning } from '../utils/devLog';

if (
  Platform.OS === 'android' &&
  !(globalThis as { nativeFabricUIManager?: unknown }).nativeFabricUIManager &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  try {
    UIManager.setLayoutAnimationEnabledExperimental(true);
  } catch (err) {
    logDevWarning('LayoutAnimation', err);
  }
}

export function MyBooksScreen() {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const {
    books,
    collections,
    shelfPlacements,
    profile,
    activeTimer,
    refreshAll,
    patchBookInState,
    updateProfile,
  } = useAppData();

  const [selectedCollectionId, setSelectedCollectionId] = useState<string>('ALL');
  const [collectionMenuOpen, setCollectionMenuOpen] = useState(false);
  const [newCollectionName, setNewCollectionName] = useState('');

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchText, setSearchText] = useState('');

  const [filterOpen, setFilterOpen] = useState(false);
  const [filters, setFilters] = useState<BookFilterOptions>({
    format: 'ALL',
    status: 'ALL',
    borrowedOrLent: false,
    sortBy: 'RECENT',
  });

  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [addBookModalOpen, setAddBookModalOpen] = useState(false);
  const [editingSpineBook, setEditingSpineBook] = useState<Book | null>(null);
  const [addMultiModalOpen, setAddMultiModalOpen] = useState(false);
  const [discoverModalOpen, setDiscoverModalOpen] = useState(false);
  const [tbrOpen, setTbrOpen] = useState(false);
  const [editShelfMode, setEditShelfMode] = useState(false);
  const [snowEnabled, setSnowEnabled] = useState(false);
  const [styleModalOpen, setStyleModalOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [addItemRowIndex, setAddItemRowIndex] = useState<number | null>(null);

  const viewMode: LibraryViewMode = profile?.libraryView || 'BOOKSHELF';
  const shelfStyle = profile?.shelfStyle || 'bookly';
  const shelfEdgeDecor = profile?.shelfEdgeDecor || 'none';
  const mascotCostume = profile?.mascotCostume || 'none';
  const styleMeta = useMemo(() => getShelfStyle(shelfStyle), [shelfStyle]);
  const onWallpaper = viewMode === 'BOOKSHELF';
  const headerFg = onWallpaper
    ? styleMeta.isLightBg
      ? '#1E2328'
      : '#FFFFFF'
    : colors.text;
  const headerSubFg = onWallpaper
    ? styleMeta.isLightBg
      ? '#5A636E'
      : 'rgba(255,255,255,0.82)'
    : colors.textSecondary;
  const headerPillBg = onWallpaper
    ? styleMeta.isLightBg
      ? 'rgba(0,0,0,0.06)'
      : 'rgba(0,0,0,0.22)'
    : colors.surface;
  const headerPillBorder = onWallpaper
    ? styleMeta.isLightBg
      ? 'rgba(0,0,0,0.1)'
      : 'rgba(255,255,255,0.22)'
    : 'transparent';

  const hasActiveFilter =
    (filters.format && filters.format !== 'ALL') ||
    (filters.status && filters.status !== 'ALL') ||
    Boolean(filters.borrowedOrLent) ||
    filters.sortBy !== 'RECENT';

  const filteredBooks = useMemo(() => {
    let list = [...books];

    if (selectedCollectionId !== 'ALL') {
      list = list.filter((b) => b.collectionIds.includes(selectedCollectionId));
    }

    if (searchText.trim()) {
      const q = searchText.trim().toLowerCase();
      list = list.filter(
        (b) =>
          b.title.toLowerCase().includes(q) ||
          b.author.toLowerCase().includes(q) ||
          (b.isbn && b.isbn.includes(q))
      );
    }

    if (filters.format && filters.format !== 'ALL') {
      list = list.filter((b) => b.format === filters.format);
    }
    if (filters.status && filters.status !== 'ALL') {
      list = list.filter((b) => b.status === filters.status);
    }
    if (filters.borrowedOrLent) {
      list = list.filter((b) => Boolean(b.borrowedFrom || b.lentTo));
    }

    list.sort((a, b) => {
      switch (filters.sortBy) {
        case 'TITLE':
          return a.title.localeCompare(b.title);
        case 'AUTHOR':
          return a.author.localeCompare(b.author);
        case 'RATING':
          return (b.rating || 0) - (a.rating || 0);
        case 'PROGRESS': {
          const pa = a.totalPages > 0 ? a.currentPage / a.totalPages : 0;
          const pb = b.totalPages > 0 ? b.currentPage / b.totalPages : 0;
          return pb - pa;
        }
        case 'RECENT':
        default:
          return (b.lastSessionAt || b.createdAt) - (a.lastSessionAt || a.createdAt);
      }
    });

    return list;
  }, [books, selectedCollectionId, searchText, filters]);

  const activeBook = useMemo(() => {
    if (activeTimer) {
      const b = books.find((x) => x.localId === activeTimer.bookId);
      if (b) return b;
    }
    return books.find((b) => b.status === 'READING') || books[0] || null;
  }, [books, activeTimer]);

  const tbrBooks = useMemo(
    () =>
      books.filter(
        (b) =>
          b.status === 'TO_READ' ||
          b.collectionIds.includes(DEFAULT_COLLECTION_IDS.TO_READ)
      ),
    [books]
  );

  const selectedCollectionLabel =
    selectedCollectionId === 'ALL'
      ? `All books (${books.length})`
      : collections.find((c) => c.localId === selectedCollectionId)?.name || 'Collection';

  const cycleViewMode = async () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    const order: LibraryViewMode[] = ['BOOKSHELF', 'CAROUSEL', 'GRID'];
    const next = order[(order.indexOf(viewMode) + 1) % order.length];
    if (next !== 'BOOKSHELF') setEditShelfMode(false);
    await updateProfile({ libraryView: next });
  };

  const collectionCountMap = useMemo(() => {
    const counts = new Map<string, number>();
    for (const b of books) {
      for (const cid of b.collectionIds) {
        counts.set(cid, (counts.get(cid) ?? 0) + 1);
      }
    }
    return counts;
  }, [books]);

  const handleCreateCollection = async () => {
    if (!newCollectionName.trim()) return;
    await CollectionRepo.create(newCollectionName);
    setNewCollectionName('');
    await refreshAll(['collections']);
  };

  const handleOpenGoodreads = () => {
    setAddMenuOpen(false);
    navigation.navigate('Goodreads');
  };

  const handleShareShelf = () => {
    setShareModalOpen(true);
  };

  const openBookDetail = useCallback(
    (book: Book) => {
      navigation.navigate('BookDetail', { bookId: book.localId });
    },
    [navigation]
  );

  const startReadingBook = useCallback(
    (book: Book) => {
      navigation.navigate('ReadingTimer', { bookId: book.localId });
    },
    [navigation]
  );

  const handleFlipBookOrientation = useCallback(
    async (bookId: string, next: ShelfOrientation) => {
      await ShelfRepo.updateOrientation(bookId, next);
      await refreshAll(['shelf']);
    },
    [refreshAll]
  );

  const handleCycleSpineStyle = useCallback(
    async (book: Book, nextStyle: SpineStyleId) => {
      const updated = await BookRepo.upsert({ ...book, spineStyle: nextStyle });
      patchBookInState(updated);
    },
    [patchBookInState]
  );

  const handleEditBookAppearance = useCallback((book: Book) => {
    setEditingSpineBook(book);
  }, []);

  const handleMovePlacement = useCallback(
    async (placementId: string, dir: 'LEFT' | 'RIGHT' | 'UP' | 'DOWN') => {
      await ShelfRepo.movePlacement(placementId, dir);
      await refreshAll(['shelf']);
    },
    [refreshAll]
  );

  const handleOpenAddItem = useCallback((rowIdx: number) => {
    setAddItemRowIndex(rowIdx);
  }, []);

  const handleRemoveDecoration = useCallback(
    async (placementId: string) => {
      await ShelfRepo.removePlacement(placementId);
      await refreshAll(['shelf']);
    },
    [refreshAll]
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {onWallpaper && <ShelfWallpaper styleId={shelfStyle} />}

      {onWallpaper && editShelfMode ? (
        <>
          <View
            style={[
              styles.row1,
              {
                backgroundColor: 'transparent',
                paddingTop: Math.max(14, insets.top + 8),
              },
            ]}
          >
            <TouchableOpacity
              onPress={() => {
                LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                setEditShelfMode(false);
              }}
              style={[
                styles.circleActionBtn,
                {
                  backgroundColor: headerPillBg,
                  borderColor: headerPillBorder,
                  borderWidth: 1,
                },
              ]}
            >
              <Ionicons name="close" size={22} color={headerFg} />
            </TouchableOpacity>

            <Text style={[styles.editHeaderTitle, { color: headerFg }]}>Edit bookshelf</Text>

            <TouchableOpacity
              onPress={() => {
                LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                setEditShelfMode(false);
              }}
              style={[
                styles.circleActionBtn,
                { backgroundColor: styleMeta.isLightBg ? '#1E2328' : '#E3F2FD' },
              ]}
            >
              <Ionicons
                name="checkmark"
                size={22}
                color={styleMeta.isLightBg ? '#FFFFFF' : '#1E2328'}
              />
            </TouchableOpacity>
          </View>

          <View
            style={[
              styles.row2,
              {
                backgroundColor: 'transparent',
                borderBottomColor: styleMeta.isLightBg
                  ? 'rgba(0,0,0,0.08)'
                  : 'rgba(255,255,255,0.14)',
              },
            ]}
          >
            <Text style={{ color: headerSubFg, fontSize: 12.5, fontWeight: '500' }}>
              Tap a book or item to edit & rearrange
            </Text>
            <TouchableOpacity
              onPress={() => setStyleModalOpen(true)}
              style={[
                styles.stylePillBtn,
                {
                  backgroundColor: headerPillBg,
                  borderColor: headerPillBorder,
                },
              ]}
            >
              <Ionicons name="color-palette-outline" size={17} color={headerFg} />
              <Text style={{ color: headerFg, fontSize: 13.5, fontWeight: '700' }}>Style</Text>
            </TouchableOpacity>
          </View>
        </>
      ) : (
        <>
          {/* Bookly Row 1 Header: [+][Collections][Goodreads] [Centered Logo] [Filter][Search][Settings] */}
          <View
            style={[
              styles.row1,
              {
                backgroundColor: onWallpaper ? 'transparent' : colors.background,
                paddingTop: Math.max(14, insets.top + 8),
              },
            ]}
          >
            <View style={styles.rowSide}>
              <TouchableOpacity
                onPress={() => setAddMenuOpen(true)}
                style={[
                  styles.iconAction,
                  onWallpaper && {
                    backgroundColor: headerPillBg,
                    borderColor: headerPillBorder,
                    borderWidth: 1,
                    borderRadius: 19,
                    width: 36,
                    height: 36,
                    alignItems: 'center',
                    justifyContent: 'center',
                  },
                ]}
              >
                <Ionicons name="add" size={22} color={headerFg} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setCollectionMenuOpen(true)}
                style={[
                  styles.iconAction,
                  onWallpaper && {
                    backgroundColor: headerPillBg,
                    borderColor: headerPillBorder,
                    borderWidth: 1,
                    borderRadius: 19,
                    width: 36,
                    height: 36,
                    alignItems: 'center',
                    justifyContent: 'center',
                  },
                ]}
              >
                <Ionicons name="folder-open-outline" size={18} color={headerFg} />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleOpenGoodreads}
                accessibilityLabel="Sync Goodreads"
                style={[
                  styles.iconAction,
                  onWallpaper && {
                    backgroundColor: headerPillBg,
                    borderColor: headerPillBorder,
                    borderWidth: 1,
                    borderRadius: 19,
                    width: 36,
                    height: 36,
                    alignItems: 'center',
                    justifyContent: 'center',
                  },
                ]}
              >
                <Text
                  style={{
                    color: headerFg,
                    fontSize: 16,
                    fontWeight: '800',
                    fontFamily: Platform.OS === 'android' ? 'serif' : undefined,
                    lineHeight: 19,
                  }}
                >
                  g
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.brandWrap}>
              <View style={{ alignItems: 'center' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <MaterialCommunityIcons
                    name="book-open-page-variant"
                    size={17}
                    color={onWallpaper ? headerFg : colors.primary}
                  />
                  <Text style={[styles.brandText, { color: headerFg }]}>LeafLog</Text>
                </View>
                <View
                  style={[
                    styles.brandUnderline,
                    { backgroundColor: onWallpaper ? headerSubFg : colors.primary },
                  ]}
                />
              </View>
            </View>

            <View style={[styles.rowSide, { justifyContent: 'flex-end' }]}>
              <TouchableOpacity
                onPress={() => setFilterOpen(true)}
                style={[
                  styles.iconAction,
                  onWallpaper && {
                    backgroundColor: headerPillBg,
                    borderColor: headerPillBorder,
                    borderWidth: 1,
                    borderRadius: 19,
                    width: 36,
                    height: 36,
                    alignItems: 'center',
                    justifyContent: 'center',
                  },
                ]}
              >
                <Ionicons name="options-outline" size={18} color={headerFg} />
                {hasActiveFilter && (
                  <View style={[styles.filterDot, { backgroundColor: colors.primary }]} />
                )}
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                  setSearchOpen((v) => !v);
                }}
                style={[
                  styles.iconAction,
                  onWallpaper && {
                    backgroundColor: headerPillBg,
                    borderColor: headerPillBorder,
                    borderWidth: 1,
                    borderRadius: 19,
                    width: 36,
                    height: 36,
                    alignItems: 'center',
                    justifyContent: 'center',
                  },
                ]}
              >
                <Ionicons
                  name="search-outline"
                  size={18}
                  color={searchOpen ? colors.primaryLight : headerFg}
                />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => navigation.navigate('Settings')}
                style={[
                  styles.iconAction,
                  onWallpaper && {
                    backgroundColor: headerPillBg,
                    borderColor: headerPillBorder,
                    borderWidth: 1,
                    borderRadius: 19,
                    width: 36,
                    height: 36,
                    alignItems: 'center',
                    justifyContent: 'center',
                  },
                ]}
              >
                <Ionicons name="settings-outline" size={18} color={headerFg} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Bookly Row 2 Shelf Chrome: [TBR] [Snow] | [All books ▾] | [Play] [View] [Edit] [Share] */}
          <View
            style={[
              styles.row2,
              {
                borderBottomColor: onWallpaper ? 'transparent' : colors.border,
                backgroundColor: onWallpaper ? 'transparent' : colors.background,
              },
            ]}
          >
            <View style={styles.row2Side}>
              <TouchableOpacity
                onPress={() => setTbrOpen(true)}
                style={[
                  styles.miniIconBtn,
                  { backgroundColor: headerPillBg, borderColor: headerPillBorder, borderWidth: onWallpaper ? 1 : 0 },
                ]}
              >
                <MaterialCommunityIcons
                  name="dharmachakra"
                  size={18}
                  color={onWallpaper ? headerFg : colors.accent}
                />
              </TouchableOpacity>
              {viewMode === 'BOOKSHELF' && (
                <TouchableOpacity
                  onPress={() => setSnowEnabled((v) => !v)}
                  style={[
                    styles.miniIconBtn,
                    {
                      backgroundColor: snowEnabled ? colors.primary : headerPillBg,
                      borderColor: headerPillBorder,
                      borderWidth: onWallpaper ? 1 : 0,
                    },
                  ]}
                >
                  <Ionicons
                    name="snow"
                    size={16}
                    color={snowEnabled || onWallpaper ? headerFg : colors.primary}
                  />
                </TouchableOpacity>
              )}
            </View>

            <TouchableOpacity
              onPress={() => setCollectionMenuOpen(true)}
              style={[
                styles.collectionPill,
                {
                  backgroundColor: headerPillBg,
                  borderColor: headerPillBorder,
                  borderWidth: onWallpaper ? 1 : 0,
                },
              ]}
            >
              <Text numberOfLines={1} style={[styles.collectionPillText, { color: headerFg }]}>
                {selectedCollectionLabel}
              </Text>
              <Ionicons name="chevron-down" size={14} color={headerSubFg} />
            </TouchableOpacity>

            <View style={[styles.row2Side, { justifyContent: 'flex-end' }]}>
              <TouchableOpacity
                onPress={() => {
                  if (activeBook) startReadingBook(activeBook);
                  else setAddBookModalOpen(true);
                }}
                style={[
                  styles.miniIconBtn,
                  { backgroundColor: activeTimer ? colors.success : colors.primary },
                ]}
              >
                <Ionicons name={activeTimer ? 'timer' : 'play'} size={16} color="#FFF" />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={cycleViewMode}
                style={[
                  styles.miniIconBtn,
                  { backgroundColor: headerPillBg, borderColor: headerPillBorder, borderWidth: onWallpaper ? 1 : 0 },
                ]}
              >
                <MaterialCommunityIcons
                  name={
                    viewMode === 'BOOKSHELF'
                      ? 'bookshelf'
                      : viewMode === 'CAROUSEL'
                        ? 'view-carousel'
                        : 'view-grid'
                  }
                  size={17}
                  color={headerFg}
                />
              </TouchableOpacity>
              {viewMode === 'BOOKSHELF' && (
                <TouchableOpacity
                  onPress={() => {
                    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                    setEditShelfMode(true);
                  }}
                  style={[
                    styles.miniIconBtn,
                    { backgroundColor: headerPillBg, borderColor: headerPillBorder, borderWidth: onWallpaper ? 1 : 0 },
                  ]}
                >
                  <Ionicons name="pencil" size={15} color={headerFg} />
                </TouchableOpacity>
              )}
              <TouchableOpacity
                onPress={handleShareShelf}
                style={[
                  styles.miniIconBtn,
                  { backgroundColor: headerPillBg, borderColor: headerPillBorder, borderWidth: onWallpaper ? 1 : 0 },
                ]}
              >
                <Ionicons name="share-social-outline" size={16} color={headerFg} />
              </TouchableOpacity>
            </View>
          </View>
        </>
      )}

      {searchOpen && !editShelfMode && (
        <View style={[styles.searchBar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            value={searchText}
            onChangeText={setSearchText}
            placeholder="Search title, author, or ISBN..."
            placeholderTextColor={colors.textMuted}
            autoFocus
            style={[styles.searchInput, { color: colors.text }]}
          />
          {searchText.length > 0 && (
            <TouchableOpacity onPress={() => setSearchText('')}>
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Main Content */}
      {filteredBooks.length === 0 ? (
        <View style={styles.emptyBox}>
          <MaterialCommunityIcons name="bookshelf" size={64} color={onWallpaper ? headerSubFg : colors.textMuted} />
          <Text style={[styles.emptyTitle, { color: headerFg }]}>Your shelf is waiting</Text>
          <Text style={[styles.emptySub, { color: headerSubFg }]}>
            Search online, scan an ISBN, or bring all your books automatically from Goodreads.
          </Text>
          <View style={styles.emptyActions}>
            <TouchableOpacity
              onPress={() => setAddMenuOpen(true)}
              style={[styles.emptyCta, { backgroundColor: colors.primary }]}
            >
              <Ionicons name="add" size={20} color="#FFF" />
              <Text style={{ color: '#FFF', fontWeight: '700', fontSize: 15 }}>Add Books</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleOpenGoodreads}
              style={[
                styles.emptyCta,
                {
                  backgroundColor: onWallpaper ? headerPillBg : colors.surface,
                  borderWidth: 1,
                  borderColor: onWallpaper ? headerPillBorder : colors.border,
                },
              ]}
            >
              <Ionicons name="cloud-download-outline" size={18} color={headerFg} />
              <Text style={{ color: headerFg, fontWeight: '700', fontSize: 15 }}>
                Sync Goodreads
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : viewMode === 'BOOKSHELF' ? (
        <ShelfView
          books={filteredBooks}
          placements={shelfPlacements}
          editMode={editShelfMode}
          snowEnabled={snowEnabled}
          shelfStyle={shelfStyle}
          shelfEdgeDecor={shelfEdgeDecor}
          mascotCostume={mascotCostume}
          onPressBook={openBookDetail}
          onFlipBookOrientation={handleFlipBookOrientation}
          onCycleSpineStyle={handleCycleSpineStyle}
          onEditBookAppearance={handleEditBookAppearance}
          onMovePlacement={handleMovePlacement}
          onOpenAddItem={handleOpenAddItem}
          onRemoveDecoration={handleRemoveDecoration}
        />
      ) : viewMode === 'CAROUSEL' ? (
        <CarouselView
          books={filteredBooks}
          onPressBook={openBookDetail}
          onStartReading={startReadingBook}
        />
      ) : (
        <GridView books={filteredBooks} onPressBook={openBookDetail} />
      )}

      {/* Bookly 4-Option Add Book Popup Menu */}
      <Modal
        visible={addMenuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setAddMenuOpen(false)}
      >
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={() => setAddMenuOpen(false)}
        >
          <View
            style={[
              styles.popupCard,
              {
                backgroundColor: colors.surfaceElevated,
                marginBottom: Math.max(96, insets.bottom + 84),
              },
            ]}
          >
            <Text style={[styles.popupTitle, { color: colors.text }]}>Add to Library</Text>

            <TouchableOpacity
              onPress={() => {
                setAddMenuOpen(false);
                setAddBookModalOpen(true);
              }}
              style={styles.popupRow}
            >
              <Ionicons name="book-outline" size={20} color={colors.primary} />
              <Text style={[styles.popupText, { color: colors.text }]}>Add single book</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                setAddMenuOpen(false);
                setAddMultiModalOpen(true);
              }}
              style={styles.popupRow}
            >
              <Ionicons name="albums-outline" size={20} color={colors.accent} />
              <Text style={[styles.popupText, { color: colors.text }]}>Add multiple books</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => {
                setAddMenuOpen(false);
                setDiscoverModalOpen(true);
              }}
              style={styles.popupRow}
            >
              <Ionicons name="sparkles-outline" size={20} color={colors.warning} />
              <Text style={[styles.popupText, { color: colors.text }]}>Discover Books</Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={handleOpenGoodreads} style={styles.popupRow}>
              <Ionicons name="cloud-download-outline" size={20} color={colors.success} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.popupText, { color: colors.text }]}>
                  Sync Goodreads Account
                </Text>
                <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>
                  Sign in or link profile to import all books
                </Text>
              </View>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Collection Picker Modal */}
      <Modal
        visible={collectionMenuOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setCollectionMenuOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.sheetCard,
              {
                backgroundColor: colors.surfaceElevated,
                paddingBottom: Math.max(28, insets.bottom + 18),
              },
            ]}
          >
            <View style={styles.sheetHeader}>
              <Text style={[styles.popupTitle, { color: colors.text }]}>Collections</Text>
              <TouchableOpacity onPress={() => setCollectionMenuOpen(false)}>
                <Ionicons name="close" size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 300 }}>
              <TouchableOpacity
                onPress={() => {
                  setSelectedCollectionId('ALL');
                  setCollectionMenuOpen(false);
                }}
                style={styles.colRow}
              >
                <Text
                  style={{
                    color: selectedCollectionId === 'ALL' ? colors.primary : colors.text,
                    fontWeight: selectedCollectionId === 'ALL' ? '700' : '500',
                    fontSize: 15,
                  }}
                >
                  All books ({books.length})
                </Text>
              </TouchableOpacity>

              {collections.map((c) => {
                const count = collectionCountMap.get(c.localId) ?? 0;
                const active = selectedCollectionId === c.localId;
                return (
                  <View key={c.localId} style={styles.colRow}>
                    <TouchableOpacity
                      style={{ flex: 1 }}
                      onPress={() => {
                        setSelectedCollectionId(c.localId);
                        setCollectionMenuOpen(false);
                      }}
                    >
                      <Text
                        style={{
                          color: active ? colors.primary : colors.text,
                          fontWeight: active ? '700' : '500',
                          fontSize: 15,
                        }}
                      >
                        {c.name} ({count})
                      </Text>
                    </TouchableOpacity>
                    {!c.isDefault && (
                      <TouchableOpacity
                        onPress={async () => {
                          await CollectionRepo.softDelete(c.localId);
                          if (selectedCollectionId === c.localId) setSelectedCollectionId('ALL');
                          await refreshAll(['collections', 'books']);
                        }}
                      >
                        <Ionicons name="trash-outline" size={18} color={colors.danger} />
                      </TouchableOpacity>
                    )}
                  </View>
                );
              })}
            </ScrollView>

            <View style={styles.newColRow}>
              <TextInput
                value={newCollectionName}
                onChangeText={setNewCollectionName}
                placeholder="New collection name..."
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.newColInput,
                  { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              />
              <TouchableOpacity
                onPress={handleCreateCollection}
                style={[styles.newColBtn, { backgroundColor: colors.primary }]}
              >
                <Text style={{ color: '#FFF', fontWeight: '700' }}>Create</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Filter & Sort Modal */}
      <Modal
        visible={filterOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setFilterOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.sheetCard,
              {
                backgroundColor: colors.surfaceElevated,
                paddingBottom: Math.max(28, insets.bottom + 18),
              },
            ]}
          >
            <View style={styles.sheetHeader}>
              <Text style={[styles.popupTitle, { color: colors.text }]}>Filter & Sort</Text>
              <TouchableOpacity onPress={() => setFilterOpen(false)}>
                <Ionicons name="close" size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.filterLabel, { color: colors.textSecondary }]}>Sort By</Text>
            <View style={styles.chipRow}>
              {(
                [
                  ['RECENT', 'Recent'],
                  ['TITLE', 'Title'],
                  ['AUTHOR', 'Author'],
                  ['PROGRESS', 'Progress'],
                  ['RATING', 'Rating'],
                ] as Array<[BookFilterOptions['sortBy'], string]>
              ).map(([key, label]) => {
                const active = filters.sortBy === key;
                return (
                  <TouchableOpacity
                    key={key}
                    onPress={() => setFilters((f) => ({ ...f, sortBy: key }))}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? colors.primary : colors.surface,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text style={{ color: active ? '#FFF' : colors.text, fontSize: 13 }}>
                      {label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={[styles.filterLabel, { color: colors.textSecondary }]}>Format</Text>
            <View style={styles.chipRow}>
              {(['ALL', 'PHYSICAL', 'EBOOK', 'AUDIOBOOK'] as Array<'ALL' | BookFormat>).map((fmt) => {
                const active = filters.format === fmt;
                return (
                  <TouchableOpacity
                    key={fmt}
                    onPress={() => setFilters((f) => ({ ...f, format: fmt }))}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? colors.primary : colors.surface,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text style={{ color: active ? '#FFF' : colors.text, fontSize: 13 }}>
                      {fmt === 'ALL' ? 'All' : fmt}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={[styles.filterLabel, { color: colors.textSecondary }]}>Status</Text>
            <View style={styles.chipRow}>
              {(['ALL', 'READING', 'TO_READ', 'FINISHED', 'DNF'] as Array<'ALL' | BookStatus>).map(
                (st) => {
                  const active = filters.status === st;
                  return (
                    <TouchableOpacity
                      key={st}
                      onPress={() => setFilters((f) => ({ ...f, status: st }))}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? colors.primary : colors.surface,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text style={{ color: active ? '#FFF' : colors.text, fontSize: 13 }}>
                        {st}
                      </Text>
                    </TouchableOpacity>
                  );
                }
              )}
            </View>

            <TouchableOpacity
              onPress={() =>
                setFilters({
                  format: 'ALL',
                  status: 'ALL',
                  borrowedOrLent: false,
                  sortBy: 'RECENT',
                })
              }
              style={{ marginTop: 14, alignSelf: 'center' }}
            >
              <Text style={{ color: colors.primary, fontWeight: '600' }}>Reset Filters</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <AddBookModal
        visible={addBookModalOpen || editingSpineBook !== null}
        editingBook={editingSpineBook}
        onClose={() => {
          setAddBookModalOpen(false);
          setEditingSpineBook(null);
        }}
        onSaved={() => {
          setEditingSpineBook(null);
        }}
      />

      <ShareBookshelfModal
        visible={shareModalOpen}
        books={filteredBooks}
        placements={shelfPlacements}
        shelfStyle={shelfStyle}
        shelfEdgeDecor={shelfEdgeDecor}
        mascotCostume={mascotCostume}
        streakDays={getEffectiveStreak(profile)}
        onClose={() => setShareModalOpen(false)}
      />

      <AddMultipleBooksModal
        visible={addMultiModalOpen}
        onClose={() => setAddMultiModalOpen(false)}
        onSavedCount={() => {}}
      />

      <DiscoverBooksModal
        visible={discoverModalOpen}
        onClose={() => setDiscoverModalOpen(false)}
      />

      <TbrWheelModal
        visible={tbrOpen}
        tbrBooks={tbrBooks}
        onClose={() => setTbrOpen(false)}
        onSelectBook={openBookDetail}
        onStartReading={startReadingBook}
      />

      <LibraryStyleModal
        visible={styleModalOpen}
        currentStyle={shelfStyle}
        currentDecoration={shelfEdgeDecor}
        onSelectStyle={async (styleId) => {
          await updateProfile({ shelfStyle: styleId });
        }}
        onSelectDecoration={async (decId) => {
          await updateProfile({ shelfEdgeDecor: decId });
        }}
        onClose={() => setStyleModalOpen(false)}
      />

      <AddShelfItemModal
        visible={addItemRowIndex !== null}
        diamonds={profile?.diamonds ?? 0}
        currentCostume={mascotCostume}
        onAddItem={async (itemKey) => {
          const targetRow = addItemRowIndex ?? 0;
          setAddItemRowIndex(null);
          await ShelfRepo.addDecoration(targetRow, itemKey);
          await refreshAll(['shelf']);
        }}
        onSelectCostume={async (costume) => {
          await updateProfile({ mascotCostume: costume });
          const hasBloo = shelfPlacements.some(
            (p) => p.itemType === 'DECORATION' && p.decorationKey === 'bloo'
          );
          if (!hasBloo) {
            await ShelfRepo.addDecoration(addItemRowIndex ?? 0, 'bloo');
            await refreshAll(['shelf']);
          }
          setAddItemRowIndex(null);
        }}
        onClose={() => setAddItemRowIndex(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  row1: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 6,
  },
  circleActionBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editHeaderTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  stylePillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 18,
    borderWidth: 1,
  },
  rowSide: { flexDirection: 'row', alignItems: 'center', gap: 5, width: 126 },
  brandWrap: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  brandText: { fontSize: 17.5, fontWeight: '800', fontStyle: 'italic', letterSpacing: 0.4 },
  brandUnderline: { width: 66, height: 1.8, borderRadius: 1, marginTop: 2 },
  iconAction: { padding: 5, position: 'relative' },
  filterDot: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  row2: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 10,
    paddingTop: 4,
    borderBottomWidth: 1,
  },
  row2Side: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  miniIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  collectionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    maxWidth: 146,
  },
  collectionPillText: { fontSize: 12.5, fontWeight: '700' },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  searchInput: { flex: 1, fontSize: 14, paddingVertical: 4 },
  emptyBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    paddingBottom: 110,
    gap: 10,
  },
  emptyTitle: { fontSize: 19, fontWeight: '700' },
  emptySub: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
  emptyActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, marginTop: 8 },
  emptyCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 24,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.48)',
    justifyContent: 'flex-end',
  },
  popupCard: {
    margin: 20,
    borderRadius: 20,
    padding: 16,
    gap: 8,
  },
  popupTitle: { fontSize: 17, fontWeight: '700', marginBottom: 4 },
  popupRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  popupText: { fontSize: 15, fontWeight: '600' },
  progressBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.58)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  progressBox: {
    width: '100%',
    borderRadius: 20,
    padding: 22,
    alignItems: 'center',
    gap: 12,
  },
  sheetCard: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 20,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  colRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
  },
  newColRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  newColInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
  },
  newColBtn: {
    paddingHorizontal: 16,
    justifyContent: 'center',
    borderRadius: 10,
  },
  filterLabel: { fontSize: 12, fontWeight: '700', marginTop: 12, marginBottom: 8 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 18, borderWidth: 1 },
});
