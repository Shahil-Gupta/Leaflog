import React, { useState } from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ShelfEdgeDecorationId, ShelfStyleId } from '../types/models';
import {
  EdgeDecorationThumbnail,
  SHELF_EDGE_DECORATIONS,
  SHELF_STYLES,
  ShelfStyleThumbnail,
} from './ShelfArtwork';

interface Props {
  visible: boolean;
  currentStyle: ShelfStyleId;
  currentDecoration: ShelfEdgeDecorationId;
  onSelectStyle: (styleId: ShelfStyleId) => void;
  onSelectDecoration: (decId: ShelfEdgeDecorationId) => void;
  onClose: () => void;
}

export function LibraryStyleModal({
  visible,
  currentStyle,
  currentDecoration,
  onSelectStyle,
  onSelectDecoration,
  onClose,
}: Props) {
  const [tab, setTab] = useState<'STYLES' | 'DECORATIONS'>('STYLES');
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: Math.max(30, insets.bottom + 18) }]}>
          <View style={styles.handle} />

          <View style={styles.header}>
            <View style={{ width: 64 }} />
            <Text style={styles.title}>Library style</Text>
            <TouchableOpacity onPress={onClose} style={styles.doneBtn}>
              <Text style={styles.doneText}>Done</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.segmentWrap}>
            <TouchableOpacity
              onPress={() => setTab('STYLES')}
              style={[styles.segmentBtn, tab === 'STYLES' && styles.segmentBtnActive]}
            >
              <Text style={[styles.segmentText, tab === 'STYLES' && styles.segmentTextActive]}>
                Styles
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setTab('DECORATIONS')}
              style={[styles.segmentBtn, tab === 'DECORATIONS' && styles.segmentBtnActive]}
            >
              <Text
                style={[styles.segmentText, tab === 'DECORATIONS' && styles.segmentTextActive]}
              >
                Shelf decorations
              </Text>
            </TouchableOpacity>
          </View>

          {tab === 'STYLES' ? (
            <>
              <Text style={styles.subtitle}>Choose a look for your library.</Text>
              <View style={styles.grid}>
                {SHELF_STYLES.map((styleMeta) => {
                  const selected = currentStyle === styleMeta.id;
                  const isHd = styleMeta.id === 'walnut_hd';
                  return (
                    <TouchableOpacity
                      key={styleMeta.id}
                      onPress={() => onSelectStyle(styleMeta.id)}
                      activeOpacity={0.85}
                      style={styles.gridItem}
                    >
                      <View style={styles.thumbWrap}>
                        <ShelfStyleThumbnail styleMeta={styleMeta} />
                        {isHd && (
                          <View style={styles.hdBadge}>
                            <Text style={styles.hdBadgeText}>HD</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.itemLabel}>{styleMeta.name}</Text>
                      <View
                        style={[
                          styles.radio,
                          selected && styles.radioSelected,
                        ]}
                      >
                        {selected && <Ionicons name="checkmark" size={14} color="#FFF" />}
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          ) : (
            <>
              <Text style={styles.subtitle}>Decorate the edges without using book space.</Text>
              <View style={styles.grid}>
                {SHELF_EDGE_DECORATIONS.map((dec) => {
                  const selected = currentDecoration === dec.id;
                  const isHd = dec.id === 'spotlights_hd';
                  return (
                    <TouchableOpacity
                      key={dec.id}
                      onPress={() => onSelectDecoration(dec.id)}
                      activeOpacity={0.85}
                      style={styles.gridItem}
                    >
                      <View style={styles.thumbWrap}>
                        <EdgeDecorationThumbnail decoration={dec.id} />
                        {isHd && (
                          <View style={styles.hdBadge}>
                            <Text style={styles.hdBadgeText}>HD</Text>
                          </View>
                        )}
                      </View>
                      <Text style={styles.itemLabel}>{dec.name}</Text>
                      <View
                        style={[
                          styles.radio,
                          selected && styles.radioSelected,
                        ]}
                      >
                        {selected && <Ionicons name="checkmark" size={14} color="#FFF" />}
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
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
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#1B1E23',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 18,
    paddingTop: 10,
    minHeight: 440,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.28)',
    alignSelf: 'center',
    marginBottom: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  title: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '700',
  },
  doneBtn: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  doneText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '600',
  },
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: '#262A31',
    borderRadius: 24,
    padding: 4,
    marginBottom: 20,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 20,
    alignItems: 'center',
  },
  segmentBtnActive: {
    backgroundColor: '#29B6F6',
  },
  segmentText: {
    color: '#C5CCD6',
    fontSize: 14,
    fontWeight: '600',
  },
  segmentTextActive: {
    color: '#FFF',
    fontWeight: '700',
  },
  subtitle: {
    color: '#A1A9B4',
    fontSize: 14,
    marginBottom: 16,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  gridItem: {
    width: '31%',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  thumbWrap: {
    width: '100%',
    position: 'relative',
  },
  hdBadge: {
    position: 'absolute',
    top: 5,
    right: 5,
    backgroundColor: '#0284C7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
  },
  hdBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  itemLabel: {
    color: '#FFF',
    fontSize: 13.5,
    fontWeight: '600',
    textAlign: 'center',
  },
  radio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#9AA3AF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: {
    backgroundColor: '#29B6F6',
    borderColor: '#29B6F6',
  },
});
