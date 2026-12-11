// Lists completed washes and links to the resident reliability score.
import { GlassSurface } from "../components/GlassSurface";
import { SegmentedGlassFrameTint } from "../components/GlassFrameTint";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { AppShell } from "../components/AppShell";
import { usePageLayout } from "../components/PageColumns";
import { GlassCard } from "../components/GlassCard";
import { useLaundry } from "../context/LaundryContext";
import { theme } from "../theme";
import { HistoryRow } from "../components/laundry/HistoryRow";
export function HistoryScreen({ navigation }) {
  const { t, language, appState, nowMs, scoreSummary } = useLaundry();

  const { wide, statusPanelStyle } = usePageLayout();
  const frameStyle = [styles.recordsFrame, statusPanelStyle];
  const sessions = [...(appState.sessions || [])].sort(
    (a, b) => (b.finishedAt || 0) - (a.finishedAt || 0)
  );
  const today = new Date(nowMs);
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1).getTime();
  const nextMonth = new Date(today.getFullYear(), today.getMonth() + 1, 1).getTime();
  const completedThisMonth = sessions.filter(
    (session) => Number.isFinite(session.confirmedAt)
      && session.confirmedAt >= monthStart && session.confirmedAt < nextMonth
  );
  const totalMinutes = completedThisMonth.reduce(
    (sum, session) => sum + (Number.isFinite(session.durationMinutes) ? session.durationMinutes : 0),
    0
  );

  const latestLedger =
    scoreSummary.ledger.length > 0
      ? scoreSummary.ledger[scoreSummary.ledger.length - 1]
      : null;
  const scoreHintText = latestLedger
    ? latestLedger.reason === "onTime"
      ? t.history.scoreDeltaOnTime
      : t.history.scoreDeltaOverdue
    : t.history.scoreDeltaOpening;

  const listHeader = (
    <>
      <Pressable onPress={() => navigation.navigate("ScoreDetails")}>
        <GlassCard variant="light" frameId="history-summary" frameLabel={t.history.overviewLabel} style={styles.summaryCard}>
          <View style={styles.summaryColumns}>
            <View style={styles.scoreCol}>
              <View style={styles.scoreHeaderRow}>
                <Text style={styles.summaryLabel}>⛨ {t.history.scoreLabel}</Text>
                <Text style={styles.chevron}>›</Text>
              </View>
              <View style={styles.scoreNumRow}>
                <Text style={styles.scoreBig}>{scoreSummary.score}</Text>
                <Text style={styles.scoreMax}>/ 100</Text>
              </View>
              <Text
                style={[
                  styles.scoreDeltaText,
                  latestLedger?.reason === "overdue" && styles.scoreDeltaNeg,
                ]}
              >
                {scoreHintText}
              </Text>
            </View>

            <View style={styles.summarySep} />

            <View style={styles.overviewCol}>
              <Text style={styles.overviewTitle}>{t.history.overviewLabel}</Text>
              <View style={styles.overviewRow}>
                <Text style={styles.overviewKey}>{t.history.washesLabel}</Text>
                <Text style={styles.overviewVal}>{completedThisMonth.length}</Text>
              </View>
              <View style={styles.overviewRow}>
                <Text style={styles.overviewKey}>{t.history.washTimeLabel}</Text>
                <Text style={styles.overviewVal}>
                  {totalMinutes} {t.my.minLabel}
                </Text>
              </View>
            </View>
          </View>
        </GlassCard>
      </Pressable>

      <View style={[frameStyle, styles.sectionHeader]}>
        <SegmentedGlassFrameTint id="history-list" edge="top" label={t.history.recordsHeading} />
        <Text accessibilityRole="header" style={styles.sectionTitle}>{t.history.recordsHeading}</Text>
        <Text style={styles.recordCount}>
          {sessions.length === 1
            ? t.history.recordCountOne
            : `${sessions.length} ${t.history.recordCount}`}
        </Text>
      </View>
    </>
  );

  const listFooter = (
    <Pressable
      onPress={() => navigation.navigate("ScoreDetails")}
      style={styles.ctaButton}
    >
      <GlassSurface variant="button" radius={theme.radius.button} frameId="history-score-link" frameLabel={t.history.viewScoreBtn} />
      <Text style={styles.ctaText}>{t.history.viewScoreBtn}</Text>
      <Text style={styles.ctaArrow}>→</Text>
    </Pressable>
  );

  return (
    <AppShell
      privatePage
      title={t.history.title}
      locationText={t.locationRoom}
      list={{
        data: sessions,
        keyExtractor: (item) => item.id,
        ListFooterComponent: listFooter,
        ListEmptyComponent: (
          <View style={[frameStyle, styles.recordCell, styles.recordsEnd]}>
            <SegmentedGlassFrameTint id="history-list" edge="bottom" />
            <GlassCard variant="dark" frameId="history-empty" frameLabel={t.history.emptyTitle} style={[styles.innerCard, styles.emptyCard]}>
              <Text style={styles.emptyTitle}>{t.history.emptyTitle}</Text>
              <Text style={styles.emptySub}>{t.history.emptySub}</Text>
            </GlassCard>
          </View>
        ),
        renderItem: ({ item, index }) => (
          <View style={[frameStyle, styles.recordCell, index === sessions.length - 1 && styles.recordsEnd]}>
            <SegmentedGlassFrameTint id="history-list" edge={index === sessions.length - 1 ? "bottom" : "middle"} />
            <HistoryRow item={item} language={language} t={t} nowMs={nowMs} wide={wide} />
          </View>
        ),
      }}
    >
      {listHeader}
    </AppShell>
  );
}

