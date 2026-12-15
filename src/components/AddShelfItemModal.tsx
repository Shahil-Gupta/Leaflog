import React, { useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MascotCostumeId } from '../types/models';
import {
  BlooMascotSvg,
  getShelfItemDisplaySize,
  MASCOT_COSTUMES,
  SHELF_OBJECTS,
  SHELF_PLANTS,
  ShelfCatalogCategory,
  ShelfItemIllustration,
} from './ShelfArtwork';

interface Props {
  visible: boolean;
  currentCostume: MascotCostumeId;
  onAddItem: (itemKey: string) => void;
  onSelectCostume: (costume: MascotCostumeId) => void;
  onClose: () => void;
}

export function AddShelfItemModal({
  visible,
  currentCostume,
  onAddItem,
  onSelectCostume,
  onClose,
}: Props) {
  const [tab, setTab] = useState<ShelfCatalogCategory>('OBJECTS');
  const insets = useSafeAreaInsets();

  const items = tab === 'OBJECTS' ? SHELF_OBJECTS : tab === 'PLANTS' ? SHELF_PLANTS : [];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { paddingBottom: Math.max(24, insets.bottom + 14) }]}>
          <View style={styles.header}>
            <TouchableOpacity onPress={onClose} style={styles.pillBtn}>
              <Text style={styles.pillBtnText}>Close</Text>
            </TouchableOpacity>
            <Text style={styles.title}>Add to bookshelf</Text>
            <View style={styles.freeHeaderPill}>
              <Text style={styles.freeHeaderText}>All Free</Text>
            </View>
          </View>

          <View style={styles.segmentWrap}>
            {(
              [
                ['OBJECTS', 'Objects'],
                ['PLANTS', 'Plants'],
                ['COSTUMES', 'Costumes'],
              ] as Array<[ShelfCatalogCategory, string]>
            ).map(([key, label]) => {
              const active = tab === key;
              return (
                <TouchableOpacity
                  key={key}
                  onPress={() => setTab(key)}
                  style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                >
                  <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                    {label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.grid}
          >
            {tab === 'COSTUMES'
              ? MASCOT_COSTUMES.map((c) => {
                  const active = currentCostume === c.id;
                  return (
                    <TouchableOpacity
                      key={c.id}
                      onPress={() => onSelectCostume(c.id)}
                      activeOpacity={0.84}
                      style={[
                        styles.card,
                        c.badge && styles.cardSeasonal,
                        active && styles.cardSelected,
                      ]}
                    >
                      {c.badge && (
                        <View style={styles.seasonalPill}>
                          <Text style={styles.seasonalText}>{c.badge}</Text>
                        </View>
                      )}
                      <View style={styles.artWrap}>
                        <BlooMascotSvg size={58} costume={c.id} />
                      </View>
                      <Text numberOfLines={2} style={styles.cardLabel}>
                        {c.label}
                      </Text>
                      <Text style={[styles.freeTag, active && { color: '#29B6F6' }]}>
                        {active ? 'Equipped · Tap to add' : 'Tap to add'}
                      </Text>
                    </TouchableOpacity>
                  );
                })
              : items.map((item) => {
                  const isHd = item.badge === 'HD';
                  const isSeasonal = item.badge === 'Seasonal';
                  return (
                    <TouchableOpacity
                      key={item.key}
                      onPress={() => onAddItem(item.key)}
                      activeOpacity={0.84}
                      style={[
                        styles.card,
                        isSeasonal && styles.cardSeasonal,
                        isHd && styles.cardHd,
                      ]}
                    >
                      {item.badge && (
                        <View
                          style={[
                            styles.seasonalPill,
                            isHd && styles.hdPill,
                          ]}
                        >
                          <Text style={styles.seasonalText}>{item.badge}</Text>
                        </View>
                      )}
                      <View style={[styles.artWrap, isHd && styles.artWrapHd]}>
                        <ShelfItemIllustration
                          itemKey={item.key}
                          size={getShelfItemDisplaySize(item.key, 'MODAL')}
                          costume={currentCostume}
                        />
                      </View>
                      <Text numberOfLines={2} style={styles.cardLabel}>
                        {item.label}
                      </Text>
                      <Text style={[styles.freeTag, isHd && styles.hdTag]}>Tap to add</Text>
                    </TouchableOpacity>
                  );
                })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.52)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#1B1E23',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 14,
    paddingTop: 16,
    height: '84%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  pillBtn: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 20,
  },
  pillBtnText: {
    color: '#FFF',
    fontSize: 13.5,
    fontWeight: '600',
  },
  title: {
    color: '#FFF',
    fontSize: 17.5,
    fontWeight: '700',
  },
  freeHeaderPill: {
    backgroundColor: 'rgba(41, 182, 246, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(41, 182, 246, 0.45)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
  },
  freeHeaderText: {
    color: '#67D4FF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: '#262A31',
    borderRadius: 24,
    padding: 4,
    marginBottom: 16,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 20,
    alignItems: 'center',
  },
  segmentBtnActive: {
    backgroundColor: '#29B6F6',
  },
  segmentText: {
    color: '#C5CCD6',
    fontSize: 13.5,
    fontWeight: '600',
  },
  segmentTextActive: {
    color: '#FFF',
    fontWeight: '700',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    paddingBottom: 24,
  },
  card: {
    width: '31%',
    backgroundColor: '#252931',
    borderRadius: 16,
    paddingHorizontal: 8,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: 'transparent',
    minHeight: 140,
    justifyContent: 'space-between',
  },
  cardSeasonal: {
    borderColor: '#E68A2E',
  },
  cardHd: {
    borderColor: '#38BDF8',
    backgroundColor: '#212934',
  },
  cardSelected: {
    borderColor: '#29B6F6',
    backgroundColor: '#22313F',
  },
  seasonalPill: {
    position: 'absolute',
    top: -8,
    backgroundColor: '#E68A2E',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  hdPill: {
    backgroundColor: '#0284C7',
  },
  seasonalText: {
    color: '#FFF',
    fontSize: 9.5,
    fontWeight: '700',
  },
  artWrap: {
    height: 66,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 4,
  },
  artWrapHd: {
    height: 78,
    width: '100%',
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  cardLabel: {
    color: '#F3F5F7',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 4,
  },
  freeTag: {
    color: '#95A2B3',
    fontSize: 10.5,
    fontWeight: '600',
    marginTop: 2,
  },
  hdTag: {
    color: '#7DD3FC',
  },
});
