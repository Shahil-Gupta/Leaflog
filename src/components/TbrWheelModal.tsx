import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Svg, { Circle, G, Path, Text as SvgText } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { Book } from '../types/models';
import { useTheme } from '../theme/ThemeContext';
import { SPINE_PALETTE } from '../theme/tokens';
import { BookCover } from './BookCover';
import { logDevWarning } from '../utils/devLog';

const DEFAULT_WHEEL_IDS_KEY = 'leaflog_default_wheel_ids_v1';
const CUSTOM_WHEEL_IDS_KEY = 'leaflog_custom_wheel_ids_v1';
const MAX_WHEEL_SLICES = 12;

interface Props {
  visible: boolean;
  tbrBooks: Book[];
  allBooks?: Book[];
  onClose: () => void;
  onSelectBook: (book: Book) => void;
  onStartReading: (book: Book) => void;
}

type WheelMode = 'DEFAULT' | 'CUSTOM';
type WheelViewTab = 'WHEEL' | 'PICKER';
type PickerScope = 'TBR' | 'ALL';

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180.0;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function slicePath(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArcFlag} 0 ${end.x} ${end.y} Z`;
}

export function TbrWheelModal({
  visible,
  tbrBooks,
  allBooks,
  onClose,
  onSelectBook,
  onStartReading,
}: Props) {
  const { colors } = useTheme();
  const spinAnim = useRef(new Animated.Value(0)).current;
  const currentDeg = useRef(0);

  const [spinning, setSpinning] = useState(false);
  const [picked, setPicked] = useState<Book | null>(null);

  const [mode, setMode] = useState<WheelMode>('DEFAULT');
  const [viewTab, setViewTab] = useState<WheelViewTab>('WHEEL');
  const [pickerScope, setPickerScope] = useState<PickerScope>('TBR');
  const [searchText, setSearchText] = useState('');

  const [savedDefaultIds, setSavedDefaultIds] = useState<string[] | null>(null);
  const [customIds, setCustomIds] = useState<string[]>([]);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const libraryBooks = useMemo(
    () => (allBooks && allBooks.length > 0 ? allBooks : tbrBooks),
    [allBooks, tbrBooks]
  );

  const bookById = useMemo(() => {
    const map = new Map<string, Book>();
    for (const b of libraryBooks) map.set(b.localId, b);
    return map;
  }, [libraryBooks]);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    (async () => {
      try {
        const [rawDef, rawCustom] = await Promise.all([
          AsyncStorage.getItem(DEFAULT_WHEEL_IDS_KEY),
          AsyncStorage.getItem(CUSTOM_WHEEL_IDS_KEY),
        ]);
        if (!active) return;

        if (rawDef) {
          const parsed = JSON.parse(rawDef);
          if (Array.isArray(parsed)) {
            setSavedDefaultIds(parsed.filter((id) => typeof id === 'string'));
          } else {
            setSavedDefaultIds(null);
          }
        } else {
          setSavedDefaultIds(null);
        }

        if (rawCustom) {
          const parsedCustom = JSON.parse(rawCustom);
          if (Array.isArray(parsedCustom)) {
            setCustomIds(parsedCustom.filter((id) => typeof id === 'string'));
          }
        } else {
          setCustomIds(tbrBooks.slice(0, 8).map((b) => b.localId));
        }
      } catch (err) {
        logDevWarning('loadWheelPrefs', err);
      }
      if (active) {
        setViewTab('WHEEL');
        setSavedNotice(null);
      }
    })();
    return () => {
      active = false;
    };
  }, [visible, tbrBooks]);

  const defaultSlices = useMemo(() => {
    if (savedDefaultIds && savedDefaultIds.length > 0) {
      const resolved = savedDefaultIds
        .map((id) => bookById.get(id))
        .filter((b): b is Book => Boolean(b))
        .slice(0, MAX_WHEEL_SLICES);
      if (resolved.length > 0) return resolved;
    }
    return tbrBooks.slice(0, 8);
  }, [savedDefaultIds, bookById, tbrBooks]);

  const customSlices = useMemo(() => {
    return customIds
      .map((id) => bookById.get(id))
      .filter((b): b is Book => Boolean(b))
      .slice(0, MAX_WHEEL_SLICES);
  }, [customIds, bookById]);

  const slices = mode === 'DEFAULT' ? defaultSlices : customSlices;

  const pickerList = useMemo(() => {
    const base = pickerScope === 'TBR' ? tbrBooks : libraryBooks;
    const q = searchText.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (b) =>
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q)
    );
  }, [pickerScope, tbrBooks, libraryBooks, searchText]);

  const persistCustomIds = async (next: string[]) => {
    setCustomIds(next);
    try {
      await AsyncStorage.setItem(CUSTOM_WHEEL_IDS_KEY, JSON.stringify(next));
    } catch (err) {
      logDevWarning('saveCustomWheel', err);
    }
  };

  const handleToggleBook = async (bookId: string) => {
    setPicked(null);
    setSavedNotice(null);
    if (customIds.includes(bookId)) {
      await persistCustomIds(customIds.filter((id) => id !== bookId));
    } else {
      if (customIds.length >= MAX_WHEEL_SLICES) {
        setSavedNotice(`Max ${MAX_WHEEL_SLICES} books on wheel`);
        return;
      }
      await persistCustomIds([...customIds, bookId]);
    }
  };

  const handleSaveAsDefault = async () => {
    const idsToSave = customSlices.map((b) => b.localId);
    if (idsToSave.length === 0) return;
    try {
      await AsyncStorage.setItem(DEFAULT_WHEEL_IDS_KEY, JSON.stringify(idsToSave));
      setSavedDefaultIds(idsToSave);
      setMode('DEFAULT');
      setSavedNotice('Saved as your Default Wheel!');
    } catch (err) {
      logDevWarning('saveDefaultWheel', err);
    }
  };

  const handleResetDefault = async () => {
    try {
      await AsyncStorage.removeItem(DEFAULT_WHEEL_IDS_KEY);
      setSavedDefaultIds(null);
      setMode('DEFAULT');
      setSavedNotice('Default Wheel reset to auto To-Read books.');
    } catch (err) {
      logDevWarning('resetDefaultWheel', err);
    }
  };

  const handleSpin = () => {
    if (spinning || slices.length === 0) return;
    setSpinning(true);
    setPicked(null);

    const winnerIdx = Math.floor(Math.random() * slices.length);
    const sliceAngle = 360 / slices.length;
    const centerOfWinner = winnerIdx * sliceAngle + sliceAngle / 2;
    const targetMod = (360 - centerOfWinner) % 360;
    const delta = 1440 + ((targetMod - (currentDeg.current % 360) + 360) % 360);
    const nextDeg = currentDeg.current + delta;
    currentDeg.current = nextDeg;

    Animated.timing(spinAnim, {
      toValue: nextDeg,
      duration: 2800,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      setSpinning(false);
      setPicked(slices[winnerIdx]);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch((err) =>
        logDevWarning('tbrWheelHaptics', err)
      );
    });
  };

  const rotate = spinAnim.interpolate({
    inputRange: [0, 360],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: colors.surfaceElevated }]}>
          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.text }]}>TBR Spin Wheel</Text>
            <TouchableOpacity onPress={onClose} disabled={spinning}>
              <Ionicons name="close" size={24} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Mode + View Switcher */}
          <View style={[styles.segmentWrap, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <TouchableOpacity
              disabled={spinning}
              onPress={() => {
                setMode('DEFAULT');
                setViewTab('WHEEL');
                setPicked(null);
              }}
              style={[
                styles.segmentBtn,
                viewTab === 'WHEEL' && mode === 'DEFAULT' && { backgroundColor: colors.primary },
              ]}
            >
              <Text
                style={[
                  styles.segmentText,
                  { color: viewTab === 'WHEEL' && mode === 'DEFAULT' ? '#FFF' : colors.textSecondary },
                ]}
              >
                Default ({defaultSlices.length})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              disabled={spinning}
              onPress={() => {
                setMode('CUSTOM');
                setViewTab('WHEEL');
                setPicked(null);
              }}
              style={[
                styles.segmentBtn,
                viewTab === 'WHEEL' && mode === 'CUSTOM' && { backgroundColor: colors.primary },
              ]}
            >
              <Text
                style={[
                  styles.segmentText,
                  { color: viewTab === 'WHEEL' && mode === 'CUSTOM' ? '#FFF' : colors.textSecondary },
                ]}
              >
                Custom ({customSlices.length})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              disabled={spinning}
              onPress={() => {
                setMode('CUSTOM');
                setViewTab('PICKER');
              }}
              style={[
                styles.segmentBtn,
                viewTab === 'PICKER' && { backgroundColor: colors.accent },
              ]}
            >
              <Text
                style={[
                  styles.segmentText,
                  { color: viewTab === 'PICKER' ? '#FFF' : colors.textSecondary },
                ]}
              >
                Select Books
              </Text>
            </TouchableOpacity>
          </View>

          {savedNotice ? (
            <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '700', textAlign: 'center', marginBottom: 6 }}>
              {savedNotice}
            </Text>
          ) : null}

          {viewTab === 'PICKER' ? (
            <View style={{ maxHeight: 420 }}>
              <View style={styles.pickerControls}>
                <View style={[styles.scopeRow, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <TouchableOpacity
                    onPress={() => setPickerScope('TBR')}
                    style={[
                      styles.scopeBtn,
                      pickerScope === 'TBR' && { backgroundColor: colors.primary },
                    ]}
                  >
                    <Text
                      style={{
                        color: pickerScope === 'TBR' ? '#FFF' : colors.textSecondary,
                        fontSize: 12,
                        fontWeight: '700',
                      }}
                    >
                      To Read ({tbrBooks.length})
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setPickerScope('ALL')}
                    style={[
                      styles.scopeBtn,
                      pickerScope === 'ALL' && { backgroundColor: colors.primary },
                    ]}
                  >
                    <Text
                      style={{
                        color: pickerScope === 'ALL' ? '#FFF' : colors.textSecondary,
                        fontSize: 12,
                        fontWeight: '700',
                      }}
                    >
                      All Books ({libraryBooks.length})
                    </Text>
                  </TouchableOpacity>
                </View>

                <TextInput
                  value={searchText}
                  onChangeText={setSearchText}
                  placeholder="Search books to put on wheel..."
                  placeholderTextColor={colors.textMuted}
                  style={[
                    styles.searchInput,
                    {
                      color: colors.text,
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                />
              </View>

              <ScrollView style={{ maxHeight: 240 }} showsVerticalScrollIndicator={false}>
                {pickerList.length === 0 ? (
                  <Text style={{ color: colors.textMuted, textAlign: 'center', paddingVertical: 20 }}>
                    No books match your filter.
                  </Text>
                ) : (
                  pickerList.map((b) => {
                    const selected = customIds.includes(b.localId);
                    return (
                      <TouchableOpacity
                        key={b.localId}
                        onPress={() => handleToggleBook(b.localId)}
                        style={[
                          styles.pickRow,
                          {
                            backgroundColor: selected ? `${colors.primary}18` : colors.surface,
                            borderColor: selected ? colors.primary : colors.border,
                          },
                        ]}
                      >
                        <BookCover book={b} width={34} height={50} borderRadius={4} />
                        <View style={{ flex: 1 }}>
                          <Text numberOfLines={1} style={{ color: colors.text, fontWeight: '700', fontSize: 13.5 }}>
                            {b.title}
                          </Text>
                          <Text numberOfLines={1} style={{ color: colors.textSecondary, fontSize: 11.5 }}>
                            {b.author}
                          </Text>
                        </View>
                        <Ionicons
                          name={selected ? 'checkbox' : 'square-outline'}
                          size={22}
                          color={selected ? colors.primary : colors.textMuted}
                        />
                      </TouchableOpacity>
                    );
                  })
                )}
              </ScrollView>

              <View style={styles.pickerFooter}>
                <TouchableOpacity
                  onPress={handleSaveAsDefault}
                  disabled={customSlices.length === 0}
                  style={[
                    styles.smallActionBtn,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                      opacity: customSlices.length === 0 ? 0.5 : 1,
                    },
                  ]}
                >
                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>
                    Save as Default
                  </Text>
                </TouchableOpacity>

                {savedDefaultIds && (
                  <TouchableOpacity
                    onPress={handleResetDefault}
                    style={[styles.smallActionBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
                  >
                    <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 12 }}>
                      Reset Default
                    </Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  onPress={() => setViewTab('WHEEL')}
                  style={[styles.smallActionBtn, { backgroundColor: colors.primary, borderColor: colors.primary }]}
                >
                  <Text style={{ color: '#FFF', fontWeight: '700', fontSize: 12 }}>
                    Done ({customSlices.length})
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : slices.length === 0 ? (
            <View style={{ padding: 24, alignItems: 'center', gap: 10 }}>
              <Ionicons name="albums-outline" size={44} color={colors.textMuted} />
              <Text style={{ color: colors.textSecondary, textAlign: 'center' }}>
                {mode === 'CUSTOM'
                  ? 'Pick at least one book in "Select Books" to spin your custom wheel!'
                  : 'Add books to your "To Read" shelf or select books manually to spin the wheel!'}
              </Text>
              <TouchableOpacity
                onPress={() => {
                  setMode('CUSTOM');
                  setViewTab('PICKER');
                }}
                style={[styles.btn, { backgroundColor: colors.primary, paddingHorizontal: 20 }]}
              >
                <Text style={styles.btnText}>Select Books</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <View style={styles.wheelContainer}>
                <Ionicons name="caret-down" size={28} color={colors.danger} style={styles.pointer} />
                <Animated.View style={{ transform: [{ rotate }] }}>
                  <Svg width={246} height={246}>
                    <G>
                      {slices.length === 1 ? (
                        <G>
                          <Circle
                            cx={123}
                            cy={123}
                            r={118}
                            fill={SPINE_PALETTE[0]}
                            stroke="#FFF"
                            strokeWidth={2}
                          />
                          <SvgText
                            x={123}
                            y={123}
                            fill="#FFF"
                            fontSize="12"
                            fontWeight="bold"
                            textAnchor="middle"
                          >
                            {slices[0].title.slice(0, 18)}
                          </SvgText>
                        </G>
                      ) : (
                        slices.map((b, idx) => {
                          const angle = 360 / slices.length;
                          const start = idx * angle;
                          const end = start + angle;
                          const mid = start + angle / 2;
                          const labelPos = polarToCartesian(123, 123, 74, mid);
                          const maxChars = slices.length > 8 ? 9 : 12;
                          return (
                            <G key={b.localId}>
                              <Path
                                d={slicePath(123, 123, 118, start, end)}
                                fill={SPINE_PALETTE[idx % SPINE_PALETTE.length]}
                                stroke="#FFF"
                                strokeWidth={2}
                              />
                              <SvgText
                                x={labelPos.x}
                                y={labelPos.y}
                                fill="#FFF"
                                fontSize={slices.length > 8 ? '9' : '10'}
                                fontWeight="bold"
                                textAnchor="middle"
                                transform={`rotate(${mid - 90}, ${labelPos.x}, ${labelPos.y})`}
                              >
                                {b.title.slice(0, maxChars)}
                              </SvgText>
                            </G>
                          );
                        })
                      )}
                    </G>
                  </Svg>
                </Animated.View>
              </View>

              {picked ? (
                <View style={[styles.pickedCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  <BookCover book={picked} width={48} height={70} borderRadius={6} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.primary, fontSize: 11, fontWeight: '700' }}>
                      NEXT READ SELECTED!
                    </Text>
                    <Text numberOfLines={1} style={{ color: colors.text, fontSize: 15, fontWeight: '700' }}>
                      {picked.title}
                    </Text>
                    <Text numberOfLines={1} style={{ color: colors.textSecondary, fontSize: 12 }}>
                      {picked.author}
                    </Text>
                  </View>
                </View>
              ) : null}

              <View style={styles.actions}>
                <TouchableOpacity
                  onPress={handleSpin}
                  disabled={spinning}
                  style={[styles.btn, { backgroundColor: colors.primary, flex: 1 }]}
                >
                  <Text style={styles.btnText}>
                    {spinning ? 'Spinning...' : picked ? 'Spin Again' : 'Spin Wheel'}
                  </Text>
                </TouchableOpacity>
                {picked && (
                  <TouchableOpacity
                    onPress={() => {
                      onClose();
                      onStartReading(picked);
                    }}
                    style={[styles.btn, { backgroundColor: colors.success, flex: 1 }]}
                  >
                    <Text style={styles.btnText}>Start Reading</Text>
                  </TouchableOpacity>
                )}
              </View>
              {picked && (
                <TouchableOpacity
                  onPress={() => {
                    onClose();
                    onSelectBook(picked);
                  }}
                  style={{ alignSelf: 'center', marginTop: 8 }}
                >
                  <Text style={{ color: colors.primary, fontWeight: '600' }}>View Book Details</Text>
                </TouchableOpacity>
              )}
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    padding: 18,
  },
  sheet: {
    borderRadius: 22,
    padding: 18,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  title: { fontSize: 18, fontWeight: '700' },
  segmentWrap: {
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: 1,
    padding: 3,
    marginBottom: 10,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 11,
    alignItems: 'center',
  },
  segmentText: {
    fontSize: 12,
    fontWeight: '700',
  },
  pickerControls: {
    gap: 8,
    marginBottom: 8,
  },
  scopeRow: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    padding: 3,
    gap: 4,
  },
  scopeBtn: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 9,
    alignItems: 'center',
  },
  searchInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13.5,
  },
  pickRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 8,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 7,
  },
  pickerFooter: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  smallActionBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wheelContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 8,
  },
  pointer: {
    marginBottom: -10,
    zIndex: 2,
  },
  pickedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 12,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  btn: {
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  btnText: { color: '#FFF', fontWeight: '700', fontSize: 14 },
});