const styles = StyleSheet.create({
  summaryCard: {
    paddingVertical: 16,
    paddingHorizontal: 18,
  },
  summaryColumns: {
    flexDirection: "row",
    alignItems: "stretch",
  },
  scoreCol: {
    flex: 1,
    paddingRight: 10,
  },
  scoreHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  summaryLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: theme.colors.ink,
  },
  chevron: {
    fontSize: 18,
    fontWeight: "700",
    color: theme.colors.inkMuted,
  },
  scoreNumRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 5,
    marginTop: 6,
  },
  scoreBig: {
    fontSize: 38,
    fontWeight: "800",
    color: theme.colors.inkStrong,
    lineHeight: 42,
  },
  scoreMax: {
    fontSize: 15,
    fontWeight: "600",
    color: theme.colors.inkMuted,
  },
  scoreDeltaText: {
    fontSize: 12,
    fontWeight: "700",
    color: theme.colors.badgeOnTimeText,
    marginTop: 4,
  },
  scoreDeltaNeg: {
    color: theme.colors.badgeOverdueText,
  },
  summarySep: {
    width: 1,
    backgroundColor: theme.colors.dividerLight,
    marginHorizontal: 10,
  },
  overviewCol: {
    flex: 1.05,
    justifyContent: "space-between",
    paddingLeft: 4,
  },
  overviewTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: theme.colors.ink,
    marginBottom: 8,
  },
  overviewRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  overviewKey: {
    flexShrink: 1,
    marginRight: 4,
    fontSize: 12.5,
    color: theme.colors.inkMuted,
  },
  overviewVal: {
    fontSize: 14,
    fontWeight: "700",
    color: theme.colors.inkStrong,
  },
  recordsFrame: {
    borderLeftWidth: 1, borderRightWidth: 1, borderColor: "#000000",
  },
  recordCell: { paddingHorizontal: 8, paddingBottom: 8 },
  recordsEnd: {
    borderBottomWidth: 1,
    borderBottomLeftRadius: theme.radius.card, borderBottomRightRadius: theme.radius.card,
  },
  innerCard: { backgroundColor: "transparent", borderRadius: theme.radius.card - 9, shadowOpacity: 0, elevation: 0 },
  sectionHeader: {
    borderTopWidth: 1,
    borderTopLeftRadius: theme.radius.card, borderTopRightRadius: theme.radius.card,
    paddingHorizontal: 14,
    paddingTop: 13, paddingBottom: 10,
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    marginTop: 20,
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: "700",
    color: theme.colors.panelText,
    ...Platform.select({
      web: { textShadow: "0 -0.6px 0 rgba(247, 252, 255, .72), 0 1px 1.3px rgba(166, 185, 199, .52)" },
      default: {
        textShadowColor: "rgba(166, 185, 199, .64)",
        textShadowOffset: { width: 0, height: 1 },
        textShadowRadius: 1.25,
      },
    }),
  },
  recordCount: {
    fontSize: 12.5,
    color: theme.colors.panelMuted,
  },
  emptyCard: {
    paddingVertical: 24,
    alignItems: "center",
    gap: 6,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: theme.colors.panelText,
  },
  emptySub: {
    fontSize: 13,
    color: theme.colors.panelMuted,
    textAlign: "center",
  },
  ctaButton: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderRadius: theme.radius.button,
    borderWidth: 1,
    borderColor: "transparent",
  },
  ctaText: {
    flexShrink: 1,
    fontSize: 16,
    fontWeight: "700",
    color: theme.colors.inkStrong,
  },
  ctaArrow: {
    fontSize: 18,
    fontWeight: "700",
    color: theme.colors.inkStrong,
  },
});
