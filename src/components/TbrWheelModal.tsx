import React, { useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Svg, { G, Path, Text as SvgText } from 'react-native-svg';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { Book } from '../types/models';
import { useTheme } from '../theme/ThemeContext';
import { SPINE_PALETTE } from '../theme/tokens';
import { BookCover } from './BookCover';
import { logDevWarning } from '../utils/devLog';

interface Props {
  visible: boolean;
  tbrBooks: Book[];
  onClose: () => void;
  onSelectBook: (book: Book) => void;
  onStartReading: (book: Book) => void;
}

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
  onClose,
  onSelectBook,
  onStartReading,
}: Props) {
  const { colors } = useTheme();
  const spinAnim = useRef(new Animated.Value(0)).current;
  const currentDeg = useRef(0);
  const [spinning, setSpinning] = useState(false);
  const [picked, setPicked] = useState<Book | null>(null);

  const slices = tbrBooks.slice(0, 8);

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
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={24} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {slices.length === 0 ? (
            <View style={{ padding: 28, alignItems: 'center', gap: 10 }}>
              <Ionicons name="albums-outline" size={44} color={colors.textMuted} />
              <Text style={{ color: colors.textSecondary, textAlign: 'center' }}>
                Add books to your "To Read" shelf first to spin the wheel!
              </Text>
            </View>
          ) : (
            <>
              <View style={styles.wheelContainer}>
                <Ionicons name="caret-down" size={28} color={colors.danger} style={styles.pointer} />
                <Animated.View style={{ transform: [{ rotate }] }}>
                  <Svg width={250} height={250}>
                    <G>
                      {slices.map((b, idx) => {
                        const angle = 360 / slices.length;
                        const start = idx * angle;
                        const end = start + angle;
                        const mid = start + angle / 2;
                        const labelPos = polarToCartesian(125, 125, 76, mid);
                        return (
                          <G key={b.localId}>
                            <Path
                              d={slicePath(125, 125, 120, start, end)}
                              fill={SPINE_PALETTE[idx % SPINE_PALETTE.length]}
                              stroke="#FFF"
                              strokeWidth={2}
                            />
                            <SvgText
                              x={labelPos.x}
                              y={labelPos.y}
                              fill="#FFF"
                              fontSize="10"
                              fontWeight="bold"
                              textAnchor="middle"
                              transform={`rotate(${mid - 90}, ${labelPos.x}, ${labelPos.y})`}
                            >
                              {b.title.slice(0, 11)}
                            </SvgText>
                          </G>
                        );
                      })}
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
    padding: 20,
  },
  sheet: {
    borderRadius: 22,
    padding: 18,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: { fontSize: 18, fontWeight: '700' },
  wheelContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 10,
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
