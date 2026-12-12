import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  canInstallApkPackages,
  checkForAppUpdate,
  DEFAULT_GITHUB_RELEASE_URL,
  downloadApkUpdate,
  formatMegabytes,
  getInstalledAppInfo,
  getUpdateFeedUrl,
  installApkUpdate,
  InstalledAppInfo,
  setUpdateFeedUrl,
  UpdateCheckResult,
  UpdateDownloadProgress,
  verifyDownloadedApk,
} from '../services/appUpdateService';
import { useTheme } from '../theme/ThemeContext';

interface Props {
  visible: boolean;
  onClose: () => void;
  autoCheck?: boolean;
}

export function AppUpdateModal({ visible, onClose, autoCheck = true }: Props) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();

  const [installed, setInstalled] = useState<InstalledAppInfo>({
    appName: 'LeafLog',
    packageName: 'com.reading.leaflog',
    versionName: '1.0.0',
    versionCode: 1,
    canInstallPackages: true,
  });
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<UpdateCheckResult | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState<UpdateDownloadProgress | null>(null);
  const [downloadedPath, setDownloadedPath] = useState<string | null>(null);
  const [verifiedApkMeta, setVerifiedApkMeta] = useState<{
    versionName?: string;
    versionCode?: number;
  } | null>(null);
  const [waitingInstallPerm, setWaitingInstallPerm] = useState(false);
  const [showSourceEditor, setShowSourceEditor] = useState(false);
  const [feedUrlDraft, setFeedUrlDraft] = useState(DEFAULT_GITHUB_RELEASE_URL);

  const pendingPathRef = useRef<string | null>(null);

  const runCheck = async (overrideUrl?: string) => {
    setChecking(true);
    setDownloadedPath(null);
    setVerifiedApkMeta(null);
    setProgress(null);
    setWaitingInstallPerm(false);
    pendingPathRef.current = null;
    try {
      const outcome = await checkForAppUpdate(overrideUrl);
      setInstalled(outcome.installed);
      setResult(outcome);
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    if (!visible) return;
    let active = true;
    (async () => {
      const [info, savedUrl] = await Promise.all([
        getInstalledAppInfo(),
        getUpdateFeedUrl(),
      ]);
      if (!active) return;
      setInstalled(info);
      setFeedUrlDraft(savedUrl);
      if (autoCheck) {
        await runCheck(savedUrl);
      }
    })();
    return () => {
      active = false;
    };
  }, [visible, autoCheck]);

  // Automatically resume installation once user returns from "Allow from this source" settings
  useEffect(() => {
    if (!visible || !waitingInstallPerm) return;
    const sub = AppState.addEventListener('change', async (state) => {
      if (state === 'active' && pendingPathRef.current) {
        const allowed = await canInstallApkPackages();
        if (allowed) {
          setWaitingInstallPerm(false);
          const path = pendingPathRef.current;
          pendingPathRef.current = null;
          try {
            await installApkUpdate(path);
          } catch (e: any) {
            Alert.alert('Install Error', e?.message || 'Could not launch Android installer.');
          }
        }
      }
    });
    return () => sub.remove();
  }, [visible, waitingInstallPerm]);

  const handleSaveSourceAndCheck = async () => {
    const saved = await setUpdateFeedUrl(feedUrlDraft);
    setFeedUrlDraft(saved);
    setShowSourceEditor(false);
    await runCheck(saved);
  };

  const handleResetToGithubDefault = async () => {
    const saved = await setUpdateFeedUrl('');
    setFeedUrlDraft(saved);
    setShowSourceEditor(false);
    await runCheck(saved);
  };

  const launchInstall = async (filePath: string) => {
    const installRes = await installApkUpdate(filePath);
    if (installRes === 'NEEDS_PERMISSION') {
      pendingPathRef.current = filePath;
      setWaitingInstallPerm(true);
      Alert.alert(
        'Allow App Installs',
        'Turn ON "Allow from this source" for LeafLog in the settings screen that just opened, then come back to LeafLog.'
      );
    }
  };

  const handleDownloadAndInstall = async () => {
    const apkUrl = result?.apkUrl;
    if (!apkUrl) {
      setShowSourceEditor(true);
      return;
    }

    setDownloading(true);
    setDownloadedPath(null);
    setVerifiedApkMeta(null);
    setProgress({
      downloadedBytes: 0,
      totalBytes: result?.sizeBytes || 0,
      percent: 0,
    });

    try {
      const downloaded = await downloadApkUpdate(apkUrl, (p) => {
        setProgress(p);
      });

      const verification = await verifyDownloadedApk(downloaded.filePath);
      if (!verification.valid) {
        throw new Error(verification.reason || 'Downloaded APK failed verification.');
      }

      setVerifiedApkMeta({
        versionName: verification.versionName,
        versionCode: verification.versionCode,
      });
      setDownloadedPath(downloaded.filePath);
      setProgress({
        downloadedBytes: downloaded.sizeBytes,
        totalBytes: downloaded.sizeBytes,
        percent: 100,
      });

      await launchInstall(downloaded.filePath);
    } catch (e: any) {
      Alert.alert('Download Failed', e?.message || 'Could not download the APK update.');
    } finally {
      setDownloading(false);
    }
  };

  const handleInstallExisting = async () => {
    if (!downloadedPath) return;
    try {
      await launchInstall(downloadedPath);
    } catch (e: any) {
      Alert.alert('Install Error', e?.message || 'Could not launch Android installer.');
    }
  };

  const isUpdateAvailable = result?.status === 'UPDATE_AVAILABLE';
  const isDirectApk = result?.status === 'DIRECT_APK';
  const isNoReleases = result?.status === 'NO_RELEASES';
  const isError = result?.status === 'ERROR';

  const headerTitle = checking
    ? 'Checking for Updates...'
    : isUpdateAvailable
      ? '🚀 Update Available!'
      : isDirectApk
        ? '📦 Update Package Ready'
        : isNoReleases
          ? '📭 No Releases Published'
          : isError
            ? '⚠️ Could Not Check'
            : "✨ You're Up to Date!";

  const headerSubtitle = checking
    ? `Connecting to GitHub for ${installed.appName}...`
    : isUpdateAvailable
      ? `${installed.appName} v${result?.latestVersion} is ready to download`
      : isDirectApk
        ? `Ready to download APK for ${installed.appName}`
        : isNoReleases
          ? 'Shahil-Gupta/leaflog-release-apk has no releases yet'
          : isError
            ? 'Verify your network or update source URL'
            : `Running the latest version of ${installed.appName}`;

  const canDownload = Boolean(result?.apkUrl) && !checking && (isUpdateAvailable || isDirectApk);
  const pct = Math.min(100, Math.max(0, Math.round(progress?.percent || 0)));

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!downloading) onClose();
      }}
    >
      <View
        style={[
          styles.backdrop,
          { paddingBottom: Math.max(20, insets.bottom + 12) },
        ]}
      >
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surfaceElevated,
              borderColor: colors.border,
            },
          ]}
        >
          <Text style={[styles.title, { color: colors.text }]}>{headerTitle}</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            {headerSubtitle}
          </Text>

          {/* App Metadata Info Card */}
          <View
            style={[
              styles.infoBox,
              {
                backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : colors.background,
                borderColor: colors.border,
              },
            ]}
          >
            <View style={styles.infoRow}>
              <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>
                App Name:
              </Text>
              <Text style={[styles.infoValue, { color: colors.text }]}>
                {installed.appName}
              </Text>
            </View>

            <View style={styles.infoRow}>
              <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>
                Package Identifier:
              </Text>
              <Text style={[styles.infoValue, { color: colors.text }]}>
                {installed.packageName}
              </Text>
            </View>

            <View style={styles.infoRow}>
              <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>
                Installed Version:
              </Text>
              <Text style={[styles.infoValue, { color: colors.text }]}>
                v{installed.versionName} (Build {installed.versionCode})
              </Text>
            </View>

            {isUpdateAvailable && result?.latestVersion ? (
              <View style={styles.infoRow}>
                <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>
                  Latest Version:
                </Text>
                <Text style={[styles.infoValue, { color: colors.primary }]}>
                  v{result.latestVersion}
                  {result.latestVersionCode ? ` (Build ${result.latestVersionCode})` : ''}
                </Text>
              </View>
            ) : null}

            {result?.apkName ? (
              <View style={styles.infoRow}>
                <Text style={[styles.infoLabel, { color: colors.textSecondary }]}>
                  APK Asset:
                </Text>
                <Text numberOfLines={1} style={[styles.infoValue, { color: colors.textSecondary }]}>
                  {result.apkName}
                </Text>
              </View>
            ) : null}

            <Text style={[styles.infoBody, { color: colors.textSecondary }]}>
              {waitingInstallPerm
                ? 'Waiting for "Allow from this source" permission — return here after enabling it.'
                : result?.message ||
                  'You are enjoying the latest version of LeafLog with all current features & improvements.'}
            </Text>
          </View>

          {/* Collapsible Update Source URL Editor */}
          <TouchableOpacity
            onPress={() => setShowSourceEditor((s) => !s)}
            style={styles.sourceToggle}
          >
            <Ionicons
              name={showSourceEditor ? 'chevron-up' : 'link-outline'}
              size={15}
              color={colors.primary}
            />
            <Text style={{ color: colors.primary, fontSize: 12.5, fontWeight: '700' }}>
              {showSourceEditor
                ? 'Hide Update Source URL'
                : 'GitHub Release Source Settings'}
            </Text>
          </TouchableOpacity>

          {showSourceEditor && (
            <View
              style={[
                styles.sourceBox,
                { backgroundColor: colors.background, borderColor: colors.border },
              ]}
            >
              <Text style={{ color: colors.textSecondary, fontSize: 11.5, lineHeight: 16 }}>
                Default: Shahil-Gupta/leaflog-release-apk. Tip: put &quot;versionCode: 2&quot; in release notes or attach version.json to control Build number.
              </Text>
              <TextInput
                value={feedUrlDraft}
                onChangeText={setFeedUrlDraft}
                placeholder={DEFAULT_GITHUB_RELEASE_URL}
                placeholderTextColor={colors.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                style={[
                  styles.urlInput,
                  {
                    color: colors.text,
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity
                  onPress={handleResetToGithubDefault}
                  style={[styles.saveSourceBtn, { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, flex: 1 }]}
                >
                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12.5 }}>
                    Reset Default
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleSaveSourceAndCheck}
                  style={[styles.saveSourceBtn, { backgroundColor: colors.primary, flex: 1.4 }]}
                >
                  <Text style={{ color: '#FFF', fontWeight: '700', fontSize: 12.5 }}>
                    Save & Check
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* Download Progress Box */}
          {(downloading || downloadedPath) && progress && (
            <View
              style={[
                styles.progressCard,
                {
                  backgroundColor: isDark ? 'rgba(245, 158, 11, 0.14)' : '#FFF4D6',
                  borderColor: isDark ? 'rgba(245, 158, 11, 0.45)' : '#F0B429',
                },
              ]}
            >
              <Text
                style={[
                  styles.progressText,
                  { color: isDark ? '#FCD34D' : '#92400E' },
                ]}
              >
                {downloadedPath && !downloading
                  ? `Verified APK (${formatMegabytes(progress.downloadedBytes)} MB)${
                      verifiedApkMeta?.versionName
                        ? ` • v${verifiedApkMeta.versionName} (${verifiedApkMeta.versionCode || ''})`
                        : ''
                    } — Ready to install`
                  : progress.totalBytes > 0
                    ? `Downloading... ${pct}% (${formatMegabytes(progress.downloadedBytes)} / ${formatMegabytes(progress.totalBytes)} MB)`
                    : `Downloading... ${formatMegabytes(progress.downloadedBytes)} MB`}
              </Text>
              <View
                style={[
                  styles.progressTrack,
                  { backgroundColor: isDark ? 'rgba(255,255,255,0.14)' : '#FDE68A' },
                ]}
              >
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${progress.totalBytes > 0 ? pct : downloading ? 55 : 100}%`,
                      backgroundColor: '#F59E0B',
                    },
                  ]}
                />
              </View>
            </View>
          )}

          {/* Action Buttons */}
          <View style={styles.actionsRow}>
            <TouchableOpacity
              onPress={onClose}
              disabled={downloading}
              style={[
                styles.closeBtn,
                {
                  backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : colors.background,
                  borderColor: colors.border,
                  opacity: downloading ? 0.5 : 1,
                },
              ]}
            >
              <Text style={[styles.closeBtnText, { color: colors.text }]}>Close</Text>
            </TouchableOpacity>

            {downloadedPath && !downloading ? (
              <TouchableOpacity
                onPress={handleInstallExisting}
                style={[styles.primaryBtn, { backgroundColor: colors.success }]}
              >
                <Ionicons name="checkmark-circle-outline" size={18} color="#FFF" />
                <Text style={styles.primaryBtnText}>Install APK</Text>
              </TouchableOpacity>
            ) : downloading ? (
              <View style={[styles.primaryBtn, { backgroundColor: colors.textMuted }]}>
                <ActivityIndicator size="small" color="#FFF" />
              </View>
            ) : canDownload ? (
              <TouchableOpacity
                onPress={handleDownloadAndInstall}
                style={[
                  styles.primaryBtn,
                  { backgroundColor: isDark ? colors.primary : '#2C3440' },
                ]}
              >
                <Ionicons name="archive-outline" size={17} color="#FFF" />
                <Text style={styles.primaryBtnText}>Download APK</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                onPress={() => runCheck()}
                disabled={checking}
                style={[
                  styles.primaryBtn,
                  { backgroundColor: isDark ? colors.primary : '#2C3440' },
                ]}
              >
                {checking ? (
                  <ActivityIndicator size="small" color="#FFF" />
                ) : (
                  <>
                    <Ionicons name="refresh" size={17} color="#FFF" />
                    <Text style={styles.primaryBtnText}>Check Again</Text>
                  </>
                )}
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.52)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 24,
    borderWidth: 1,
    padding: 20,
    gap: 12,
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13.5,
    textAlign: 'center',
    marginTop: -6,
  },
  infoBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  infoLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  infoValue: {
    fontSize: 13,
    fontWeight: '700',
    flexShrink: 1,
    textAlign: 'right',
  },
  infoBody: {
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 4,
  },
  sourceToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 2,
  },
  sourceBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  urlInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 9,
    fontSize: 12.5,
  },
  saveSourceBtn: {
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  progressCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  progressText: {
    fontSize: 13,
    fontWeight: '700',
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  closeBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  primaryBtn: {
    flex: 1.15,
    flexDirection: 'row',
    gap: 7,
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: '#FFF',
    fontSize: 14.5,
    fontWeight: '700',
  },
});
