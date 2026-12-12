import React, { useMemo, useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useAppData } from '../context/AppDataContext';
import { useTheme } from '../theme/ThemeContext';
import { getLevelInfo } from '../services/gamification';
import { getWordOfTheDay } from '../services/dictionaryService';
import { BookCover } from '../components/BookCover';
import { addDaysToDayStartMs, formatReadableDuration, formatShortDate, startOfMonthMs, startOfYearMs } from '../utils/ids';

export function AssistantScreen() {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { books, sessions, achievements, profile } = useAppData();

  const [wrapOpen, setWrapOpen] = useState<'MONTH' | 'YEAR' | null>(null);
  const [reportType, setReportType] = useState<'WEEKLY' | 'CUSTOM' | null>(null);
  const [customDays, setCustomDays] = useState(14);

  const levelInfo = useMemo(() => getLevelInfo(profile?.xp ?? 0), [profile?.xp]);
  const wordOfDay = useMemo(() => getWordOfTheDay(), []);

  const suggestions = useMemo(() => {
    const items: Array<{ title: string; subtitle: string; icon: string; tint: string; action?: () => void }> = [];
    const readingBook = books.find((b) => b.status === 'READING');
    if (books.length === 0) {
      items.push({
        title: 'Start Your Library',
        subtitle: 'Add your first book via Online Search, ISBN scan, or Discover Books.',
        icon: 'book-plus-outline',
        tint: '#29B6F6',
        action: () => navigation.navigate('My Books'),
      });
    } else if (readingBook) {
      items.push({
        title: `Continue "${readingBook.title}"`,
        subtitle: `Page ${readingBook.currentPage}${readingBook.totalPages ? ` of ${readingBook.totalPages}` : ''}. Tap to launch reading timer.`,
        icon: 'play-circle-outline',
        tint: '#00D277',
        action: () => navigation.navigate('ReadingTimer', { bookId: readingBook.localId }),
      });
    }

    if (!profile?.dailyReminderEnabled) {
      items.push({
        title: 'Build a Daily Habit',
        subtitle: 'Turn on your Daily Reading Reminder in the Goals tab.',
        icon: 'bell-ring-outline',
        tint: '#FFB74D',
        action: () => navigation.navigate('Goals'),
      });
    }

    items.push({
      title: 'Export a Safety Backup',
      subtitle: 'Save a full JSON or CSV snapshot of your library & sessions anytime.',
      icon: 'cloud-check-outline',
      tint: '#FF92BC',
      action: () => navigation.navigate('Settings'),
    });

    return items;
  }, [books, profile?.dailyReminderEnabled, navigation]);

  const pctBookIds = useMemo(
    () => new Set(books.filter((b) => b.isPercentageMode).map((b) => b.localId)),
    [books]
  );

  const wrapData = useMemo(() => {
    if (!wrapOpen) return null;
    const now = Date.now();
    const start = wrapOpen === 'MONTH' ? startOfMonthMs(now) : startOfYearMs(now);
    const scopedSessions = sessions.filter((s) => s.startDate >= start);
    const totalMs = scopedSessions.reduce((sum, s) => sum + s.readTimeMs, 0);
    const totalPages = scopedSessions.reduce(
      (sum, s) => (pctBookIds.has(s.bookId) ? sum : sum + s.pagesRead),
      0
    );
    const finishedBooks = books.filter(
      (b) => b.status === 'FINISHED' && b.finishedAt && b.finishedAt >= start
    );
    const longest = scopedSessions.reduce(
      (max, s) => (s.readTimeMs > max ? s.readTimeMs : max),
      0
    );
    return {
      label: wrapOpen === 'MONTH' ? 'Monthly Wrap-Up' : `${new Date().getFullYear()} Wrap-Up`,
      sessionCount: scopedSessions.length,
      totalMs,
      totalPages,
      finishedCount: finishedBooks.length,
      longestMs: longest,
    };
  }, [wrapOpen, sessions, books, pctBookIds]);

  const reportData = useMemo(() => {
    if (!reportType) return null;
    const days = reportType === 'WEEKLY' ? 7 : customDays;
    const start = addDaysToDayStartMs(Date.now(), -(days - 1));
    const scoped = sessions.filter((s) => s.startDate >= start);
    return {
      title: reportType === 'WEEKLY' ? 'Weekly Report' : `Last ${days} Days Report`,
      range: `${formatShortDate(start)} – Today`,
      totalMs: scoped.reduce((sum, s) => sum + s.readTimeMs, 0),
      totalPages: scoped.reduce(
        (sum, s) => (pctBookIds.has(s.bookId) ? sum : sum + s.pagesRead),
        0
      ),
      sessionCount: scoped.length,
    };
  }, [reportType, customDays, sessions, pctBookIds]);

  const unlockedCount = achievements.filter((a) => Boolean(a.unlockedAt)).length;
  const fannedCovers = books.slice(0, 3);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.topBar,
          {
            borderBottomColor: colors.border,
            paddingTop: Math.max(14, insets.top + 8),
          },
        ]}
      >
        <Text style={[styles.screenTitle, { color: colors.text }]}>ASSISTANT</Text>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.body,
          { paddingBottom: Math.max(114, insets.bottom + 94) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Bookly Greeting + Owl Mascot */}
        <View style={styles.greetingRow}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={[styles.greetingTitle, { color: colors.text }]}>
              Such a lovely day today, {profile?.displayName || 'Reader'}
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
              Ready to add a few more pages to your reading journey?
            </Text>
          </View>
          <View style={[styles.mascotCircle, { backgroundColor: colors.primary }]}>
            <MaterialCommunityIcons name="owl" size={32} color="#FFF" />
          </View>
        </View>

        {/* Level & XP Bar */}
        <View style={[styles.levelCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.levelTop}>
            <View>
              <Text style={{ color: colors.text, fontSize: 16, fontWeight: '800' }}>
                Level {levelInfo.level} • {levelInfo.title}
              </Text>
              <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                {levelInfo.currentLevelXp} / {levelInfo.nextLevelXp} XP to Level {levelInfo.level + 1}
              </Text>
            </View>
            <View style={[styles.diamondBadge, { backgroundColor: colors.cardMuted }]}>
              <MaterialCommunityIcons name="diamond-stone" size={15} color={colors.primary} />
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>
                {profile?.diamonds ?? 0}
              </Text>
            </View>
          </View>

          <View style={[styles.xpTrack, { backgroundColor: colors.cardMuted }]}>
            <View
              style={[
                styles.xpFill,
                {
                  width: `${Math.max(4, Math.round(levelInfo.progressFraction * 100))}%`,
                  backgroundColor: colors.primary,
                },
              ]}
            />
          </View>
        </View>

        {/* Suggestions Tall Horizontal Cards */}
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>SUGGESTIONS</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
          {suggestions.map((sug, i) => (
            <TouchableOpacity
              key={i}
              onPress={sug.action}
              style={[
                styles.sugCard,
                { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
              ]}
            >
              <View style={[styles.sugIconWrap, { backgroundColor: `${sug.tint}22` }]}>
                <MaterialCommunityIcons name={sug.icon as any} size={26} color={sug.tint} />
              </View>
              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 15, marginTop: 8 }}>
                {sug.title}
              </Text>
              <Text numberOfLines={4} style={{ color: colors.textSecondary, fontSize: 12, lineHeight: 18 }}>
                {sug.subtitle}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Yearly Wrap-Up Fanned Card */}
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>YEARLY WRAP-UP</Text>
        <View style={[styles.wrapBanner, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.fannedRow}>
            {fannedCovers.length > 0 ? (
              fannedCovers.map((b, idx) => (
                <View
                  key={b.localId}
                  style={{
                    transform: [
                      { rotate: idx === 0 ? '-10deg' : idx === 2 ? '10deg' : '0deg' },
                      { translateY: idx === 1 ? -6 : 0 },
                    ],
                    marginHorizontal: -6,
                  }}
                >
                  <BookCover book={b} width={48} height={70} borderRadius={6} />
                </View>
              ))
            ) : (
              <Ionicons name="sparkles" size={38} color={colors.accent} />
            )}
          </View>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 15 }}>
              {new Date().getFullYear()} Wrap-Up: See Your Year in Books!
            </Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity
                onPress={() => setWrapOpen('YEAR')}
                style={[styles.wrapActionBtn, { backgroundColor: colors.primary }]}
              >
                <Text style={{ color: '#FFF', fontWeight: '700', fontSize: 12 }}>Yearly</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setWrapOpen('MONTH')}
                style={[styles.wrapActionBtn, { backgroundColor: colors.accent }]}
              >
                <Text style={{ color: '#FFF', fontWeight: '700', fontSize: 12 }}>Monthly</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Reports Card */}
        <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>REPORTS</Text>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15 }}>
            Detailed Reading Reports
          </Text>
          <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
            Inspect pages, time read, and session trends for any time window.
          </Text>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
            <TouchableOpacity
              onPress={() => setReportType('WEEKLY')}
              style={[styles.wrapActionBtn, { backgroundColor: colors.primary }]}
            >
              <Text style={{ color: '#FFF', fontWeight: '700', fontSize: 12 }}>Check it out</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setReportType('CUSTOM')}
              style={[
                styles.wrapActionBtn,
                { backgroundColor: colors.surfaceElevated, borderWidth: 1, borderColor: colors.border },
              ]}
            >
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>Custom</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Word of the Day */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={{ color: colors.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1 }}>
            WORD OF THE DAY
          </Text>
          <Text style={{ color: colors.text, fontSize: 20, fontWeight: '800', marginTop: 2 }}>
            {wordOfDay.word}{' '}
            <Text style={{ color: colors.textMuted, fontSize: 13, fontWeight: '400' }}>
              {wordOfDay.partOfSpeech} {wordOfDay.phonetic}
            </Text>
          </Text>
          <Text style={{ color: colors.textSecondary, fontSize: 14, lineHeight: 20 }}>
            {wordOfDay.definition}
          </Text>
        </View>

        {/* Achievements */}
        <View style={styles.achiHeader}>
          <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>ACHIEVEMENTS</Text>
          <Text style={{ color: colors.textSecondary, fontSize: 13, fontWeight: '600' }}>
            {unlockedCount} / {achievements.length} unlocked
          </Text>
        </View>

        <View style={styles.achiGrid}>
          {achievements.map((a) => {
            const unlocked = Boolean(a.unlockedAt);
            return (
              <View
                key={a.id}
                style={[
                  styles.achiCard,
                  {
                    backgroundColor: unlocked ? colors.surfaceElevated : colors.achievementLocked,
                    borderColor: unlocked ? colors.success : colors.border,
                    opacity: unlocked ? 1 : 0.72,
                  },
                ]}
              >
                <MaterialCommunityIcons
                  name={a.icon as any}
                  size={26}
                  color={unlocked ? colors.success : colors.textMuted}
                />
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13, textAlign: 'center' }}>
                  {a.title}
                </Text>
                <Text style={{ color: colors.textSecondary, fontSize: 11, textAlign: 'center' }}>
                  {a.description}
                </Text>
                <Text style={{ color: unlocked ? colors.success : colors.primary, fontSize: 11, fontWeight: '700' }}>
                  {unlocked ? 'UNLOCKED' : `+${a.xpReward} XP • +${a.diamondReward} 💎`}
                </Text>
              </View>
            );
          })}
        </View>
      </ScrollView>

      {/* Wrap-Up Modal */}
      <Modal
        visible={wrapOpen !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setWrapOpen(null)}
      >
        <View style={styles.backdrop}>
          <View style={[styles.wrapModal, { backgroundColor: colors.surfaceElevated }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ color: colors.text, fontSize: 20, fontWeight: '800' }}>
                {wrapData?.label}
              </Text>
              <TouchableOpacity onPress={() => setWrapOpen(null)}>
                <Ionicons name="close" size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            {wrapData && (
              <View style={{ gap: 10, marginTop: 14 }}>
                {[
                  ['Books Finished', String(wrapData.finishedCount)],
                  ['Pages Read', String(wrapData.totalPages)],
                  ['Total Reading Time', formatReadableDuration(wrapData.totalMs)],
                  ['Sessions Completed', String(wrapData.sessionCount)],
                  ['Longest Session', formatReadableDuration(wrapData.longestMs)],
                ].map(([label, val]) => (
                  <View
                    key={label}
                    style={[styles.wrapStatRow, { backgroundColor: colors.surface }]}
                  >
                    <Text style={{ color: colors.textSecondary, fontSize: 14 }}>{label}</Text>
                    <Text style={{ color: colors.primary, fontSize: 16, fontWeight: '800' }}>
                      {val}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        </View>
      </Modal>

      {/* Report Modal */}
      <Modal
        visible={reportType !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setReportType(null)}
      >
        <View style={styles.backdrop}>
          <View style={[styles.wrapModal, { backgroundColor: colors.surfaceElevated }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ color: colors.text, fontSize: 18, fontWeight: '800' }}>
                {reportData?.title}
              </Text>
              <TouchableOpacity onPress={() => setReportType(null)}>
                <Ionicons name="close" size={22} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            {reportType === 'CUSTOM' && (
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                {[7, 14, 30, 90].map((d) => (
                  <TouchableOpacity
                    key={d}
                    onPress={() => setCustomDays(d)}
                    style={[
                      styles.wrapActionBtn,
                      {
                        backgroundColor: customDays === d ? colors.primary : colors.surface,
                      },
                    ]}
                  >
                    <Text style={{ color: customDays === d ? '#FFF' : colors.text, fontWeight: '700', fontSize: 12 }}>
                      {d}d
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
            {reportData && (
              <View style={{ gap: 10, marginTop: 12 }}>
                <Text style={{ color: colors.textMuted, fontSize: 12 }}>{reportData.range}</Text>
                {[
                  ['Time Read', formatReadableDuration(reportData.totalMs)],
                  ['Pages Read', String(reportData.totalPages)],
                  ['Sessions', String(reportData.sessionCount)],
                ].map(([l, v]) => (
                  <View key={l} style={[styles.wrapStatRow, { backgroundColor: colors.surface }]}>
                    <Text style={{ color: colors.textSecondary }}>{l}</Text>
                    <Text style={{ color: colors.primary, fontWeight: '800' }}>{v}</Text>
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
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    alignItems: 'center',
  },
  screenTitle: { fontSize: 15, fontWeight: '800', letterSpacing: 1.4 },
  body: { padding: 16, gap: 14 },
  greetingRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  greetingTitle: { fontSize: 19, fontWeight: '800', lineHeight: 25 },
  mascotCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  levelTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  diamondBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
  },
  xpTrack: { height: 8, borderRadius: 4, overflow: 'hidden' },
  xpFill: { height: '100%', borderRadius: 4 },
  sectionLabel: { fontSize: 11.5, fontWeight: '800', letterSpacing: 0.9, marginTop: 4 },
  sugCard: {
    width: 205,
    minHeight: 168,
    borderRadius: 18,
    borderWidth: 1,
    padding: 15,
    gap: 6,
  },
  sugIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wrapBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: 18,
    borderWidth: 1,
    padding: 16,
  },
  fannedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  wrapActionBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 15,
    gap: 6,
  },
  achiHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  achiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  achiCard: {
    width: '48%',
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    alignItems: 'center',
    gap: 5,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.58)',
    justifyContent: 'center',
    padding: 20,
  },
  wrapModal: { borderRadius: 22, padding: 20 },
  wrapStatRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
    borderRadius: 12,
  },
});
