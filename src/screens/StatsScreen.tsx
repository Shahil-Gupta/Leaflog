import React, { useMemo, useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Svg, { Circle, Path, Rect, Text as SvgText } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useAppData } from '../context/AppDataContext';
import { useTheme } from '../theme/ThemeContext';
import { calculateReadingSpeedPagesPerHour } from '../services/gamification';
import { addDaysToDayStartMs, formatReadableDuration, toYMD } from '../utils/ids';
import { ReadingSession } from '../types/models';

export function StatsScreen() {
  const navigation = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { books, sessions, collections } = useAppData();

  const [selectedColId, setSelectedColId] = useState<string>('ALL');
  const [colPickerOpen, setColPickerOpen] = useState(false);

  const [chartMetric, setChartMetric] = useState<'PAGES' | 'TIME'>('TIME');
  const [chartDays, setChartDays] = useState<7 | 30>(7);
  const [selectedChartIdx, setSelectedChartIdx] = useState<number | null>(null);

  const curYear = new Date().getFullYear();
  const [yearFilter, setYearFilter] = useState<'ALL' | number>('ALL');

  const [fullCalendarOpen, setFullCalendarOpen] = useState(false);
  const [calMonthOffset, setCalMonthOffset] = useState(0);
  const [selectedDayYmd, setSelectedDayYmd] = useState<string | null>(null);

  const filteredBookIds = useMemo(() => {
    if (selectedColId === 'ALL') return null;
    return new Set(
      books.filter((b) => b.collectionIds.includes(selectedColId)).map((b) => b.localId)
    );
  }, [books, selectedColId]);

  const scopedSessions = useMemo(() => {
    if (!filteredBookIds) return sessions;
    return sessions.filter((s) => filteredBookIds.has(s.bookId));
  }, [sessions, filteredBookIds]);

  const scopedBooks = useMemo(() => {
    if (!filteredBookIds) return books;
    return books.filter((b) => filteredBookIds.has(b.localId));
  }, [books, filteredBookIds]);

  const yearScopedSessions = useMemo(() => {
    if (yearFilter === 'ALL') return scopedSessions;
    return scopedSessions.filter((s) => new Date(s.startDate).getFullYear() === yearFilter);
  }, [scopedSessions, yearFilter]);

  const yearScopedBooks = useMemo(() => {
    if (yearFilter === 'ALL') return scopedBooks;
    return scopedBooks.filter((b) => {
      const refMs = b.finishedAt || b.lastSessionAt || b.createdAt;
      return new Date(refMs).getFullYear() === yearFilter;
    });
  }, [scopedBooks, yearFilter]);

  const bookMap = useMemo(() => new Map(books.map((b) => [b.localId, b])), [books]);
  const pctBookIds = useMemo(
    () => new Set(books.filter((b) => b.isPercentageMode).map((b) => b.localId)),
    [books]
  );

  // Bucket scoped sessions by YYYY-MM-DD once so strips, charts, and calendars stay O(1)
  const sessionsByYmd = useMemo(() => {
    const map = new Map<
      string,
      { totalMs: number; minutes: number; pages: number; items: ReadingSession[] }
    >();
    for (const s of scopedSessions) {
      const ymd = toYMD(s.startDate);
      const cur = map.get(ymd) || { totalMs: 0, minutes: 0, pages: 0, items: [] };
      cur.totalMs += s.readTimeMs;
      cur.minutes = Math.round(cur.totalMs / 60000);
      if (!pctBookIds.has(s.bookId)) {
        cur.pages += s.pagesRead;
      }
      cur.items.push(s);
      map.set(ymd, cur);
    }
    return map;
  }, [scopedSessions, pctBookIds]);

  // 7-day capsule strip (Bookly top Calendar card)
  const sevenDayStrip = useMemo(() => {
    const now = Date.now();
    const arr: Array<{ ymd: string; dayNum: number; weekday: string; mins: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const ms = addDaysToDayStartMs(now, -i);
      const ymd = toYMD(ms);
      const d = new Date(ms);
      const mins = sessionsByYmd.get(ymd)?.minutes ?? 0;
      arr.push({
        ymd,
        dayNum: d.getDate(),
        weekday: d.toLocaleDateString(undefined, { weekday: 'narrow' }),
        mins,
      });
    }
    const maxMins = Math.max(30, ...arr.map((a) => a.mins));
    return { arr, maxMins };
  }, [sessionsByYmd]);

  // Full calendar grid
  const calendarData = useMemo(() => {
    const base = new Date();
    const target = new Date(base.getFullYear(), base.getMonth() + calMonthOffset, 1);
    const year = target.getFullYear();
    const month = target.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const firstWeekday = new Date(year, month, 1).getDay();

    const cells: Array<{ day: number | null; ymd?: string; minutes: number }> = [];
    for (let i = 0; i < firstWeekday; i++) cells.push({ day: null, minutes: 0 });
    for (let d = 1; d <= daysInMonth; d++) {
      const ymd = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, ymd, minutes: sessionsByYmd.get(ymd)?.minutes ?? 0 });
    }

    const monthLabel = target.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    return { cells, monthLabel };
  }, [calMonthOffset, sessionsByYmd]);

  // Smooth Line + Dot chart data (7d or 30d)
  const chartData = useMemo(() => {
    const now = Date.now();
    const points: Array<{ label: string; fullDate: string; value: number }> = [];
    for (let i = chartDays - 1; i >= 0; i--) {
      const dayMs = addDaysToDayStartMs(now, -i);
      const ymd = toYMD(dayMs);
      const bucket = sessionsByYmd.get(ymd);
      const value = bucket
        ? chartMetric === 'PAGES'
          ? bucket.pages
          : bucket.minutes
        : 0;
      const d = new Date(dayMs);
      points.push({
        label:
          chartDays === 7
            ? d.toLocaleDateString(undefined, { weekday: 'narrow' })
            : String(d.getDate()),
        fullDate: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        value,
      });
    }
    const maxVal = Math.max(10, ...points.map((p) => p.value));
    const width = 300;
    const height = 110;
    const padX = 16;
    const padY = 14;
    const usableW = width - padX * 2;
    const usableH = height - padY * 2;

    const coords = points.map((pt, idx) => {
      const x = padX + (points.length === 1 ? usableW / 2 : (idx / (points.length - 1)) * usableW);
      const y = padY + usableH - (pt.value / maxVal) * usableH;
      return { ...pt, x, y };
    });

    // Smooth quadratic path
    let linePath = '';
    if (coords.length > 0) {
      linePath = `M ${coords[0].x} ${coords[0].y}`;
      for (let i = 1; i < coords.length; i++) {
        const prev = coords[i - 1];
        const curr = coords[i];
        const midX = (prev.x + curr.x) / 2;
        linePath += ` Q ${prev.x} ${prev.y}, ${midX} ${(prev.y + curr.y) / 2}`;
        if (i === coords.length - 1) {
          linePath += ` T ${curr.x} ${curr.y}`;
        }
      }
    }

    return { points: coords, maxVal, linePath };
  }, [sessionsByYmd, chartDays, chartMetric]);

  const totals = useMemo(() => {
    const totalMs = yearScopedSessions.reduce((s, x) => s + x.readTimeMs, 0);
    const totalPages = yearScopedSessions.reduce(
      (s, x) => (pctBookIds.has(x.bookId) ? s : s + x.pagesRead),
      0
    );
    const finishedCount = yearScopedBooks.filter((b) => b.status === 'FINISHED').length;
    const speed = calculateReadingSpeedPagesPerHour(yearScopedSessions, pctBookIds);

    const genreCount = new Map<string, number>();
    for (const b of yearScopedBooks) {
      for (const g of b.genres) {
        genreCount.set(g, (genreCount.get(g) || 0) + 1);
      }
    }
    const topGenre =
      Array.from(genreCount.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || '—';

    return { totalMs, totalPages, finishedCount, speed, topGenre };
  }, [yearScopedSessions, yearScopedBooks, pctBookIds]);

  const selectedDayDetails = selectedDayYmd ? sessionsByYmd.get(selectedDayYmd) : undefined;
  const selectedPoint =
    selectedChartIdx !== null && chartData.points[selectedChartIdx]
      ? chartData.points[selectedChartIdx]
      : null;
  const colLabel =
    selectedColId === 'ALL'
      ? 'All books'
      : collections.find((c) => c.localId === selectedColId)?.name || 'Collection';

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Bookly-style Top Bar */}
      <View
        style={[
          styles.topBar,
          {
            borderBottomColor: colors.border,
            paddingTop: Math.max(14, insets.top + 8),
          },
        ]}
      >
        <TouchableOpacity
          onPress={() => setColPickerOpen(true)}
          style={styles.headerSideBtn}
        >
          <Text numberOfLines={1} style={{ color: colors.primary, fontWeight: '700', fontSize: 13 }}>
            {colLabel} ▾
          </Text>
        </TouchableOpacity>
        <Text style={[styles.screenTitle, { color: colors.text }]}>STATS</Text>
        <TouchableOpacity
          onPress={() => navigation.navigate('Settings')}
          style={[styles.headerSideBtn, { alignItems: 'flex-end' }]}
        >
          <Ionicons name="settings-outline" size={21} color={colors.text} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.body,
          { paddingBottom: Math.max(114, insets.bottom + 94) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* 7-Day Calendar Capsule Strip */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.calHeader}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>Calendar</Text>
            <TouchableOpacity onPress={() => setFullCalendarOpen(true)}>
              <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 13 }}>See all</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.capsuleRow}>
            {sevenDayStrip.arr.map((day) => {
              const barH = day.mins > 0 ? Math.max(10, Math.round((day.mins / sevenDayStrip.maxMins) * 44)) : 6;
              return (
                <TouchableOpacity
                  key={day.ymd}
                  onPress={() => {
                    setSelectedDayYmd(day.ymd);
                    setFullCalendarOpen(true);
                  }}
                  style={styles.capsuleCol}
                >
                  <View style={[styles.capsuleTrack, { backgroundColor: colors.cardMuted }]}>
                    <View
                      style={[
                        styles.capsuleFill,
                        {
                          height: barH,
                          backgroundColor: day.mins > 0 ? colors.primary : 'transparent',
                        },
                      ]}
                    />
                  </View>
                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: 11 }}>
                    {day.dayNum}
                  </Text>
                  <Text style={{ color: colors.textMuted, fontSize: 10 }}>{day.weekday}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Overall Reading Stats Chart */}
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Overall reading stats</Text>

          {/* Bookly Metric Tabs */}
          <View style={[styles.underlineTabs, { borderBottomColor: colors.border }]}>
            {(['PAGES', 'TIME'] as const).map((m) => {
              const active = chartMetric === m;
              return (
                <TouchableOpacity
                  key={m}
                  onPress={() => {
                    setChartMetric(m);
                    setSelectedChartIdx(null);
                  }}
                  style={[
                    styles.underlineTab,
                    active && { borderBottomColor: colors.primary, borderBottomWidth: 2 },
                  ]}
                >
                  <Text
                    style={{
                      color: active ? colors.text : colors.textMuted,
                      fontWeight: '800',
                      fontSize: 12,
                      letterSpacing: 0.6,
                    }}
                  >
                    {m === 'PAGES' ? 'PAGES READ' : 'TIME READ'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.rangeRow}>
            {([7, 30] as const).map((d) => {
              const active = chartDays === d;
              return (
                <TouchableOpacity
                  key={d}
                  onPress={() => {
                    setChartDays(d);
                    setSelectedChartIdx(null);
                  }}
                  style={[
                    styles.rangePill,
                    {
                      backgroundColor: active ? colors.primary : colors.surfaceElevated,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text style={{ color: active ? '#FFF' : colors.textSecondary, fontSize: 11, fontWeight: '700' }}>
                    {d} DAYS
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Svg width="100%" height={138} viewBox="0 0 300 138">
            {chartData.linePath ? (
              <Path
                d={chartData.linePath}
                stroke={colors.primary}
                strokeWidth={2.5}
                fill="none"
              />
            ) : null}
            {chartData.points.map((pt, idx) => {
              const selected = selectedChartIdx === idx;
              const showLabel = chartDays === 7 || idx % 5 === 0;
              return (
                <React.Fragment key={idx}>
                  <Rect
                    x={pt.x - 10}
                    y={0}
                    width={20}
                    height={118}
                    fill="transparent"
                    onPress={() => setSelectedChartIdx(idx)}
                  />
                  <Circle
                    cx={pt.x}
                    cy={pt.y}
                    r={selected ? 5.5 : chartDays === 7 ? 4 : 2.5}
                    fill={selected ? colors.success : colors.primary}
                    onPress={() => setSelectedChartIdx(idx)}
                  />
                  {showLabel && (
                    <SvgText
                      x={pt.x}
                      y={130}
                      fill={colors.textMuted}
                      fontSize="9"
                      textAnchor="middle"
                    >
                      {pt.label}
                    </SvgText>
                  )}
                </React.Fragment>
              );
            })}
          </Svg>

          <Text style={{ color: colors.textSecondary, fontSize: 12, textAlign: 'center', fontWeight: '600' }}>
            {selectedPoint
              ? `${selectedPoint.fullDate}: ${selectedPoint.value} ${chartMetric === 'TIME' ? 'min' : 'pages'}`
              : 'Tap on a dot for more info'}
          </Text>
        </View>

        {/* Your Reading Progress + Year Selector */}
        <Text style={[styles.sectionHeading, { color: colors.text }]}>Your reading progress</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {(['ALL', curYear - 1, curYear] as Array<'ALL' | number>).map((y) => {
            const active = yearFilter === y;
            return (
              <TouchableOpacity
                key={String(y)}
                onPress={() => setYearFilter(y)}
                style={[
                  styles.yearPill,
                  {
                    backgroundColor: active ? colors.primary : colors.surface,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text style={{ color: active ? '#FFF' : colors.text, fontSize: 12, fontWeight: '700' }}>
                  {y === 'ALL' ? 'All' : String(y)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.summaryGrid}>
          {[
            ['Books Finished', String(totals.finishedCount), colors.success],
            ['Pages Read', String(totals.totalPages), colors.primary],
            ['Total Time', formatReadableDuration(totals.totalMs), colors.accent],
            ['Avg Speed', totals.speed > 0 ? `${totals.speed} p/h` : '—', colors.warning],
          ].map(([label, val, tint]) => (
            <View
              key={label}
              style={[styles.statTile, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <Text style={[styles.statVal, { color: tint }]}>{val}</Text>
              <Text style={{ color: colors.textSecondary, fontSize: 12 }}>{label}</Text>
            </View>
          ))}
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Library Insights</Text>
          <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
            Books Tracked: <Text style={{ color: colors.text, fontWeight: '700' }}>{yearScopedBooks.length}</Text>
          </Text>
          <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
            Top Genre: <Text style={{ color: colors.text, fontWeight: '700' }}>{totals.topGenre}</Text>
          </Text>
        </View>
      </ScrollView>

      {/* Collection Picker Modal */}
      <Modal
        visible={colPickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setColPickerOpen(false)}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setColPickerOpen(false)}
          style={styles.backdrop}
        >
          <View
            style={[
              styles.sheet,
              {
                backgroundColor: colors.surfaceElevated,
                paddingBottom: Math.max(28, insets.bottom + 18),
              },
            ]}
          >
            <Text style={[styles.cardTitle, { color: colors.text, marginBottom: 8 }]}>
              Filter Stats by Collection
            </Text>
            <TouchableOpacity
              onPress={() => {
                setSelectedColId('ALL');
                setColPickerOpen(false);
              }}
              style={styles.colOption}
            >
              <Text style={{ color: selectedColId === 'ALL' ? colors.primary : colors.text, fontWeight: '700' }}>
                All books
              </Text>
            </TouchableOpacity>
            {collections.map((c) => (
              <TouchableOpacity
                key={c.localId}
                onPress={() => {
                  setSelectedColId(c.localId);
                  setColPickerOpen(false);
                }}
                style={styles.colOption}
              >
                <Text style={{ color: selectedColId === c.localId ? colors.primary : colors.text, fontWeight: '600' }}>
                  {c.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Full Monthly Calendar Modal */}
      <Modal
        visible={fullCalendarOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setFullCalendarOpen(false)}
      >
        <View style={styles.backdrop}>
          <View
            style={[
              styles.sheet,
              {
                backgroundColor: colors.surfaceElevated,
                paddingBottom: Math.max(28, insets.bottom + 18),
              },
            ]}
          >
            <View style={styles.calHeader}>
              <TouchableOpacity onPress={() => setCalMonthOffset((m) => m - 1)}>
                <Ionicons name="chevron-back" size={20} color={colors.text} />
              </TouchableOpacity>
              <Text style={[styles.cardTitle, { color: colors.text }]}>
                {calendarData.monthLabel}
              </Text>
              <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                <TouchableOpacity onPress={() => setCalMonthOffset((m) => m + 1)}>
                  <Ionicons name="chevron-forward" size={20} color={colors.text} />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setFullCalendarOpen(false)}>
                  <Ionicons name="close" size={22} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.weekdayRow}>
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
                <Text key={i} style={[styles.weekdayText, { color: colors.textMuted }]}>
                  {d}
                </Text>
              ))}
            </View>

            <View style={styles.calGrid}>
              {calendarData.cells.map((cell, idx) => {
                if (!cell.day) return <View key={`e-${idx}`} style={styles.calCell} />;
                const selected = cell.ymd === selectedDayYmd;
                const intensity =
                  cell.minutes === 0
                    ? 'transparent'
                    : cell.minutes < 15
                      ? 'rgba(41,182,246,0.28)'
                      : cell.minutes < 45
                        ? 'rgba(41,182,246,0.62)'
                        : colors.primary;
                return (
                  <TouchableOpacity
                    key={cell.ymd}
                    onPress={() => cell.ymd && setSelectedDayYmd(cell.ymd)}
                    style={[
                      styles.calCell,
                      {
                        backgroundColor: intensity,
                        borderColor: selected ? colors.success : colors.border,
                        borderWidth: selected ? 2 : cell.minutes > 0 ? 0 : 0.5,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: cell.minutes >= 45 ? '#FFF' : colors.text,
                        fontSize: 12,
                        fontWeight: cell.minutes > 0 ? '700' : '400',
                      }}
                    >
                      {cell.day}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {selectedDayYmd && (
              <View style={{ marginTop: 10 }}>
                <Text style={{ color: colors.text, fontWeight: '700', marginBottom: 6 }}>
                  {selectedDayYmd}
                </Text>
                {!selectedDayDetails || selectedDayDetails.items.length === 0 ? (
                  <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                    No sessions logged on this date.
                  </Text>
                ) : (
                  <ScrollView style={{ maxHeight: 150 }}>
                    {selectedDayDetails.items.map((s) => {
                      const b = bookMap.get(s.bookId);
                      const isPct = Boolean(b?.isPercentageMode);
                      return (
                        <View key={s.localId} style={[styles.dayItem, { borderBottomColor: colors.border }]}>
                          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>
                            {b?.title || 'Book'}
                          </Text>
                          <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                            {formatReadableDuration(s.readTimeMs)} • +{s.pagesRead}
                            {isPct ? '%' : `p (p.${s.startPage}→${s.endPage})`}
                          </Text>
                        </View>
                      );
                    })}
                  </ScrollView>
                )}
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
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  headerSideBtn: { width: 92 },
  screenTitle: { fontSize: 15, fontWeight: '800', letterSpacing: 1.4 },
  body: { padding: 16, gap: 14 },
  card: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  cardTitle: { fontSize: 15, fontWeight: '700' },
  calHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  capsuleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', paddingTop: 6 },
  capsuleCol: { alignItems: 'center', gap: 4, flex: 1 },
  capsuleTrack: {
    width: 12,
    height: 48,
    borderRadius: 6,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  capsuleFill: {
    width: '100%',
    borderRadius: 6,
  },
  underlineTabs: { flexDirection: 'row', borderBottomWidth: 1 },
  underlineTab: { flex: 1, alignItems: 'center', paddingVertical: 8 },
  rangeRow: { flexDirection: 'row', gap: 8, justifyContent: 'flex-end' },
  rangePill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, borderWidth: 1 },
  sectionHeading: { fontSize: 16, fontWeight: '800', marginTop: 4 },
  yearPill: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 16, borderWidth: 1 },
  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statTile: {
    width: '48%',
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    gap: 2,
  },
  statVal: { fontSize: 20, fontWeight: '800' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.52)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, gap: 10 },
  colOption: { paddingVertical: 10 },
  weekdayRow: { flexDirection: 'row', justifyContent: 'space-around' },
  weekdayText: { width: '13%', textAlign: 'center', fontSize: 11, fontWeight: '700' },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  calCell: {
    width: '13.2%',
    aspectRatio: 1,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayItem: { paddingVertical: 8, borderBottomWidth: 1, gap: 2 },
});
