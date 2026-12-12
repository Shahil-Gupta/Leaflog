import React, { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GoalMetric, GoalPeriod } from '../types/models';
import { GoalRepo } from '../db/repositories';
import { useAppData } from '../context/AppDataContext';
import { useTheme } from '../theme/ThemeContext';
import { CircularProgress } from '../components/CircularProgress';
import { addDaysMs, addDaysToDayStartMs, formatReadableDuration, formatShortDate, toYMD } from '../utils/ids';
import { getEffectiveStreak } from '../services/gamification';
import { scheduleDailyReadingReminder } from '../services/notificationsService';

export function GoalsScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { goals, sessions, books, profile, refreshAll, updateProfile } = useAppData();

  const [period, setPeriod] = useState<GoalPeriod>('DAILY');
  const [editGoalOpen, setEditGoalOpen] = useState(false);
  const [targetDraft, setTargetDraft] = useState('30');
  const [metricDraft, setMetricDraft] = useState<GoalMetric>('TIME_MINUTES');

  const [timeEditOpen, setTimeEditOpen] = useState(false);
  const [reminderTimeDraft, setReminderTimeDraft] = useState(
    profile?.dailyReminderTime || '20:00'
  );

  const [reportModalOpen, setReportModalOpen] = useState<'WEEKLY' | 'CUSTOM' | null>(null);
  const [customDays, setCustomDays] = useState('14');

  const activeGoal = useMemo(
    () => goals.find((g) => g.period === period) || goals[0],
    [goals, period]
  );

  const effectiveStreak = getEffectiveStreak(profile);
  const pctBookIds = useMemo(
    () => new Set(books.filter((b) => b.isPercentageMode).map((b) => b.localId)),
    [books]
  );

  // Bookly-style 7-day streak milestones (1..7)
  const streakMilestones = useMemo(() => {
    return [1, 2, 3, 4, 5, 6, 7].map((dayNum) => ({
      dayNum,
      reached: effectiveStreak >= dayNum,
      reward: dayNum === 7 ? '🏆' : dayNum % 3 === 0 ? '💎' : null,
    }));
  }, [effectiveStreak]);

  const last7Days = useMemo(() => {
    const readDays = new Set(sessions.map((s) => toYMD(s.startDate)));
    const now = Date.now();
    const arr: Array<{ label: string; ymd: string; active: boolean }> = [];
    for (let i = 6; i >= 0; i--) {
      const ms = addDaysMs(now, -i);
      const d = new Date(ms);
      const ymd = toYMD(ms);
      arr.push({
        label: d.toLocaleDateString(undefined, { weekday: 'narrow' }),
        ymd,
        active: readDays.has(ymd),
      });
    }
    return arr;
  }, [sessions]);

  const reportData = useMemo(() => {
    if (!reportModalOpen) return null;
    const days =
      reportModalOpen === 'WEEKLY'
        ? 7
        : Math.max(1, Math.min(365, parseInt(customDays || '14', 10) || 14));
    const startMs = addDaysToDayStartMs(Date.now(), -(days - 1));
    const scoped = sessions.filter((s) => s.startDate >= startMs);
    const totalMs = scoped.reduce((sum, s) => sum + s.readTimeMs, 0);
    const totalPages = scoped.reduce(
      (sum, s) => (pctBookIds.has(s.bookId) ? sum : sum + s.pagesRead),
      0
    );
    const finished = books.filter(
      (b) => b.status === 'FINISHED' && b.finishedAt && b.finishedAt >= startMs
    ).length;
    const uniqueDays = new Set(scoped.map((s) => toYMD(s.startDate))).size;
    return {
      title: reportModalOpen === 'WEEKLY' ? 'Weekly Reading Report' : `Last ${days} Days Report`,
      rangeLabel: `${formatShortDate(startMs)} – Today`,
      totalMs,
      totalPages,
      sessionCount: scoped.length,
      finished,
      uniqueDays,
    };
  }, [reportModalOpen, customDays, sessions, books, pctBookIds]);

  const openEditGoal = () => {
    if (!activeGoal) return;
    setTargetDraft(String(activeGoal.targetValue));
    setMetricDraft(activeGoal.metric);
    setEditGoalOpen(true);
  };

  const saveGoal = async () => {
    if (!activeGoal) return;
    try {
      const target = Math.max(1, parseInt(targetDraft || '1', 10) || 1);
      await GoalRepo.upsert({
        ...activeGoal,
        targetValue: target,
        metric: metricDraft,
      });
      await refreshAll(['goals']);
      setEditGoalOpen(false);
    } catch (e: any) {
      Alert.alert('Save Failed', e?.message || 'Could not update goal.');
    }
  };

  const handleToggleReminder = async (enabled: boolean) => {
    const time = profile?.dailyReminderTime || '20:00';
    const ok = await scheduleDailyReadingReminder(enabled, time);
    if (!ok && enabled) {
      Alert.alert(
        'Notifications Disabled',
        'Enable notification permissions in system settings to receive daily reading reminders.'
      );
      return;
    }
    await updateProfile({ dailyReminderEnabled: enabled });
  };

  const handleSaveReminderTime = async () => {
    const valid = /^\d{1,2}:\d{2}$/.test(reminderTimeDraft.trim());
    if (!valid) {
      return Alert.alert('Invalid Time', 'Use 24-hour HH:MM format, e.g. 20:00 or 09:30.');
    }
    const clean = reminderTimeDraft.trim().padStart(5, '0');
    await updateProfile({ dailyReminderTime: clean });
    if (profile?.dailyReminderEnabled) {
      await scheduleDailyReadingReminder(true, clean);
    }
    setTimeEditOpen(false);
  };

  const buyStreakFreeze = async () => {
    if (!profile) return;
    if (profile.diamonds < 25) {
      return Alert.alert(
        'Need 25 Diamonds',
        'Earn more Diamonds by logging reading sessions and unlocking achievements!'
      );
    }
    await updateProfile({
      diamonds: profile.diamonds - 25,
      streakFreezes: profile.streakFreezes + 1,
    });
    Alert.alert('Streak Freeze Added', 'You now have an extra Streak Freeze protecting your streak.');
  };

  const unitLabel =
    activeGoal?.metric === 'TIME_MINUTES'
      ? 'minutes'
      : activeGoal?.metric === 'PAGES'
        ? 'pages'
        : 'books';

  const periodHeading =
    period === 'DAILY' ? 'Daily Goal' : period === 'MONTHLY' ? 'Monthly Goal' : 'Yearly Goal';

  const resetHint =
    period === 'DAILY'
      ? 'Ends at midnight'
      : period === 'MONTHLY'
        ? 'Resets end of month'
        : `Ends Dec 31, ${new Date().getFullYear()}`;

  const progressFraction =
    activeGoal && activeGoal.targetValue > 0
      ? activeGoal.progressValue / activeGoal.targetValue
      : 0;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Bookly-style Centered Header */}
      <View
        style={[
          styles.topBar,
          {
            borderBottomColor: colors.border,
            paddingTop: Math.max(14, insets.top + 8),
          },
        ]}
      >
        <View style={{ width: 64 }} />
        <Text style={[styles.screenTitle, { color: colors.text }]}>GOALS</Text>
        <View style={[styles.diamondPill, { backgroundColor: colors.surface }]}>
          <MaterialCommunityIcons name="diamond-stone" size={14} color={colors.primary} />
          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>
            {profile?.diamonds ?? 0}
          </Text>
        </View>
      </View>

      {/* Bookly-style Underline Period Tabs */}
      <View style={[styles.tabRow, { borderBottomColor: colors.border }]}>
        {(['DAILY', 'MONTHLY', 'YEARLY'] as GoalPeriod[]).map((p) => {
          const active = period === p;
          return (
            <TouchableOpacity
              key={p}
              onPress={() => setPeriod(p)}
              style={[
                styles.tabBtn,
                active && { borderBottomColor: colors.primary, borderBottomWidth: 2.5 },
              ]}
            >
              <Text
                style={{
                  color: active ? colors.text : colors.textMuted,
                  fontWeight: active ? '800' : '600',
                  fontSize: 14,
                }}
              >
                {p === 'DAILY' ? 'Daily' : p === 'MONTHLY' ? 'Monthly' : 'Yearly'}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.body,
          { paddingBottom: Math.max(114, insets.bottom + 94) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Goal Ring Section */}
        <View style={styles.goalSection}>
          <View style={styles.goalHeaderRow}>
            <View>
              <Text style={[styles.goalHeading, { color: colors.text }]}>{periodHeading}</Text>
              <Text style={{ color: colors.textMuted, fontSize: 12 }}>{resetHint}</Text>
            </View>
            <TouchableOpacity onPress={openEditGoal}>
              <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 14 }}>Edit</Text>
            </TouchableOpacity>
          </View>

          <View style={{ alignItems: 'center', marginVertical: 14 }}>
            <CircularProgress
              size={206}
              strokeWidth={15}
              progress={progressFraction}
              color={activeGoal?.isCompleted ? colors.success : colors.primary}
            >
              <Text style={[styles.ringVal, { color: colors.text }]}>
                {activeGoal?.progressValue ?? 0}{' '}
                <Text style={{ color: colors.textMuted, fontWeight: '500' }}>
                  / {activeGoal?.targetValue ?? 0}
                </Text>
              </Text>
              <Text style={{ color: colors.textSecondary, fontSize: 13 }}>{unitLabel}</Text>
              {activeGoal?.isCompleted ? (
                <Text style={{ color: colors.success, fontSize: 11, fontWeight: '800', marginTop: 4 }}>
                  COMPLETED!
                </Text>
              ) : (
                <Text style={{ color: colors.textMuted, fontSize: 11, marginTop: 4 }}>
                  {Math.max(0, (activeGoal?.targetValue ?? 0) - (activeGoal?.progressValue ?? 0))} {unitLabel} to go
                </Text>
              )}
            </CircularProgress>
          </View>
        </View>

        {/* Bookly-style Streak Card */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.cardHeader}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={[styles.flameCircle, { backgroundColor: 'rgba(255,112,67,0.14)' }]}>
                <Ionicons name="flame" size={20} color="#FF7043" />
              </View>
              <View>
                <Text style={[styles.cardTitle, { color: colors.text }]}>
                  {effectiveStreak}-Day Streak
                </Text>
                <Text style={{ color: colors.textSecondary, fontSize: 11 }}>
                  Total consecutive reading days • Best: {profile?.bestStreak ?? 0}d
                </Text>
              </View>
            </View>
          </View>

          {/* Horizontal 1..7 Milestone Tiles */}
          <View style={styles.milestoneRow}>
            {streakMilestones.map((m) => (
              <View
                key={m.dayNum}
                style={[
                  styles.milestoneTile,
                  {
                    backgroundColor: m.reached ? colors.success : colors.surfaceElevated,
                    borderColor: m.reached ? colors.success : colors.border,
                  },
                ]}
              >
                <Text
                  style={{
                    color: m.reached ? '#FFF' : colors.text,
                    fontWeight: '800',
                    fontSize: 13,
                  }}
                >
                  {m.dayNum}
                </Text>
                <Text style={{ fontSize: 10 }}>
                  {m.reached ? '✓' : m.reward || '•'}
                </Text>
              </View>
            ))}
          </View>

          {/* Last 7 Calendar Days */}
          <View style={styles.weekRow}>
            {last7Days.map((d) => (
              <View key={d.ymd} style={styles.dayCol}>
                <View
                  style={[
                    styles.dayDot,
                    { backgroundColor: d.active ? colors.primary : colors.cardMuted },
                  ]}
                >
                  {d.active && <Ionicons name="checkmark" size={12} color="#FFF" />}
                </View>
                <Text style={{ color: colors.textMuted, fontSize: 10 }}>{d.label}</Text>
              </View>
            ))}
          </View>

          <View style={[styles.freezeRow, { borderTopColor: colors.border }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name="snow" size={16} color={colors.primary} />
              <Text style={{ color: colors.text, fontSize: 13 }}>
                Streak Freezes: <Text style={{ fontWeight: '700' }}>{profile?.streakFreezes ?? 0}</Text>
              </Text>
            </View>
            <TouchableOpacity
              onPress={buyStreakFreeze}
              style={[styles.freezeBtn, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }]}
            >
              <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 12 }}>
                +1 Freeze (25 💎)
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Reminder Row */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.cardHeader}>
            <TouchableOpacity
              onPress={() => setTimeEditOpen(true)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}
            >
              <Ionicons name="notifications-outline" size={20} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.cardTitle, { color: colors.text }]}>
                  Reminder set for everyday at {profile?.dailyReminderTime || '20:00'}
                </Text>
                <Text style={{ color: colors.primary, fontSize: 12 }}>
                  Tap to change time
                </Text>
              </View>
            </TouchableOpacity>
            <Switch
              value={Boolean(profile?.dailyReminderEnabled)}
              onValueChange={handleToggleReminder}
              trackColor={{ true: colors.primary }}
            />
          </View>
        </View>

        {/* Bookly-style Weekly Report Banner */}
        <View style={[styles.reportBanner, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>Your Weekly Report</Text>
            <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
              See pages read, active days, and reading pace.
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity
              onPress={() => setReportModalOpen('WEEKLY')}
              style={[styles.reportBtn, { backgroundColor: colors.primary }]}
            >
              <Text style={{ color: '#FFF', fontWeight: '700', fontSize: 12 }}>Check it out</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setReportModalOpen('CUSTOM')}
              style={[styles.reportBtn, { backgroundColor: colors.surfaceElevated, borderWidth: 1, borderColor: colors.border }]}
            >
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>Custom</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      {/* Edit Goal Modal */}
      <Modal
        visible={editGoalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setEditGoalOpen(false)}
      >
        <View style={styles.backdrop}>
          <View style={[styles.dialog, { backgroundColor: colors.surfaceElevated }]}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>Edit {period} Goal</Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {(
                [
                  ['TIME_MINUTES', 'Minutes'],
                  ['PAGES', 'Pages'],
                  ['BOOKS', 'Books'],
                ] as Array<[GoalMetric, string]>
              ).map(([m, label]) => {
                const active = metricDraft === m;
                return (
                  <TouchableOpacity
                    key={m}
                    onPress={() => setMetricDraft(m)}
                    style={[
                      styles.metricChip,
                      {
                        backgroundColor: active ? colors.primary : colors.surface,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text style={{ color: active ? '#FFF' : colors.text, fontSize: 12, fontWeight: '600' }}>
                      {label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TextInput
              value={targetDraft}
              onChangeText={setTargetDraft}
              keyboardType="number-pad"
              style={[
                styles.input,
                { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity
                onPress={() => setEditGoalOpen(false)}
                style={[styles.dialogBtn, { backgroundColor: colors.surface }]}
              >
                <Text style={{ color: colors.text }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={saveGoal}
                style={[styles.dialogBtn, { backgroundColor: colors.primary }]}
              >
                <Text style={{ color: '#FFF', fontWeight: '700' }}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Reminder Time Modal */}
      <Modal
        visible={timeEditOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setTimeEditOpen(false)}
      >
        <View style={styles.backdrop}>
          <View style={[styles.dialog, { backgroundColor: colors.surfaceElevated }]}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>
              Reminder Time (HH:MM)
            </Text>
            <TextInput
              value={reminderTimeDraft}
              onChangeText={setReminderTimeDraft}
              placeholder="20:00"
              placeholderTextColor={colors.textMuted}
              style={[
                styles.input,
                { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity
                onPress={() => setTimeEditOpen(false)}
                style={[styles.dialogBtn, { backgroundColor: colors.surface }]}
              >
                <Text style={{ color: colors.text }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleSaveReminderTime}
                style={[styles.dialogBtn, { backgroundColor: colors.primary }]}
              >
                <Text style={{ color: '#FFF', fontWeight: '700' }}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Report Modal */}
      <Modal
        visible={reportModalOpen !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setReportModalOpen(null)}
      >
        <View style={styles.backdrop}>
          <View style={[styles.dialog, { backgroundColor: colors.surfaceElevated }]}>
            <View style={styles.cardHeader}>
              <Text style={[styles.cardTitle, { color: colors.text }]}>{reportData?.title}</Text>
              <TouchableOpacity onPress={() => setReportModalOpen(null)}>
                <Ionicons name="close" size={22} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            {reportModalOpen === 'CUSTOM' && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={{ color: colors.textSecondary, fontSize: 13 }}>Past days:</Text>
                {['7', '14', '30', '90'].map((d) => (
                  <TouchableOpacity
                    key={d}
                    onPress={() => setCustomDays(d)}
                    style={[
                      styles.miniChip,
                      {
                        backgroundColor: customDays === d ? colors.primary : colors.surface,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <Text style={{ color: customDays === d ? '#FFF' : colors.text, fontSize: 12, fontWeight: '700' }}>
                      {d}d
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
            {reportData && (
              <View style={{ gap: 8 }}>
                <Text style={{ color: colors.textMuted, fontSize: 12 }}>{reportData.rangeLabel}</Text>
                {[
                  ['Time Read', formatReadableDuration(reportData.totalMs)],
                  ['Pages Read', String(reportData.totalPages)],
                  ['Reading Sessions', String(reportData.sessionCount)],
                  ['Active Days', String(reportData.uniqueDays)],
                  ['Books Finished', String(reportData.finished)],
                ].map(([label, val]) => (
                  <View key={label} style={[styles.reportRow, { backgroundColor: colors.surface }]}>
                    <Text style={{ color: colors.textSecondary, fontSize: 13 }}>{label}</Text>
                    <Text style={{ color: colors.primary, fontWeight: '800', fontSize: 15 }}>{val}</Text>
                  </View>
                ))}
              </View>
            )}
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
    paddingHorizontal: 16,
    paddingBottom: 10,
    borderBottomWidth: 1,
  },
  screenTitle: { fontSize: 15, fontWeight: '800', letterSpacing: 1.4 },
  diamondPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
    minWidth: 64,
    justifyContent: 'center',
  },
  tabRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 11,
    alignItems: 'center',
  },
  body: { padding: 16, gap: 14 },
  goalSection: { gap: 4 },
  goalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  goalHeading: { fontSize: 18, fontWeight: '800' },
  ringVal: { fontSize: 24, fontWeight: '800' },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 15,
    gap: 12,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 15, fontWeight: '700' },
  flameCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  milestoneRow: { flexDirection: 'row', gap: 6 },
  milestoneTile: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    gap: 2,
  },
  weekRow: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 2 },
  dayCol: { alignItems: 'center', gap: 4 },
  dayDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  freezeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
  },
  freezeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1,
  },
  reportBanner: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 15,
    gap: 10,
  },
  reportBtn: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 14,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  dialog: { borderRadius: 18, padding: 18, gap: 12 },
  metricChip: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    fontSize: 18,
    textAlign: 'center',
    fontWeight: '700',
  },
  dialogBtn: { flex: 1, paddingVertical: 11, borderRadius: 10, alignItems: 'center' },
  miniChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, borderWidth: 1 },
  reportRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
  },
});
