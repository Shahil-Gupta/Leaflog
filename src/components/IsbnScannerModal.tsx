import React, { useState } from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import { logDevWarning } from '../utils/devLog';

interface Props {
  visible: boolean;
  onClose: () => void;
  onScanned: (isbn: string) => void;
}

export function IsbnScannerModal({ visible, onClose, onScanned }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);

  const handleBarcode = ({ data }: { data: string }) => {
    if (scanned) return;
    const clean = data.replace(/[^0-9X]/gi, '');
    if (clean.length === 10 || clean.length === 13) {
      setScanned(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch((err) =>
        logDevWarning('isbnScannerHaptics', err)
      );
      onScanned(clean);
      setTimeout(() => setScanned(false), 1200);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.container, { backgroundColor: '#000', paddingBottom: insets.bottom }]}>
        <View style={[styles.header, { paddingTop: Math.max(16, insets.top + 10) }]}>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Ionicons name="close" size={26} color="#FFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Scan Book ISBN Barcode</Text>
          <View style={{ width: 36 }} />
        </View>

        {!permission?.granted ? (
          <View style={styles.permissionBox}>
            <Ionicons name="barcode-outline" size={56} color={colors.primary} />
            <Text style={styles.permText}>
              Camera permission is needed to scan ISBN barcodes on book covers.
            </Text>
            <TouchableOpacity
              onPress={requestPermission}
              style={[styles.permBtn, { backgroundColor: colors.primary }]}
            >
              <Text style={styles.permBtnText}>Grant Camera Access</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.cameraWrap}>
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              barcodeScannerSettings={{
                barcodeTypes: ['ean13', 'ean8', 'upc_a'],
              }}
              onBarcodeScanned={scanned ? undefined : handleBarcode}
            />
            <View style={styles.reticleWrap}>
              <View style={[styles.reticle, { borderColor: colors.primary }]} />
              <Text style={styles.hint}>Align the ISBN barcode inside the frame</Text>
            </View>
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
    backgroundColor: 'rgba(0,0,0,0.65)',
  },
  closeBtn: { padding: 6 },
  headerTitle: { color: '#FFF', fontSize: 17, fontWeight: '700' },
  permissionBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 16,
  },
  permText: { color: '#EEE', textAlign: 'center', fontSize: 15, lineHeight: 22 },
  permBtn: { paddingHorizontal: 22, paddingVertical: 12, borderRadius: 12 },
  permBtnText: { color: '#FFF', fontWeight: '700', fontSize: 15 },
  cameraWrap: { flex: 1 },
  reticleWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reticle: {
    width: 260,
    height: 140,
    borderWidth: 2.5,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  hint: {
    color: '#FFF',
    marginTop: 18,
    fontSize: 14,
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
  },
});
