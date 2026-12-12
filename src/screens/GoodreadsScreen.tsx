import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { WebView, WebViewMessageEvent, WebViewNavigation } from 'react-native-webview';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useAppData } from '../context/AppDataContext';
import { useTheme } from '../theme/ThemeContext';
import {
  importGoodreadsCsvFromPicker,
  importGoodreadsRows,
  ParsedGoodreadsRow,
} from '../services/backupService';
import {
  clearGoodreadsConnection,
  getGoodreadsConnection,
  GOODREADS_DETECT_USER_JS,
  GOODREADS_EXTRACT_ALL_BOOKS_JS,
  GoodreadsConnection,
  parseGoodreadsDateText,
  saveGoodreadsConnection,
  syncGoodreadsFromInput,
} from '../services/goodreadsService';
import { formatShortDate } from '../utils/ids';

type GrTab = 'WEBVIEW' | 'LINK_CSV';

export function GoodreadsScreen() {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const { refreshAll } = useAppData();

  const webViewRef = useRef<WebView<{}>>(null);
  const [activeTab, setActiveTab] = useState<GrTab>('WEBVIEW');
  const [connection, setConnection] = useState<GoodreadsConnection>({});
  const [linkInput, setLinkInput] = useState('');

  // WebView state
  const [webUrl, setWebUrl] = useState('https://www.goodreads.com/user/sign_in');
  const [webLoading, setWebLoading] = useState(true);
  const [detectedSignedIn, setDetectedSignedIn] = useState(false);
  const [detectedUserId, setDetectedUserId] = useState<string | null>(null);
  const [detectedAccountName, setDetectedAccountName] = useState<string | null>(null);
  const [detectedRssUrl, setDetectedRssUrl] = useState<string | null>(null);

  const [syncingMsg, setSyncingMsg] = useState<string | null>(null);

  const loadSavedConnection = useCallback(async () => {
    const saved = await getGoodreadsConnection();
    setConnection(saved);
    if (saved.rssUrl || saved.userId) {
      setLinkInput(saved.rssUrl || saved.userId || '');
    }
  }, []);

  useEffect(() => {
    loadSavedConnection();
  }, [loadSavedConnection]);

  const finishImportAlert = async (imported: number, skipped: number, enriched: number) => {
    await refreshAll(['books', 'shelf', 'achievements']);
    await loadSavedConnection();
    Alert.alert(
      'Goodreads Sync Complete',
      `Added ${imported} new book${imported === 1 ? '' : 's'} to your shelf${
        skipped > 0 ? ` (${skipped} already in library)` : ''
      }${enriched > 0 ? ` and cached ${enriched} covers offline` : ''}.`,
      [
        { text: 'Stay Here', style: 'cancel' },
        {
          text: 'View Bookshelf',
          onPress: () => navigation.navigate('MainTabs', { screen: 'My Books' }),
        },
      ]
    );
  };

  const handleQuickSyncNow = async () => {
    const target = connection.rssUrl || connection.userId || linkInput.trim();
    if (!target) {
      setActiveTab('LINK_CSV');
      return;
    }
    const hasSecretKey = Boolean(connection.rssUrl && /[?&]key=/i.test(connection.rssUrl));
    if (!hasSecretKey && activeTab === 'WEBVIEW' && detectedSignedIn) {
      handleBringAllFromWebView();
      return;
    }
    try {
      setSyncingMsg('Connecting to Goodreads...');
      const res = await syncGoodreadsFromInput(target, (msg) => setSyncingMsg(msg));
      setSyncingMsg(null);
      await finishImportAlert(res.imported, res.skippedDuplicates, res.enriched);
    } catch (e: any) {
      setSyncingMsg(null);
      if (detectedSignedIn && activeTab === 'WEBVIEW') {
        handleBringAllFromWebView();
        return;
      }
      Alert.alert(
        'Sync Needs Sign-In',
        e?.message || 'Could not fetch Goodreads feed. Try signing in via the Sign In & Auto-Sync tab.',
        [
          { text: 'OK' },
          { text: 'Sign In Tab', onPress: () => setActiveTab('WEBVIEW') },
        ]
      );
    }
  };

  const handleBringAllFromWebView = () => {
    setSyncingMsg('Reading your Goodreads shelves...');
    webViewRef.current?.injectJavaScript(GOODREADS_EXTRACT_ALL_BOOKS_JS);
  };

  const handleWebViewMessage = async (event: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data);
      if (msg.type === 'GR_STATE') {
        setDetectedSignedIn(Boolean(msg.signedIn));
        if (msg.userId) setDetectedUserId(msg.userId);
        if (msg.accountName) setDetectedAccountName(msg.accountName);
        if (msg.rssUrl) setDetectedRssUrl(msg.rssUrl);
        return;
      }

      if (msg.type === 'GR_PROGRESS') {
        setSyncingMsg(msg.message || 'Syncing Goodreads...');
        return;
      }

      if (msg.type === 'GR_ERROR') {
        setSyncingMsg(null);
        Alert.alert('Goodreads Sync', msg.message || 'Could not import books.');
        return;
      }

      if (msg.type === 'GR_SYNC_RESULT') {
        const rawRows: any[] = Array.isArray(msg.rows) ? msg.rows : [];
        const parsedRows: ParsedGoodreadsRow[] = rawRows
          .filter((r) => Boolean(r?.title))
          .map((r) => {
            const startedDates: number[] = (
              Array.isArray(r.dateStartedList) && r.dateStartedList.length > 0
                ? r.dateStartedList
                : r.dateStartedText
                  ? [r.dateStartedText]
                  : []
            )
              .map((t: string) => parseGoodreadsDateText(t))
              .filter((ms: number | undefined): ms is number => typeof ms === 'number');

            const readDates: number[] = (
              Array.isArray(r.dateReadList) && r.dateReadList.length > 0
                ? r.dateReadList
                : r.dateReadText
                  ? [r.dateReadText]
                  : []
            )
              .map((t: string) => parseGoodreadsDateText(t))
              .filter((ms: number | undefined): ms is number => typeof ms === 'number');

            const addedMs = parseGoodreadsDateText(r.dateAddedText);
            const entryCount = Math.max(startedDates.length, readDates.length);
            const readEntries: Array<{ startedAt?: number; finishedAt?: number }> = [];
            for (let idx = 0; idx < entryCount; idx++) {
              readEntries.push({
                startedAt: startedDates[idx],
                finishedAt: r.status === 'FINISHED' ? readDates[idx] : readDates[idx],
              });
            }

            const startedAt = startedDates[0];
            const finishedAt = r.status === 'FINISHED' ? readDates[0] : undefined;
            const parsedCount = Number(r.readCount);
            const readTimes =
              Number.isFinite(parsedCount) && parsedCount > 0
                ? parsedCount
                : r.status === 'FINISHED'
                  ? Math.max(1, readDates.length)
                  : 0;

            return {
              title: String(r.title).trim(),
              author: String(r.author || 'Unknown Author').trim(),
              isbn: r.isbn ? String(r.isbn) : undefined,
              totalPages: Number(r.totalPages) || 0,
              status: r.status || 'TO_READ',
              rating: typeof r.rating === 'number' && r.rating > 0 ? r.rating : undefined,
              review: r.review ? String(r.review) : undefined,
              coverUrl: r.coverUrl ? String(r.coverUrl) : undefined,
              startedAt,
              finishedAt,
              createdAt: addedMs,
              readTimes,
              readEntries: readEntries.length > 0 ? readEntries : undefined,
              genres: Array.isArray(r.genres) ? r.genres : [],
            };
          });

        if (parsedRows.length === 0 && msg.rssUrl) {
          const rssRes = await syncGoodreadsFromInput(msg.rssUrl, (m) => setSyncingMsg(m));
          setSyncingMsg(null);
          await finishImportAlert(rssRes.imported, rssRes.skippedDuplicates, rssRes.enriched);
          return;
        }

        if (parsedRows.length === 0) {
          setSyncingMsg(null);
          Alert.alert(
            'No Books Found',
            'Could not read books from your Goodreads shelves yet. Make sure you are signed in and try opening your "My Books" page in the browser below, then tap Bring All Books again (or import your CSV in Profile Link & CSV).'
          );
          return;
        }

        const summary = await importGoodreadsRows(parsedRows, (m) => setSyncingMsg(m));
        await saveGoodreadsConnection({
          userId: msg.userId || detectedUserId || undefined,
          accountName: msg.accountName || detectedAccountName || undefined,
          rssUrl: msg.rssUrl || detectedRssUrl || undefined,
          lastSyncedAt: Date.now(),
          lastSyncSummary: `${summary.imported} new • ${summary.skippedDuplicates} already in library`,
        });

        setSyncingMsg(null);
        await finishImportAlert(summary.imported, summary.skippedDuplicates, summary.enriched);
      }
    } catch (e: any) {
      setSyncingMsg(null);
      Alert.alert('Import Error', e?.message || 'Unexpected error parsing Goodreads books.');
    }
  };

  const handleCsvImport = async () => {
    try {
      setSyncingMsg('Select your Goodreads CSV file...');
      const summary = await importGoodreadsCsvFromPicker((m) => setSyncingMsg(m));
      setSyncingMsg(null);
      if (summary) {
        await saveGoodreadsConnection({
          lastSyncedAt: Date.now(),
          lastSyncSummary: `${summary.imported} new via CSV`,
        });
        await finishImportAlert(summary.imported, summary.skippedDuplicates, summary.enriched);
      }
    } catch (e: any) {
      setSyncingMsg(null);
      Alert.alert('CSV Import Failed', e?.message || 'Could not parse CSV file.');
    }
  };

  const handleDisconnect = async () => {
    await clearGoodreadsConnection();
    setConnection({});
    setLinkInput('');
    setDetectedSignedIn(false);
    setDetectedUserId(null);
    setDetectedRssUrl(null);
    setWebUrl('https://www.goodreads.com/user/sign_in');
  };

  const hasSavedLink = Boolean(connection.userId || connection.rssUrl);

  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingBottom: insets.bottom }]}>
      {/* Top Bar */}
      <View
        style={[
          styles.topBar,
          {
            borderBottomColor: colors.border,
            paddingTop: Math.max(14, insets.top + 8),
          },
        ]}
      >
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ padding: 6 }}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <View style={styles.titleRow}>
          <View style={[styles.grLogo, { backgroundColor: isDark ? '#3A3228' : '#F4EFE6' }]}>
            <Text style={[styles.grLogoText, { color: isDark ? '#F5E8D0' : '#382110' }]}>g</Text>
          </View>
          <Text style={[styles.topTitle, { color: colors.text }]}>Goodreads Sync</Text>
        </View>
        <View style={{ width: 36 }} />
      </View>

      {/* Connected Summary Banner */}
      {hasSavedLink && (
        <View style={[styles.connectedCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={{ flex: 1, gap: 2 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name="checkmark-circle" size={16} color={colors.success} />
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13.5 }}>
                {connection.accountName || `Goodreads #${connection.userId}`}
              </Text>
            </View>
            <Text numberOfLines={1} style={{ color: colors.textSecondary, fontSize: 12 }}>
              {connection.lastSyncedAt
                ? `Synced ${formatShortDate(connection.lastSyncedAt)} • ${connection.lastSyncSummary || ''}`
                : 'Ready for 1-tap sync'}
            </Text>
          </View>
          <TouchableOpacity
            onPress={handleQuickSyncNow}
            style={[styles.quickSyncBtn, { backgroundColor: colors.primary }]}
          >
            <Ionicons name="sync" size={15} color="#FFF" />
            <Text style={{ color: '#FFF', fontWeight: '700', fontSize: 12.5 }}>Sync Now</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Segmented Switch */}
      <View style={[styles.segmentWrap, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <TouchableOpacity
          onPress={() => setActiveTab('WEBVIEW')}
          style={[
            styles.segmentBtn,
            activeTab === 'WEBVIEW' && { backgroundColor: colors.primary },
          ]}
        >
          <Text
            style={[
              styles.segmentText,
              { color: activeTab === 'WEBVIEW' ? '#FFF' : colors.textSecondary },
            ]}
          >
            Sign In & Auto-Sync
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setActiveTab('LINK_CSV')}
          style={[
            styles.segmentBtn,
            activeTab === 'LINK_CSV' && { backgroundColor: colors.primary },
          ]}
        >
          <Text
            style={[
              styles.segmentText,
              { color: activeTab === 'LINK_CSV' ? '#FFF' : colors.textSecondary },
            ]}
          >
            Profile Link & CSV
          </Text>
        </TouchableOpacity>
      </View>

      {activeTab === 'WEBVIEW' ? (
        <View style={{ flex: 1 }}>
          {/* Action Strip directly above WebView */}
          <View
            style={[
              styles.webBanner,
              {
                backgroundColor: detectedSignedIn ? `${colors.success}18` : colors.surface,
                borderColor: detectedSignedIn ? colors.success : colors.border,
              },
            ]}
          >
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>
                {detectedSignedIn
                  ? `Signed in${detectedAccountName ? ` as ${detectedAccountName}` : ''}`
                  : 'Sign in to your Goodreads account'}
              </Text>
              <Text style={{ color: colors.textSecondary, fontSize: 11.5 }}>
                {detectedSignedIn
                  ? 'Tap the button to import all Reading, Read & To-Read books.'
                  : 'Works with both public and private accounts.'}
              </Text>
            </View>
            <TouchableOpacity
              onPress={handleBringAllFromWebView}
              style={[
                styles.importAllBtn,
                { backgroundColor: detectedSignedIn ? colors.success : colors.primary },
              ]}
            >
              <Ionicons name="cloud-download-outline" size={16} color="#FFF" />
              <Text style={{ color: '#FFF', fontWeight: '800', fontSize: 12.5 }}>
                Bring All Books
              </Text>
            </TouchableOpacity>
          </View>

          <View style={{ flex: 1, position: 'relative' }}>
            <WebView<{}>
              ref={webViewRef}
              source={{ uri: webUrl }}
              userAgent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
              scalesPageToFit
              javaScriptEnabled
              domStorageEnabled
              sharedCookiesEnabled
              thirdPartyCookiesEnabled
              onLoadStart={() => setWebLoading(true)}
              onLoadEnd={() => {
                setWebLoading(false);
                webViewRef.current?.injectJavaScript(GOODREADS_DETECT_USER_JS);
              }}
              onNavigationStateChange={(nav: WebViewNavigation) => {
                if (nav.url && nav.url.includes('goodreads.com')) {
                  webViewRef.current?.injectJavaScript(GOODREADS_DETECT_USER_JS);
                }
              }}
              onMessage={handleWebViewMessage}
              style={{ flex: 1 }}
            />
            {webLoading && (
              <View style={styles.webLoader}>
                <ActivityIndicator size="small" color={colors.primary} />
              </View>
            )}
          </View>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.cardHeaderRow}>
              <Ionicons name="link-outline" size={20} color={colors.primary} />
              <Text style={[styles.cardTitle, { color: colors.text }]}>
                Link Public Profile or RSS Feed
              </Text>
            </View>
            <Text style={{ color: colors.textSecondary, fontSize: 13, lineHeight: 19 }}>
              Paste your Goodreads profile URL (goodreads.com/user/show/12345), your numeric User
              ID, or your Goodreads shelf RSS link to sync automatically anytime.
            </Text>

            <TextInput
              value={linkInput}
              onChangeText={setLinkInput}
              placeholder="https://www.goodreads.com/user/show/12345 or ID"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              style={[
                styles.input,
                { color: colors.text, backgroundColor: colors.background, borderColor: colors.border },
              ]}
            />

            <TouchableOpacity
              onPress={handleQuickSyncNow}
              style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
            >
              <Ionicons name="cloud-download-outline" size={18} color="#FFF" />
              <Text style={styles.primaryBtnText}>Save & Import All Books</Text>
            </TouchableOpacity>
          </View>

          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <View style={styles.cardHeaderRow}>
              <MaterialCommunityIcons name="file-delimited-outline" size={20} color={colors.success} />
              <Text style={[styles.cardTitle, { color: colors.text }]}>
                Import Goodreads CSV Export
              </Text>
            </View>
            <Text style={{ color: colors.textSecondary, fontSize: 13, lineHeight: 19 }}>
              Already downloaded goodreads_library_export.csv? Import your full history, ratings,
              reviews, and page counts offline in seconds.
            </Text>
            <TouchableOpacity
              onPress={handleCsvImport}
              style={[styles.secondaryBtn, { borderColor: colors.success }]}
            >
              <Ionicons name="document-text-outline" size={18} color={colors.success} />
              <Text style={{ color: colors.success, fontWeight: '700', fontSize: 14 }}>
                Choose CSV File
              </Text>
            </TouchableOpacity>
          </View>

          {hasSavedLink && (
            <TouchableOpacity onPress={handleDisconnect} style={styles.disconnectBtn}>
              <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 13.5 }}>
                Disconnect Saved Goodreads Account
              </Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      )}

      {/* Sync Progress Overlay */}
      <Modal visible={syncingMsg !== null} transparent animationType="fade">
        <View style={styles.progressBackdrop}>
          <View style={[styles.progressBox, { backgroundColor: colors.surfaceElevated }]}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15.5 }}>
              Syncing Goodreads Library
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: 13, textAlign: 'center' }}>
              {syncingMsg}
            </Text>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  grLogo: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grLogoText: { fontSize: 18, fontWeight: '800', fontFamily: 'serif', lineHeight: 22 },
  topTitle: { fontSize: 17, fontWeight: '800' },
  connectedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 14,
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  quickSyncBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  segmentWrap: {
    flexDirection: 'row',
    marginHorizontal: 14,
    marginVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    padding: 3,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 11,
    alignItems: 'center',
  },
  segmentText: { fontSize: 13, fontWeight: '700' },
  webBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: 14,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 14,
    borderWidth: 1,
  },
  importAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
  },
  webLoader: {
    position: 'absolute',
    top: 10,
    right: 14,
    backgroundColor: 'rgba(255,255,255,0.88)',
    borderRadius: 14,
    padding: 6,
  },
  body: { padding: 14, gap: 14, paddingBottom: 36 },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  cardHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardTitle: { fontSize: 15.5, fontWeight: '700' },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 14,
  },
  primaryBtnText: { color: '#FFF', fontWeight: '800', fontSize: 14.5 },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  disconnectBtn: {
    alignSelf: 'center',
    paddingVertical: 8,
  },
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
});
