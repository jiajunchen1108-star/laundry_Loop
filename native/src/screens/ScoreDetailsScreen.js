// Explains the current reliability score and its changes over time.
import { GlassSurface } from "../components/GlassSurface";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { AppShell } from "../components/AppShell";
import { PageColumns } from "../components/PageColumns";
import { GlassCard } from "../components/GlassCard";
import { useLaundry } from "../context/LaundryContext";
import { formatMonthDayTime } from "../i18n";
import { pickupScorePolicy } from "../logic/pickupScore";
import { theme } from "../theme";

export function ScoreDetailsScreen({ navigation }) {
  const { t, language, scoreSummary } = useLaundry();

  const entriesNewestFirst = [...scoreSummary.ledger].reverse();
  const totalEntries = entriesNewestFirst.length + 1;

  return (
    <AppShell
      privatePage
      title={t.score.title}
      locationText={t.locationRoom}
    >
      <PageColumns
        primary={
          <GlassCard variant="light" frameId="score-current" frameLabel={t.score.currentScore} style={styles.heroCard}>
            <View style={styles.topRow}>
              <Text style={styles.cardLabel}>{t.score.currentScore}</Text>
              <Text style={styles.rangeHint}>{t.score.rangeHint}</Text>
            </View>

            <View style={styles.scoreNumRow}>
              <Text style={styles.scoreBig}>{scoreSummary.score}</Text>
              <Text style={styles.scoreMax}>/ 100</Text>
            </View>

            <View style={styles.meterTrack}>
              <View
                style={[
                  styles.meterFill,
                  { width: `${Math.max(4, Math.min(100, scoreSummary.score))}%` },
                ]}
              />
            </View>
          </GlassCard>
        }
      >
        <GlassCard variant="dark" frameId="score-activity" frameLabel={t.score.activityTitle} style={styles.activityCard}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>{t.score.activityTitle}</Text>
            <Text style={styles.entriesCount}>
              {totalEntries} {t.score.entriesUnit}
            </Text>
          </View>

          {entriesNewestFirst.map((item) => {
            const isPositive = item.delta >= 0;
            const deltaText =
              item.delta > 0 ? `+${item.delta}` : String(item.delta);
            const washerLabel =
              language === "zh"
                ? `${item.washerId} ${t.history.washerName}`
                : `${t.history.washerName} ${item.washerId}`;

            return (
              <View key={item.id} style={styles.activityRow}>
                <View style={styles.activityLeft}>
                  <Text style={styles.activityTitle}>
                    {item.reason === "onTime"
                      ? t.score.onTimeTitle
                      : t.score.overdueTitle}
                  </Text>
                  <Text style={styles.activityMeta}>
                    {formatMonthDayTime(item.at, language)} · {washerLabel}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.activityDelta,
                    !isPositive && styles.activityDeltaNeg,
                  ]}
                >
                  {deltaText}
                </Text>
              </View>
            );
          })}

          <View style={styles.openingRow}>
            <Text style={styles.openingLabel}>{t.score.openingBalance}</Text>
            <Text style={styles.openingVal}>{pickupScorePolicy.startingScore}</Text>
          </View>
        </GlassCard>

        
        <GlassCard variant="dark" frameId="score-rules" frameLabel={t.score.rulesTitle} style={styles.rulesSection}>
          <Text style={styles.sectionTitle}>{t.score.rulesTitle}</Text>
          <View style={styles.ruleLine}>
            <Text style={styles.ruleLabel}>{t.score.rule1Label}</Text>
            <Text style={styles.rulePlus}>+{pickupScorePolicy.onTime}</Text>
          </View>
          <View style={styles.ruleLine}>
            <Text style={styles.ruleLabel}>{t.score.rule2Label}</Text>
            <Text style={styles.ruleMinus}>{pickupScorePolicy.overdue}</Text>
          </View>
          <Text style={styles.ruleNote}>
            {t.score.ruleNote1}
            {"\n"}
            {t.score.ruleNote2}
          </Text>
        </GlassCard>

        <Pressable onPress={() => navigation.popTo("HistoryMain")} style={styles.ctaButton}>
          <GlassSurface variant="button" radius={theme.radius.button} frameId="score-history-link" frameLabel={t.score.backBtn} />
          <Text style={styles.ctaText}>{t.score.backBtn}</Text>
          <Text style={styles.ctaArrow}>→</Text>
        </Pressable>
      </PageColumns>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    paddingVertical: 18,
    paddingHorizontal: 18,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardLabel: {
    fontSize: 13.5,
    fontWeight: "700",
    color: theme.colors.ink,
  },
  rangeHint: {
    fontSize: 12.5,
    color: theme.colors.inkMuted,
  },
  scoreNumRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 6,
    marginTop: 8,
    marginBottom: 14,
  },
  scoreBig: {
    fontSize: 44,
    fontWeight: "800",
    color: theme.colors.inkStrong,
    lineHeight: 48,
  },
  scoreMax: {
    fontSize: 17,
    fontWeight: "600",
    color: theme.colors.inkMuted,
  },
  meterTrack: {
    height: 5,
    borderRadius: 99,
    backgroundColor: theme.colors.progressTrack,
    overflow: "hidden",
  },
  meterFill: {
    height: "100%",
    borderRadius: 99,
    backgroundColor: theme.colors.brand,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    marginTop: 8,
    marginBottom: 4,
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: "700",
    color: theme.colors.panelText,
    marginBottom: 6,
  },
  entriesCount: {
    fontSize: 12.5,
    color: theme.colors.panelMuted,
  },
  activityCard: {
    paddingVertical: 8,
    paddingHorizontal: 18,
  },
  activityRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.panelDivider,
  },
  activityLeft: {
    flex: 1,
    gap: 3,
  },
  activityTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: theme.colors.panelText,
  },
  activityMeta: {
    fontSize: 12.5,
    color: theme.colors.panelMuted,
  },
  activityDelta: {
    fontSize: 22,
    fontWeight: "800",
    color: theme.colors.panelPositive,
    fontVariant: ["tabular-nums"],
  },
  activityDeltaNeg: {
    color: theme.colors.panelNegative,
  },
  openingRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 13,
  },
  openingLabel: {
    fontSize: 15,
    color: theme.colors.panelMuted,
  },
  openingVal: {
    fontSize: 18,
    fontWeight: "700",
    color: theme.colors.panelText,
    fontVariant: ["tabular-nums"],
  },
  rulesSection: {
    marginTop: 20,
    gap: 10,
  },
  ruleLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.panelDivider,
  },
  ruleLabel: {
    flex: 1,
    marginRight: 12,
    fontSize: 14,
    color: theme.colors.panelMuted,
  },
  rulePlus: {
    fontSize: 16,
    fontWeight: "700",
    color: theme.colors.panelPositive,
  },
  ruleMinus: {
    fontSize: 16,
    fontWeight: "700",
    color: theme.colors.panelNegative,
  },
  ruleNote: {
    fontSize: 12.5,
    lineHeight: 19,
    color: theme.colors.panelMuted,
    marginTop: 2,
  },
  ctaButton: {
    marginTop: 18,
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
