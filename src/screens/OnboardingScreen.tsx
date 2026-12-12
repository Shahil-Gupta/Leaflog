import React, { useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Dimensions,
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
import { LibraryViewMode } from '../types/models';
import { GoalRepo } from '../db/repositories';
import { useAppData } from '../context/AppDataContext';
import { useTheme } from '../theme/ThemeContext';
import { importGoodreadsCsvFromPicker } from '../services/backupService';
import { scheduleDailyReadingReminder } from '../services/notificationsService';
import { logDevWarning } from '../utils/devLog';

const { width: SCREEN_W } = Dimensions.get('window');
const TOTAL_STEPS = 5;

export function OnboardingScreen({ onDone }: { onDone: () => void }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { goals, updateProfile, refreshAll } = useAppData();

  const [step, setStep] = useState(0);
  const slideAnim = useRef(new Animated.Value(0)).current;

  const [name, setName] = useState('');
  const [dailyMins, setDailyMins] = useState('30');
  const [yearlyBooks, setYearlyBooks] = useState('12');
  const [reminderEnabled, setReminderEnabled] = useState(true);
  const [reminderTime, setReminderTime] = useState('20:00');
  const [libraryView, setLibraryView] = useState<LibraryViewMode>('BOOKSHELF');
  const [importedCount, setImportedCount] = useState<number | null>(null);
  const [finishing, setFinishing] = useState(false);

  const animateStep = (next: number) => {
    const dir = next > step ? 1 : -1;
    slideAnim.setValue(dir * 42);
    setStep(next);
    Animated.spring(slideAnim, {
      toValue: 0,
      friction: 8,
      tension: 80,
      useNativeDriver: true,
    }).start();
  };

  const handleFinish = async () => {
    setFinishing(true);
    try {
      const mins = Math.max(5, parseInt(dailyMins || '30', 10) || 30);
      const booksTarget = Math.max(1, parseInt(yearlyBooks || '12', 10) || 12);

      const dailyGoal = goals.find((g) => g.period === 'DAILY');
      const yearlyGoal = goals.find((g) => g.period === 'YEARLY');

      if (dailyGoal) {
        await GoalRepo.upsert({ ...dailyGoal, targetValue: mins, metric: 'TIME_MINUTES' });
      }
      if (yearlyGoal) {
        await GoalRepo.upsert({ ...yearlyGoal, targetValue: booksTarget, metric: 'BOOKS' });
      }

      let finalReminder = false;
      const cleanTime = /^\d{1,2}:\d{2}$/.test(reminderTime.trim())
        ? reminderTime.trim().padStart(5, '0')
        : '20:00';
      if (reminderEnabled) {
        finalReminder = await scheduleDailyReadingReminder(true, cleanTime).catch((err) => {
          logDevWarning('onboardingReminder', err);
          return false;
        });
      }

      await updateProfile({
        displayName: name.trim() || 'Reader',
        libraryView,
        dailyReminderEnabled: finalReminder,
        dailyReminderTime: cleanTime,
        onboardingCompleted: true,
      });
      await refreshAll(['goals']);
      onDone();
    } finally {
      setFinishing(false);
    }
  };

  const handleGoodreads = async () => {
    try {
      const res = await importGoodreadsCsvFromPicker();
      if (res) {
        setImportedCount(res.imported);
        await refreshAll(['books', 'shelf']);
        Alert.alert('Imported!', `Added ${res.imported} books from Goodreads CSV.`);
      }
    } catch (e: any) {
      Alert.alert('Import Error', e?.message || 'Could not read CSV file.');
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Top Progress Header */}
      <View style={[styles.topRow, { paddingTop: Math.max(18, insets.top + 10) }]}>
        {step > 0 ? (
          <TouchableOpacity onPress={() => animateStep(step - 1)} style={styles.navIconBtn}>
            <Ionicons name="arrow-back" size={22} color={colors.text} />
          </TouchableOpacity>
        ) : (
          <View style={styles.navIconBtn} />
        )}

        <View style={styles.dotsRow}>
          {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
            <View
              key={i}
              style={[
                styles.dot,
                {
                  width: i === step ? 22 : 8,
                  backgroundColor: i <= step ? colors.primary : colors.border,
                },
              ]}
            />
          ))}
        </View>

        <TouchableOpacity onPress={handleFinish} style={styles.skipBtn}>
          <Text style={{ color: colors.textSecondary, fontWeight: '700', fontSize: 13 }}>Skip</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollBody}
        keyboardShouldPersistTaps="handled"
      >
        <Animated.View style={[styles.stepCard, { transform: [{ translateX: slideAnim }] }]}>
          {step === 0 && (
            <>
              <View style={[styles.heroCircle, { backgroundColor: colors.primary }]}>
                <MaterialCommunityIcons name="owl" size={50} color="#FFF" />
              </View>
              <Text style={[styles.title, { color: colors.text }]}>Welcome to LeafLog</Text>
              <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                Your cozy reading companion. Track sessions, build streaks, and curate your shelf 100% offline.
              </Text>
              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>What should we call you?</Text>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="Enter your name"
                  placeholderTextColor={colors.textMuted}
                  style={[
                    styles.input,
                    { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                />
              </View>
            </>
          )}

          {step === 1 && (
            <>
              <View style={[styles.heroCircle, { backgroundColor: colors.success }]}>
                <Ionicons name="trophy" size={44} color="#FFF" />
              </View>
              <Text style={[styles.title, { color: colors.text }]}>Set Your Reading Goals</Text>
              <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                Small daily habits build lifelong libraries. You can adjust these anytime.
              </Text>

              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>Daily reading target (minutes)</Text>
                <View style={styles.presetRow}>
                  {['15', '30', '45', '60'].map((m) => {
                    const active = dailyMins === m;
                    return (
                      <TouchableOpacity
                        key={m}
                        onPress={() => setDailyMins(m)}
                        style={[
                          styles.presetPill,
                          {
                            backgroundColor: active ? colors.primary : colors.surface,
                            borderColor: active ? colors.primary : colors.border,
                          },
                        ]}
                      >
                        <Text style={{ color: active ? '#FFF' : colors.text, fontWeight: '700' }}>
                          {m}m
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <TextInput
                  value={dailyMins}
                  onChangeText={setDailyMins}
                  keyboardType="number-pad"
                  style={[
                    styles.input,
                    { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                />
              </View>

              <View style={styles.field}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>Yearly goal (books)</Text>
                <TextInput
                  value={yearlyBooks}
                  onChangeText={setYearlyBooks}
                  keyboardType="number-pad"
                  style={[
                    styles.input,
                    { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                />
              </View>
            </>
          )}

          {step === 2 && (
            <>
              <View style={[styles.heroCircle, { backgroundColor: colors.warning }]}>
                <Ionicons name="notifications" size={44} color="#FFF" />
              </View>
              <Text style={[styles.title, { color: colors.text }]}>Daily Reading Reminder</Text>
              <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                Pick a cozy time each day to keep your reading streak alive.
              </Text>

              <View style={[styles.reminderBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15 }}>
                  Enable Daily Nudge
                </Text>
                <Switch
                  value={reminderEnabled}
                  onValueChange={setReminderEnabled}
                  trackColor={{ true: colors.primary }}
                />
              </View>

              {reminderEnabled && (
                <View style={styles.field}>
                  <Text style={[styles.label, { color: colors.textSecondary }]}>Preferred time (HH:MM)</Text>
                  <View style={styles.presetRow}>
                    {['08:00', '13:00', '20:00', '21:30'].map((t) => {
                      const active = reminderTime === t;
                      return (
                        <TouchableOpacity
                          key={t}
                          onPress={() => setReminderTime(t)}
                          style={[
                            styles.presetPill,
                            {
                              backgroundColor: active ? colors.primary : colors.surface,
                              borderColor: active ? colors.primary : colors.border,
                            },
                          ]}
                        >
                          <Text style={{ color: active ? '#FFF' : colors.text, fontWeight: '700' }}>
                            {t}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  <TextInput
                    value={reminderTime}
                    onChangeText={setReminderTime}
                    placeholder="20:00"
                    placeholderTextColor={colors.textMuted}
                    style={[
                      styles.input,
                      { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border },
                    ]}
                  />
                </View>
              )}
            </>
          )}

          {step === 3 && (
            <>
              <View style={[styles.heroCircle, { backgroundColor: colors.accent }]}>
                <MaterialCommunityIcons name="bookshelf" size={44} color="#FFF" />
              </View>
              <Text style={[styles.title, { color: colors.text }]}>Choose Your Library Look</Text>
              <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                Switch anytime between wooden Bookshelf, interactive Carousel, or Grid view.
              </Text>

              <View style={styles.viewGrid}>
                {(
                  [
                    ['BOOKSHELF', 'Bookshelf', 'Warm wooden shelves & decor', 'bookshelf'],
                    ['CAROUSEL', 'Carousel', 'Swipeable hero covers', 'view-carousel'],
                    ['GRID', 'Grid', 'Compact 3-column catalog', 'view-grid'],
                  ] as Array<[LibraryViewMode, string, string, string]>
                ).map(([mode, label, desc, icon]) => {
                  const active = libraryView === mode;
                  return (
                    <TouchableOpacity
                      key={mode}
                      onPress={() => setLibraryView(mode)}
                      style={[
                        styles.viewOption,
                        {
                          backgroundColor: active ? colors.primary : colors.surface,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <MaterialCommunityIcons
                        name={icon as any}
                        size={28}
                        color={active ? '#FFF' : colors.primary}
                      />
                      <View style={{ flex: 1 }}>
                        <Text style={{ color: active ? '#FFF' : colors.text, fontWeight: '800', fontSize: 15 }}>
                          {label}
                        </Text>
                        <Text style={{ color: active ? 'rgba(255,255,255,0.85)' : colors.textSecondary, fontSize: 12 }}>
                          {desc}
                        </Text>
                      </View>
                      {active && <Ionicons name="checkmark-circle" size={22} color="#FFF" />}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          )}

          {step === 4 && (
            <>
              <View style={[styles.heroCircle, { backgroundColor: colors.primary }]}>
                <Ionicons name="sparkles" size={44} color="#FFF" />
              </View>
              <Text style={[styles.title, { color: colors.text }]}>
                Ready to Read, {name.trim() || 'Reader'}!
              </Text>
              <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
                Optional: bring your existing Goodreads library right away, or dive straight into your shelf.
              </Text>

              <View style={[styles.summaryCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 14 }}>
                  • Daily Goal: {dailyMins || 30} minutes
                </Text>
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 14 }}>
                  • Yearly Goal: {yearlyBooks || 12} books
                </Text>
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 14 }}>
                  • Layout: {libraryView}
                </Text>
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 14 }}>
                  • Reminder: {reminderEnabled ? `Daily at ${reminderTime}` : 'Off'}
                </Text>
              </View>

              <TouchableOpacity
                onPress={handleGoodreads}
                style={[styles.secondaryBtn, { borderColor: colors.primary }]}
              >
                <Ionicons name="document-text-outline" size={18} color={colors.primary} />
                <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 14 }}>
                  {importedCount !== null
                    ? `Imported ${importedCount} Books ✓`
                    : 'Import Goodreads CSV (Optional)'}
                </Text>
              </TouchableOpacity>
            </>
          )}
        </Animated.View>
      </ScrollView>

      {/* Bottom CTA */}
      <View style={[styles.footer, { paddingBottom: Math.max(24, insets.bottom + 16) }]}>
        {step < TOTAL_STEPS - 1 ? (
          <TouchableOpacity
            onPress={() => animateStep(step + 1)}
            style={[styles.cta, { backgroundColor: colors.primary }]}
          >
            <Text style={styles.ctaText}>Continue</Text>
            <Ionicons name="arrow-forward" size={18} color="#FFF" />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            onPress={handleFinish}
            disabled={finishing}
            style={[styles.cta, { backgroundColor: colors.success }]}
          >
            <Text style={styles.ctaText}>{finishing ? 'Setting up...' : 'Open My Shelf'}</Text>
            <Ionicons name="checkmark" size={18} color="#FFF" />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  navIconBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  dotsRow: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  dot: { height: 8, borderRadius: 4 },
  skipBtn: { paddingHorizontal: 10, paddingVertical: 8 },
  scrollBody: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 22,
    paddingBottom: 24,
    justifyContent: 'center',
  },
  stepCard: {
    width: Math.min(SCREEN_W - 48, 420),
    alignSelf: 'center',
    alignItems: 'center',
    gap: 16,
  },
  heroCircle: {
    width: 92,
    height: 92,
    borderRadius: 46,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: { fontSize: 25, fontWeight: '800', textAlign: 'center' },
  subtitle: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
  field: { width: '100%', gap: 8 },
  label: { fontSize: 13, fontWeight: '700' },
  input: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 16,
    fontWeight: '600',
  },
  presetRow: { flexDirection: 'row', gap: 8 },
  presetPill: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
  reminderBox: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
  },
  viewGrid: { width: '100%', gap: 10 },
  viewOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
  },
  summaryCard: {
    width: '100%',
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 8,
  },
  secondaryBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  footer: {
    paddingHorizontal: 24,
    paddingTop: 8,
  },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    borderRadius: 28,
  },
  ctaText: { color: '#FFF', fontSize: 16, fontWeight: '800' },
});
