import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import ViewShot, { ViewShotRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import {
  Book,
  MascotCostumeId,
  ShelfEdgeDecorationId,
  ShelfPlacement,
  ShelfStyleId,
} from '../types/models';
import { ShelfSnapshotRows } from './ShelfView';
import { getShelfStyle, ShelfWallpaper } from './ShelfArtwork';

interface Props {
  visible: boolean;
  books: Book[];
  placements: ShelfPlacement[];
  shelfStyle: ShelfStyleId;
  shelfEdgeDecor: ShelfEdgeDecorationId;
  mascotCostume: MascotCostumeId;
  streakDays: number;
  onClose: () => void;
}

export function ShareBookshelfModal({
  visible,
  books,
  placements,
  shelfStyle,
  shelfEdgeDecor,
  mascotCostume,
  streakDays,
  onClose,
}: Props) {
  const shotRef = useRef<ViewShotRef>(null);
  const [capturing, setCapturing] = useState<'image' | 'story' | null>(null);
  const styleMeta = getShelfStyle(shelfStyle);

  const handleCaptureAndShare = async (mode: 'image' | 'story') => {
    if (!shotRef.current?.capture) return;
    setCapturing(mode);
    try {
      const uri = await shotRef.current.capture();
      await Sharing.shareAsync(uri, {
        mimeType: 'image/png',
        UTI: 'public.png',
        dialogTitle: mode === 'story' ? 'Share to Instagram Story' : 'Share Bookshelf Image',
      });
    } catch (e: any) {
      Alert.alert('Share Failed', e?.message || 'Could not capture bookshelf image.');
    } finally {
      setCapturing(null);
    }
  };

  const handleShareText = async () => {
    const sampleTitles = books
      .slice(0, 8)
      .map((b) => `• ${b.title} (${b.author})`)
      .join('\n');
    const finishedCount = books.filter((b) => b.status === 'FINISHED').length;
    await Share.share({
      message: `My LeafLog Bookshelf (${books.length} books • ${finishedCount} finished • ${streakDays}d streak):\n${sampleTitles || 'Just getting started!'}`,
    });
  };

  const brandColor = styleMeta.isLightBg ? '#1E2328' : '#FFFFFF';
  const subColor = styleMeta.isLightBg ? '#5A636E' : 'rgba(255,255,255,0.82)';

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} />

        {/* Live laid-out 9:16 Story / Image card (scaled down neatly on screen, exported at full 340x600dp) */}
        <View style={styles.previewFrame}>
          <View style={styles.previewScaler}>
            <ViewShot
              ref={shotRef}
              options={{ format: 'png', quality: 1, result: 'tmpfile' }}
              style={[styles.shotCanvas, { backgroundColor: styleMeta.bgBase }]}
            >
              <ShelfWallpaper styleId={shelfStyle} />

              <View style={styles.shotHeader}>
                <View style={styles.shotBrandRow}>
                  <MaterialCommunityIcons
                    name="book-open-page-variant"
                    size={22}
                    color={brandColor}
                  />
                  <Text style={[styles.shotBrandText, { color: brandColor }]}>LeafLog</Text>
                </View>
                <View
                  style={[
                    styles.shotBrandUnderline,
                    { backgroundColor: styleMeta.isLightBg ? '#29B6F6' : 'rgba(255,255,255,0.68)' },
                  ]}
                />
              </View>

              <View style={styles.shotShelfBody}>
                <ShelfSnapshotRows
                  books={books}
                  placements={placements}
                  shelfStyle={shelfStyle}
                  shelfEdgeDecor={shelfEdgeDecor}
                  mascotCostume={mascotCostume}
                  maxRows={3}
                />
              </View>

              <View style={styles.shotFooter}>
                <Text style={[styles.shotFooterText, { color: subColor }]}>
                  {books.length} books • {books.filter((b) => b.status === 'FINISHED').length} finished •{' '}
                  {streakDays}d streak
                </Text>
              </View>
            </ViewShot>
          </View>
        </View>

        {/* Bookly-style Dark Frosted Action Card */}
        <View style={styles.actionCard}>
          <Text style={styles.actionTitle}>Share bookshelf</Text>

          <TouchableOpacity
            onPress={() => handleCaptureAndShare('image')}
            disabled={capturing !== null}
            activeOpacity={0.82}
            style={styles.actionBtn}
          >
            {capturing === 'image' ? (
              <ActivityIndicator size="small" color="#FFF" />
            ) : (
              <Ionicons name="image-outline" size={18} color="#FFF" />
            )}
            <Text style={styles.actionBtnText}>Share image</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => handleCaptureAndShare('story')}
            disabled={capturing !== null}
            activeOpacity={0.82}
            style={styles.actionBtn}
          >
            {capturing === 'story' ? (
              <ActivityIndicator size="small" color="#FFF" />
            ) : (
              <Ionicons name="logo-instagram" size={18} color="#FFF" />
            )}
            <Text style={styles.actionBtnText}>Instagram Story</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleShareText}
            disabled={capturing !== null}
            activeOpacity={0.82}
            style={[styles.actionBtn, styles.actionBtnSecondary]}
          >
            <Ionicons name="document-text-outline" size={17} color="#D2D8E0" />
            <Text style={[styles.actionBtnText, { color: '#D2D8E0', fontSize: 14.5 }]}>
              Share text summary
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(10, 14, 20, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    gap: 14,
  },
  previewFrame: {
    width: 224,
    height: 402,
    borderRadius: 20,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  previewScaler: {
    width: 340,
    height: 610,
    transform: [{ scale: 0.658 }],
  },
  shotCanvas: {
    width: 340,
    height: 610,
    paddingTop: 22,
    paddingBottom: 16,
    justifyContent: 'space-between',
  },
  shotHeader: {
    alignItems: 'center',
    marginBottom: 4,
  },
  shotBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  shotBrandText: {
    fontSize: 22,
    fontWeight: '800',
    fontStyle: 'italic',
    letterSpacing: 0.6,
  },
  shotBrandUnderline: {
    width: 82,
    height: 2,
    borderRadius: 1,
    marginTop: 3,
  },
  shotShelfBody: {
    flex: 1,
    justifyContent: 'center',
  },
  shotFooter: {
    alignItems: 'center',
    paddingTop: 4,
  },
  shotFooterText: {
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  actionCard: {
    width: '100%',
    maxWidth: 330,
    backgroundColor: 'rgba(32, 37, 43, 0.96)',
    borderRadius: 24,
    padding: 18,
    gap: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    shadowColor: '#000',
    shadowOpacity: 0.38,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
  },
  actionTitle: {
    color: '#FFFFFF',
    fontSize: 16.5,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 4,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    backgroundColor: 'rgba(255,255,255,0.11)',
    paddingVertical: 14,
    borderRadius: 16,
  },
  actionBtnSecondary: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    paddingVertical: 12,
  },
  actionBtnText: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '700',
  },
});
