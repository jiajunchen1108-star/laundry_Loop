// Summarizes the result of collecting a wash.
import { StyleSheet, Text, View } from "react-native";
import { LaundryArtwork } from "../LaundryArtwork";
import { PageColumns, usePageLayout } from "../PageColumns";
import { GlassCard } from "../GlassCard";
import { StatusBadge } from "../StatusBadge";
import { WasherTimeline } from "../WasherTimeline";
import { useLaundry } from "../../context/LaundryContext";
import { formatClockHHmm } from "../../data/mock";
import { evaluateSessionOutcome } from "../../logic/pickupScore";
import { theme } from "../../theme";
import { laundryCardStyles } from "./laundryCardStyles";
export function PickupReceipt({ session: lastCompletedSession }) {
  const { t, language, nowMs, residentMode, openResidentDialog } = useLaundry();
  const { wide } = usePageLayout();
  const outcome = evaluateSessionOutcome(lastCompletedSession, nowMs);
  const isOnTime = outcome.status !== "overdue";
  const pickupMinutes = Math.max(
    1,
    Math.round((lastCompletedSession.confirmedAt - lastCompletedSession.finishedAt) / 60000)
  );
  const cycleLabel = t.cycles[lastCompletedSession.cycleKey] || t.cycles.standard;

  const timelineSteps = [
    {
      label: t.my.stepStarted,
      timeText: formatClockHHmm(lastCompletedSession.startedAt),
      mode: "done",
    },
    {
      label: t.my.stepFinished,
      timeText: formatClockHHmm(lastCompletedSession.finishedAt),
      mode: "done",
    },
    {
      label: t.my.stepPickedUp,
      timeText: formatClockHHmm(lastCompletedSession.confirmedAt),
      mode: "done",
    },
  ];

  return (
    <PageColumns
      primary={
        <GlassCard variant="light" frameId={"my-receipt-" + lastCompletedSession.id} frameLabel={t.my.pickedTitle}
          style={styles.heroCard}>
          <View style={styles.heroMain}>
            <View style={styles.heroLeft}>
              <Text style={styles.washerTag}>
                {t.my.washerPrefix} / {lastCompletedSession.washerId}
              </Text>
              <Text style={styles.heroStatusTitle}>{t.status.PickedUp}</Text>
              <StatusBadge
                color={theme.colors.dotAvailable}
                label={`${formatClockHHmm(lastCompletedSession.confirmedAt)} · ${t.my.confirmedAt}`}
              />
              <Text style={styles.heroSub}>
                {language === "zh"
                  ? `${lastCompletedSession.washerId} 号机${t.my.washerAvailableAgain}`
                  : `Washer ${lastCompletedSession.washerId} ${t.my.washerAvailableAgain}`}
              </Text>
            </View>
            <LaundryArtwork
              washerId={lastCompletedSession.washerId}
              language={language}
              style={[styles.washerArtwork, wide && styles.washerArtworkWide]}
            />
          </View>

          <View style={styles.heroFooter}>
            <View style={styles.footerPair}>
              <Text style={styles.footerLabel}>{t.my.cycleLabel}</Text>
              <Text style={styles.footerVal}>{cycleLabel}</Text>
            </View>
            <View style={styles.footerDivider} />
            <View style={styles.footerPair}>
              <Text style={styles.footerLabel}>{t.my.durationLabel}</Text>
              <Text style={styles.footerVal}>
                {lastCompletedSession.durationMinutes} {t.my.minLabel}
              </Text>
            </View>
          </View>
        </GlassCard>
      }
    >
      <GlassCard variant="dark" frameId={"my-result-" + lastCompletedSession.id} frameLabel={t.my.pickupResultLabel}
        style={styles.middleCard}>
        <View style={styles.resultTop}>
          <View
            style={[
              styles.resultBadge,
              {
                backgroundColor: isOnTime
                  ? theme.colors.dotAvailable
                  : theme.colors.dotOverdue,
              },
            ]}
          >
            <Text style={styles.resultBadgeMark}>{isOnTime ? "✓" : "!"}</Text>
          </View>
          <Text style={styles.middleLabel}>{t.my.pickupResultLabel}</Text>
        </View>

        <View style={styles.resultColumns}>
          <View style={styles.resultLeftCol}>
            <Text style={styles.resultBig}>
              {isOnTime ? t.my.onTimeResult : t.my.lateResult}
            </Text>
            <Text style={styles.resultHint}>{t.my.savedToHistory}</Text>
          </View>
          <View style={styles.resultSep} />
          <View style={styles.resultRightCol}>
            <Text style={styles.resultMetric}>
              {pickupMinutes} {t.my.minLabel}
            </Text>
            <Text style={styles.resultHint}>{t.my.timeToPickupLabel}</Text>
          </View>
        </View>
      </GlassCard>

      <WasherTimeline title={t.my.timelineTitle} steps={timelineSteps}
        frameId={"my-receipt-timeline-" + lastCompletedSession.id} frameLabel={t.my.timelineTitle} />

    </PageColumns>
  );
}

const styles = { ...laundryCardStyles, ...StyleSheet.create({
  resultTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 12,
  },
  resultBadge: {
    width: 20,
    height: 20,
    borderRadius: 99,
    alignItems: "center",
    justifyContent: "center",
  },
  resultBadgeMark: {
    fontSize: 12,
    fontWeight: "800",
    color: theme.colors.white,
  },
  resultColumns: {
    flexDirection: "row",
    alignItems: "center",
  },
  resultLeftCol: {
    flex: 1.25,
    gap: 4,
  },
  resultRightCol: {
    flex: 0.9,
    gap: 4,
  },
  resultSep: {
    width: 1,
    height: 48,
    backgroundColor: theme.colors.panelDivider,
    marginHorizontal: 14,
  },
  resultBig: {
    fontSize: 24,
    fontWeight: "800",
    color: theme.colors.panelText,
  },
  resultMetric: {
    fontSize: 24,
    fontWeight: "800",
    color: theme.colors.panelText,
  },
  resultHint: {
    fontSize: 12.5,
    color: theme.colors.panelMuted,
  },
}) };
