// Displays one completed wash and its pickup outcome.
import { StyleSheet, Text, View } from "react-native";
import { GlassCard } from "../GlassCard";
import { formatClockHHmm } from "../../data/mock";
import { formatMonthDayTime, formatRecordDate } from "../../i18n";
import { evaluateSessionOutcome } from "../../logic/pickupScore";
import { theme } from "../../theme";

export function HistoryRow({ item, language, t, nowMs, wide }) {
  const washerLabel = language === "zh" ? `${item.washerId} ${t.history.washerName}` : `${t.history.washerName} ${item.washerId}`;
  const outcome = evaluateSessionOutcome(item, nowMs);
  const cycleLabel = t.cycles[item.cycleKey] || t.cycles.standard;
  const tagText =
    outcome.status === "onTime"
      ? t.history.onTimeTag
      : outcome.status === "overdue"
        ? t.history.overdueTag
        : t.history.activeTag;
  const pickupDurationMin =
    Number.isFinite(item.confirmedAt)
      ? Math.max(1, Math.round((item.confirmedAt - item.finishedAt) / 60000))
      : null;

  return (
    <GlassCard variant="dark" frameId={"history-record-" + item.id}
      frameLabel={`${washerLabel} · ${formatMonthDayTime(item.startedAt ?? item.finishedAt, language)}`}
      style={[styles.innerCard, styles.recordCard, wide && styles.wideRecord]}>
      <View style={[styles.recordTop, wide && styles.wideRecordTop]}>
        <View style={wide ? styles.wideRecordTitle : styles.recordTitleWrap}>
          <Text style={styles.recordTitle}>
            {washerLabel}
          </Text>
          <Text style={styles.recordSubtitle}>
            {formatRecordDate(item.finishedAt, language)} · {cycleLabel} · {item.durationMinutes} {t.my.minLabel}
          </Text>
        </View>

        <View
          style={[
            styles.tagPill,
            outcome.status === "overdue" && styles.tagPillOverdue,
          ]}
        >
          <Text
            style={[
              styles.tagPillText,
              outcome.status === "overdue" && styles.tagPillTextOverdue,
            ]}
          >
            {outcome.status === "onTime" ? "✓  " : ""}
            {tagText}
          </Text>
        </View>
      </View>

      <View style={[styles.timesBlock, wide && styles.wideTimes]}>
        <View style={styles.timeLine}>
          <Text style={styles.timeKey}>{t.history.startedRow}</Text>
          <Text style={styles.timeVal}>{formatClockHHmm(item.startedAt)}</Text>
        </View>
        <View style={styles.timeLine}>
          <Text style={styles.timeKey}>{t.history.finishedRow}</Text>
          <Text style={styles.timeVal}>{formatClockHHmm(item.finishedAt)}</Text>
        </View>
        <View style={styles.timeLine}>
          <Text style={styles.timeKey}>{t.history.confirmedRow}</Text>
          <Text style={styles.timeVal}>
            {Number.isFinite(item.confirmedAt)
              ? formatClockHHmm(item.confirmedAt)
              : t.history.pendingConfirm}
          </Text>
        </View>
      </View>

      <View style={[styles.recordBottom, wide && styles.wideMetrics]}>
        <View>
          <Text style={styles.bottomKey}>{t.history.timeToPickup}</Text>
          <Text style={styles.bottomVal}>
            {pickupDurationMin !== null
              ? `${pickupDurationMin} ${t.my.minLabel}`
              : "—"}
          </Text>
        </View>
        <View style={!wide && styles.bottomRight}>
          <Text style={styles.bottomKey}>{t.history.pickupDeadline}</Text>
          <Text style={styles.bottomVal}>{formatClockHHmm(item.deadline)}</Text>
        </View>
      </View>
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  wideRecord: {
    flexDirection: "row",
    alignItems: "center",
    gap: 18,
  },
  wideRecordTop: {
    flex: 1,
    flexDirection: "column",
    marginBottom: 0,
  },
  wideRecordTitle: {
    gap: 3,
  },
  wideTimes: {
    flex: 1.25,
    borderBottomWidth: 0,
    paddingBottom: 0,
    borderLeftWidth: 1,
    borderColor: theme.colors.panelDivider,
    paddingLeft: 18,
  },
  wideMetrics: {
    flex: 0.8,
    flexDirection: "column",
    alignItems: "flex-start",
    marginTop: 0,
    gap: 8,
    borderLeftWidth: 1,
    borderColor: theme.colors.panelDivider,
    paddingLeft: 18,
  },
  innerCard: { backgroundColor: "transparent", borderRadius: theme.radius.card - 9, shadowOpacity: 0, elevation: 0 },
  recordCard: {
    paddingVertical: 16,
    paddingHorizontal: 18,
  },
  recordTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
    marginBottom: 14,
  },
  recordTitleWrap: {
    flex: 1,
    gap: 3,
  },
  recordTitle: {
    fontSize: 19,
    fontWeight: "800",
    color: theme.colors.panelText,
  },
  recordSubtitle: {
    fontSize: 13,
    color: theme.colors.panelMuted,
  },
  tagPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.panelBorder,
    backgroundColor: theme.colors.brandPale,
  },
  tagPillOverdue: {
    borderColor: theme.colors.badgeOverdueBorder,
    backgroundColor: theme.colors.badgeOverdueBg,
  },
  tagPillText: {
    fontSize: 12,
    fontWeight: "700",
    color: theme.colors.ink,
  },
  tagPillTextOverdue: {
    color: theme.colors.badgeOverdueText,
  },
  timesBlock: {
    gap: 8,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.panelDivider,
  },
  timeLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  timeKey: {
    flexShrink: 1,
    marginRight: 6,
    fontSize: 13.5,
    color: theme.colors.panelMuted,
  },
  timeVal: {
    flexShrink: 1,
    textAlign: "right",
    fontSize: 14.5,
    fontWeight: "600",
    color: theme.colors.panelText,
    fontVariant: ["tabular-nums"],
  },
  recordBottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    marginTop: 14,
  },
  bottomRight: {
    alignItems: "flex-end",
  },
  bottomKey: {
    fontSize: 12,
    color: theme.colors.panelMuted,
    marginBottom: 4,
  },
  bottomVal: {
    fontSize: 22,
    fontWeight: "800",
    color: theme.colors.panelText,
    fontVariant: ["tabular-nums"],
  },
});
