import React, { useEffect, useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LibraryViewMode } from '../types/models';
import { THEME_PRESETS } from '../theme/tokens';
import { useAppData } from '../context/AppDataContext';
import { useTheme } from '../theme/ThemeContext';
import { LocalSyncAdapter, PendingSyncSummary } from '../db/syncAdapter';
import {
  exportFullJsonBackup,
  exportLibraryCsv,
  importGoodreadsCsvFromPicker,
  importJsonBackupFromPicker,
} from '../services/backupService';
import {
  getNotificationPreferences,
  NotificationPreferences,
  requestNotificationPermissionIfNeeded,
  scheduleDailyReadingReminder,
  sendTestCuteNotification,
  syncStreakProtectionReminder,
  updateNotificationPreferences,
} from '../services/notificationsService';
import { getEffectiveStreak } from '../services/gamification';
import { AppUpdateModal } from '../components/AppUpdateModal';
import { getInstalledAppInfo, InstalledAppInfo } from '../services/appUpdateService';

const REMINDER_PRESETS = ['08:00', '12:30', '20:00', '21:30'];

function normalizeHHmm(raw: string): string {
  const match = raw.trim().match(/^(\d{1,2}):(\d{1,2})$/);
  if (!match) return '20:00';
  const h = Math.min(23, Math.max(0, parseInt(match[1], 10) || 0));
  const m = Math.min(59, Math.max(0, parseInt(match[2], 10) || 0));
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function SettingsScreen() {
  const navigation = useNavigation<any>();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { profile, updateProfile, refreshAll } = useAppData();

  const [syncSummary, setSyncSummary] = useState<PendingSyncSummary | null>(null);
  const [installedInfo, setInstalledInfo] = useState<InstalledAppInfo | null>(null);
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [reminderTimeDraft, setReminderTimeDraft] = useState(
    profile?.dailyReminderTime || '20:00'
  );
  const [notifPrefs, setNotifPrefs] = useState<NotificationPreferences>({
    liveTimerEnabled: true,
    goalAlertsEnabled: true,
    streakAlertsEnabled: true,
  });

  useEffect(() => {
    LocalSyncAdapter.getPendingSummary().then(setSyncSummary);
    getNotificationPreferences().then(setNotifPrefs);
    getInstalledAppInfo().then(setInstalledInfo);
  }, []);

  useEffect(() => {
    if (profile?.dailyReminderTime) {
      setReminderTimeDraft(profile.dailyReminderTime);
    }
  }, [profile?.dailyReminderTime]);

  const handleToggleDailyReminder = async (enabled: boolean) => {
    const cleanTime = normalizeHHmm(reminderTimeDraft);
    setReminderTimeDraft(cleanTime);
    try {
      const ok = await scheduleDailyReadingReminder(enabled, cleanTime);
      if (enabled && !ok) {
        Alert.alert(
          'Notification Permission Needed',
          'Please allow notifications in Android settings so Bloo can remind you to read.'
        );
        await updateProfile({ dailyReminderEnabled: false, dailyReminderTime: cleanTime });
        return;
      }
      await updateProfile({ dailyReminderEnabled: enabled, dailyReminderTime: cleanTime });
    } catch (e: any) {
      Alert.alert('Reminder Error', e?.message || 'Could not update daily reminder.');
    }
  };

  const handleSelectReminderTime = async (timeStr: string) => {
    const cleanTime = normalizeHHmm(timeStr);
    setReminderTimeDraft(cleanTime);
    try {
      if (profile?.dailyReminderEnabled) {
        await scheduleDailyReadingReminder(true, cleanTime);
      }
      await updateProfile({ dailyReminderTime: cleanTime });
    } catch (e: any) {
      Alert.alert('Reminder Error', e?.message || 'Could not save reminder time.');
    }
  };

  const handleNotifPrefToggle = async (
    key: keyof NotificationPreferences,
    value: boolean
  ) => {
    if (value) {
      const granted = await requestNotificationPermissionIfNeeded();
      if (!granted) {
        Alert.alert(
          'Notification Permission Needed',
          'Please allow notifications so LeafLog can show timer and goal alerts.'
        );
        return;
      }
    }
    const next = await updateNotificationPreferences({ [key]: value });
    setNotifPrefs(next);
    if (key === 'streakAlertsEnabled' && value && profile) {
      await syncStreakProtectionReminder(
        getEffectiveStreak(profile),
        profile.lastReadDateYMD
      );
    }
  };

  const handleSendTestNotif = async () => {
    const ok = await sendTestCuteNotification();
    if (!ok) {
      Alert.alert(
        'Permission Denied',
        'Enable notifications for LeafLog in system settings to receive alerts.'
      );
    }
  };

  const handleJsonExport = async () => {
    try {
      await exportFullJsonBackup();
    } catch (e: any) {
      Alert.alert('Export Error', e?.message || 'Could not export backup.');
    }
  };

  const handleCsvExport = async () => {
    try {
      await exportLibraryCsv();
    } catch (e: any) {
      Alert.alert('Export Error', e?.message || 'Could not export CSV.');
    }
  };

  const handleJsonImport = async () => {
    try {
      const res = await importJsonBackupFromPicker();
      if (res) {
        await refreshAll();
        Alert.alert(
          'Restore Complete',
          `Restored ${res.booksImported} books and ${res.sessionsImported} sessions.`
        );
      }
    } catch (e: any) {
      Alert.alert('Restore Error', e?.message || 'Invalid JSON backup file.');
    }
  };

  const handleGoodreadsImport = async () => {
    try {
      const res = await importGoodreadsCsvFromPicker();
      if (res) {
        await refreshAll(['books', 'shelf', 'achievements']);
        Alert.alert(
          'Import Complete',
          `Imported ${res.imported} books (${res.skippedDuplicates} duplicates skipped, ${res.enriched} enriched with covers/pages).`
        );
      }
    } catch (e: any) {
      Alert.alert('Import Error', e?.message || 'Could not read CSV file.');
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.topBar,
          {
            borderBottomColor: colors.border,
            paddingTop: Math.max(16, insets.top + 8),
          },
        ]}
      >
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ padding: 6 }}>
          <Ionicons name="arrow-back" size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={[styles.topTitle, { color: colors.text }]}>Settings & Backup</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.body,
          { paddingBottom: Math.max(32, insets.bottom + 24) },
        ]}
      >
        {/* Library View */}
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>PREFERENCES</Text>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Library Layout</Text>
          <View style={styles.chipRow}>
            {(['BOOKSHELF', 'CAROUSEL', 'GRID'] as LibraryViewMode[]).map((mode) => {
              const active = profile?.libraryView === mode;
              return (
                <TouchableOpacity
                  key={mode}
                  onPress={() => updateProfile({ libraryView: mode })}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? colors.primary : colors.background,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text style={{ color: active ? '#FFF' : colors.text, fontSize: 12, fontWeight: '700' }}>
                    {mode}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[styles.cardTitle, { color: colors.text, marginTop: 8 }]}>Appearance</Text>
          <View style={styles.chipRow}>
            {(['SYSTEM', 'LIGHT', 'DARK'] as const).map((dm) => {
              const active = profile?.darkMode === dm;
              return (
                <TouchableOpacity
                  key={dm}
                  onPress={() => updateProfile({ darkMode: dm })}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? colors.primary : colors.background,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text style={{ color: active ? '#FFF' : colors.text, fontSize: 12, fontWeight: '700' }}>
                    {dm}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[styles.cardTitle, { color: colors.text, marginTop: 8 }]}>Theme Color</Text>
          <View style={styles.themeRow}>
            {THEME_PRESETS.map((preset) => {
              const active = profile?.activeThemeId === preset.id;
              return (
                <TouchableOpacity
                  key={preset.id}
                  onPress={() => updateProfile({ activeThemeId: preset.id })}
                  style={[
                    styles.themeDot,
                    {
                      backgroundColor: preset.accentHex,
                      borderWidth: active ? 3 : 0,
                      borderColor: colors.text,
                    },
                  ]}
                />
              );
            })}
          </View>
        </View>

        {/* Notifications & Home Widgets */}
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
          NOTIFICATIONS & WIDGETS
        </Text>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 14 }}>
                Daily Reading Reminder
              </Text>
              <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                Cozy ping from Bloo to pick up your book
              </Text>
            </View>
            <Switch
              value={Boolean(profile?.dailyReminderEnabled)}
              onValueChange={handleToggleDailyReminder}
              trackColor={{ false: colors.border, true: colors.primary }}
            />
          </View>

          <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '600' }}>
            Reminder Time (24h HH:mm)
          </Text>
          <View style={styles.chipRow}>
            {REMINDER_PRESETS.map((t) => {
              const active = reminderTimeDraft === t;
              return (
                <TouchableOpacity
                  key={t}
                  onPress={() => handleSelectReminderTime(t)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: active ? colors.primary : colors.background,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text style={{ color: active ? '#FFF' : colors.text, fontSize: 12, fontWeight: '700' }}>
                    {t}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <View style={styles.timeInputRow}>
            <TextInput
              value={reminderTimeDraft}
              onChangeText={setReminderTimeDraft}
              placeholder="20:00"
              placeholderTextColor={colors.textMuted}
              keyboardType="numbers-and-punctuation"
              maxLength={5}
              style={[
                styles.timeInput,
                {
                  color: colors.text,
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                },
              ]}
            />
            <TouchableOpacity
              onPress={() => handleSelectReminderTime(reminderTimeDraft)}
              style={[styles.applyTimeBtn, { backgroundColor: colors.primary }]}
            >
              <Text style={{ color: '#FFF', fontWeight: '700', fontSize: 13 }}>Apply Time</Text>
            </TouchableOpacity>
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontWeight: '600', fontSize: 14 }}>
                Live Timer Notification
              </Text>
              <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                Shows stopwatch in status bar while reading
              </Text>
            </View>
            <Switch
              value={notifPrefs.liveTimerEnabled}
              onValueChange={(v) => handleNotifPrefToggle('liveTimerEnabled', v)}
              trackColor={{ false: colors.border, true: colors.primary }}
            />
          </View>

          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontWeight: '600', fontSize: 14 }}>
                Daily Goal Completed Alerts
              </Text>
              <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                Celebrate when you finish today's reading target
              </Text>
            </View>
            <Switch
              value={notifPrefs.goalAlertsEnabled}
              onValueChange={(v) => handleNotifPrefToggle('goalAlertsEnabled', v)}
              trackColor={{ false: colors.border, true: colors.primary }}
            />
          </View>

          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontWeight: '600', fontSize: 14 }}>
                Streak Protection Alerts
              </Text>
              <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                Gentle evening nudge if you haven't read yet
              </Text>
            </View>
            <Switch
              value={notifPrefs.streakAlertsEnabled}
              onValueChange={(v) => handleNotifPrefToggle('streakAlertsEnabled', v)}
              trackColor={{ false: colors.border, true: colors.primary }}
            />
          </View>

          <TouchableOpacity
            onPress={handleSendTestNotif}
            style={[styles.secondaryBtn, { borderColor: colors.primary }]}
          >
            <Ionicons name="notifications-outline" size={16} color={colors.primary} />
            <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 13 }}>
              Send Test Notification
            </Text>
          </TouchableOpacity>

          <View style={[styles.widgetTipBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <Ionicons name="sparkles-outline" size={18} color={colors.primary} />
            <Text style={{ flex: 1, color: colors.textSecondary, fontSize: 12, lineHeight: 17 }}>
              Home Widgets: Long-press your home screen, tap Widgets, and choose LeafLog's
              Currently Reading or Streak & Daily Goal widget!
            </Text>
          </View>
        </View>

        {/* Local Backup & Import */}
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
          LOCAL BACKUP & IMPORT
        </Text>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <TouchableOpacity onPress={handleJsonExport} style={styles.actionRow}>
            <Ionicons name="download-outline" size={20} color={colors.primary} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontWeight: '600', fontSize: 15 }}>
                Export Full Backup (JSON)
              </Text>
              <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                Books, sessions, goals, quotes, thoughts & words
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity onPress={handleCsvExport} style={styles.actionRow}>
            <Ionicons name="grid-outline" size={20} color={colors.success} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontWeight: '600', fontSize: 15 }}>
                Export Library (CSV)
              </Text>
              <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                Spreadsheet-compatible book catalog
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity onPress={handleJsonImport} style={styles.actionRow}>
            <Ionicons name="cloud-upload-outline" size={20} color={colors.accent} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontWeight: '600', fontSize: 15 }}>
                Restore JSON Backup
              </Text>
              <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                Merge books & reading history from a backup file
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => navigation.navigate('Goodreads')}
            style={styles.actionRow}
          >
            <Ionicons name="cloud-download-outline" size={20} color={colors.primary} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15 }}>
                Sync Goodreads Account
              </Text>
              <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                Sign in or link profile to bring all your books automatically
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity onPress={handleGoodreadsImport} style={styles.actionRow}>
            <Ionicons name="book-outline" size={20} color={colors.warning} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontWeight: '600', fontSize: 15 }}>
                Import Goodreads CSV
              </Text>
              <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                Reads your Goodreads export directly on device
              </Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Cloud Sync Status (Firebase Ready) */}
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
          CLOUD SYNC (FIREBASE READY)
        </Text>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15 }}>
            Offline-First Local Storage Active
          </Text>
          <Text style={{ color: colors.textSecondary, fontSize: 13, lineHeight: 19 }}>
            {syncSummary
              ? `${syncSummary.pendingCount} records tracked with localId & syncDate ready for Firestore sync.`
              : 'Checking local sync queue...'}
          </Text>
          <TouchableOpacity
            onPress={async () => {
              const res = await LocalSyncAdapter.syncNow();
              Alert.alert('Cloud Sync', res.message);
            }}
            style={[styles.syncBtn, { backgroundColor: colors.primary }]}
          >
            <Text style={{ color: '#FFF', fontWeight: '700' }}>Check Sync Status</Text>
          </TouchableOpacity>
        </View>

        {/* App Info & Updates */}
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>
          {installedInfo?.isPlayStoreBuild ? 'APP INFO' : 'APP INFO & UPDATES'}
        </Text>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <TouchableOpacity
            disabled={Boolean(installedInfo?.isPlayStoreBuild)}
            onPress={() => setUpdateModalOpen(true)}
            style={styles.actionRow}
          >
            <View style={[styles.infoIconBox, { backgroundColor: `${colors.primary}18` }]}>
              <Ionicons name="phone-portrait-outline" size={18} color={colors.primary} />
            </View>
            <Text style={{ flex: 1, color: colors.text, fontWeight: '600', fontSize: 15 }}>
              Version
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: 13.5, fontWeight: '600' }}>
              v{installedInfo?.versionName || '1.0.1'} ({installedInfo?.versionCode || 2})
            </Text>
            {!installedInfo?.isPlayStoreBuild && (
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            )}
          </TouchableOpacity>

          {!installedInfo?.isPlayStoreBuild && (
            <>
              <View style={[styles.divider, { backgroundColor: colors.border }]} />

              <TouchableOpacity
                onPress={() => setUpdateModalOpen(true)}
                style={styles.actionRow}
              >
                <View style={[styles.infoIconBox, { backgroundColor: `${colors.accent}18` }]}>
                  <Ionicons name="rocket-outline" size={18} color={colors.accent} />
                </View>
                <Text style={{ flex: 1, color: colors.text, fontWeight: '600', fontSize: 15 }}>
                  Check for Updates
                </Text>
                <Text style={{ color: colors.text, fontSize: 13.5, fontWeight: '700' }}>
                  Check
                </Text>
                <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
              </TouchableOpacity>
            </>
          )}
        </View>
      </ScrollView>

      <AppUpdateModal
        visible={updateModalOpen}
        onClose={() => setUpdateModalOpen(false)}
      />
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
  topTitle: { fontSize: 17, fontWeight: '700' },
  body: { padding: 16, gap: 10 },
  sectionLabel: { fontSize: 12, fontWeight: '700', marginTop: 8, marginLeft: 4 },
  card: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 10 },
  cardTitle: { fontSize: 14, fontWeight: '700' },
  chipRow: { flexDirection: 'row', gap: 8 },
  chip: { flex: 1, paddingVertical: 8, borderRadius: 10, borderWidth: 1, alignItems: 'center' },
  themeRow: { flexDirection: 'row', gap: 12, paddingVertical: 4 },
  themeDot: { width: 32, height: 32, borderRadius: 16 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  timeInputRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  timeInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    fontWeight: '600',
  },
  applyTimeBtn: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10 },
  divider: { height: 1, marginVertical: 2 },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 9,
  },
  widgetTipBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
  },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 },
  infoIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  syncBtn: { paddingVertical: 11, borderRadius: 12, alignItems: 'center', marginTop: 4 },
});
