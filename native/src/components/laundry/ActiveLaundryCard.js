// Shows the current washer, its countdown and available actions.
import { useWallClock } from "../../hooks/useWallClock";
import { DrumSimulator } from "../DrumSimulator";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { LaundryArtwork } from "../LaundryArtwork";
import { PageColumns, usePageLayout } from "../PageColumns";
import { GlassCard } from "../GlassCard";
import { StatusBadge } from "../StatusBadge";
import { WasherTimeline } from "../WasherTimeline";
import { useLaundry } from "../../context/LaundryContext";
import { getWasherTiming } from "../../logic/laundryState";
import { formatClockHHmm, formatCountdownMMSS } from "../../data/mock";
import { theme } from "../../theme";
import { laundryCardStyles } from "./laundryCardStyles";
export function ActiveLaundryCard({ washer: w }) {
  const { t, language, residentMode, openResidentDialog } = useLaundry();
  const nowMs = useWallClock();
  const { wide } = usePageLayout();
  const testID = "my-washer-" + w.washerId;
  const washerLabel = language === "zh" ? `${w.washerId} 号机` : `Washer ${w.washerId}`;
  if (w.status === "Checked in") {
    return (
      <View testID={testID}>
        <GlassCard variant="light" frameId={testID} frameLabel={washerLabel} style={styles.heroCard}>
          <Text style={styles.washerTag}>{t.my.washerPrefix} / {w.washerId}</Text>
          <View style={styles.reservedHero}>
            <Text style={styles.heroStatusTitle}>{t.resident.reservedByYou}</Text>
            <LaundryArtwork washerId={w.washerId} status={w.status} language={language} style={styles.reservedArt} />
          </View>
          <Text style={styles.heroSub}>{t.room.reservedUntil} {formatClockHHmm(w.checkInExpiresAt)}</Text>
          {residentMode && <Pressable accessibilityRole="button" onPress={() => openResidentDialog("cancel", w.washerId)} style={styles.cancelHold}>
            <Text style={styles.cancelText}>{t.resident.cancelHold}</Text>
          </Pressable>}
        </GlassCard>
      </View>
    );
  }
  const isWashing = w.status === "Washing";
  const isOverdue = !isWashing && Boolean(w.isOverdue);
  const cycleLabel = t.cycles[w.cycleKey] || t.cycles.standard;

  const timing = getWasherTiming(w, nowMs);
  const timerLabel = isWashing ? t.my.washingTimerTitle : t.my.pickupTimerTitle;

  const timelineSteps = [
    {
      label: t.my.stepStarted,
      timeText: formatClockHHmm(w.startedAt),
      mode: "done",
    },
    {
      label: t.my.stepFinished,
      timeText: isWashing ? formatClockHHmm(w.washEndsAt) : formatClockHHmm(w.finishedAt),
      mode: isWashing ? "active" : "done",
    },
    {
      label: t.my.stepPickup,
      timeText: isWashing
        ? t.my.stepRunning
        : isOverdue
          ? t.my.stepOverdue
          : t.my.stepPending,
      mode: isWashing ? "pending" : isOverdue ? "overdue" : "active",
    },
  ];

  return (
    <View testID={testID}>
      <PageColumns
        primary={
          <>
            <GlassCard variant="light" frameId={testID} frameLabel={washerLabel} style={styles.heroCard}>
              <View style={styles.heroMain}>
                <View style={styles.heroLeft}>
                  <Text style={styles.washerTag}>
                    {t.my.washerPrefix} / {w.washerId}
                  </Text>
                  <Text style={styles.heroStatusTitle}>
                    {isWashing
                      ? t.status.Washing
                      : isOverdue
                        ? t.status.Overdue
                        : t.status.ReadyForPickup}
                  </Text>
                  <StatusBadge
                    color={
                      isWashing
                        ? theme.colors.dotWashing
                        : isOverdue
                          ? theme.colors.dotOverdue
                          : theme.colors.dotAwaiting
                    }
                    label={
                      isWashing
                        ? t.my.washingDesc
                        : language === "zh"
                          ? `${formatClockHHmm(w.finishedAt)} ${t.my.finishedAt}`
                          : `${t.my.finishedAt} ${formatClockHHmm(w.finishedAt)}`
                    }
                  />
                  <Text style={styles.heroSub}>
                    {isWashing ? t.my.washingTip : t.my.awaitingSubtitle}
                  </Text>
                </View>
                <LaundryArtwork
                  washerId={w.washerId}
                  status={w.status}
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
                    {w.durationMinutes} {t.my.minLabel}
                  </Text>
                </View>
              </View>
            </GlassCard>

            
            {isOverdue && (
              <GlassCard variant="alert" style={styles.overdueBanner}>
                <Text style={styles.overdueBannerTitle}>{t.my.overdueBannerTitle}</Text>
                <Text style={styles.overdueBannerBody}>{t.my.overdueBannerBody}</Text>
              </GlassCard>
            )}
          </>
        }
      >
        <GlassCard variant="dark" frameId={"my-timer-" + w.washerId} frameLabel={`${washerLabel} · ${timerLabel}`} style={styles.middleCard}>
          <Text style={styles.middleLabel}>◷ {timerLabel}</Text>
          {timing ? (
            <>
              <View style={styles.timerRow}>
                <Text testID={"washer-timer-" + w.washerId} style={[styles.timerDigits, isOverdue && styles.timerOverdueDigits]}>
                  {formatCountdownMMSS(timing.remainingSeconds)}
                </Text>
                <View style={styles.timerRight}>
                  <Text style={styles.deadlineText}>
                    {isWashing ? t.my.washingUntil : t.my.pickUpBy} {formatClockHHmm(timing.end)}
                  </Text>
                  <Text style={styles.hintText}>
                    {isWashing ? t.my.washingTip : isOverdue ? t.my.overdueCardSub : t.my.lateReminderHint}
                  </Text>
                </View>
              </View>
              <View
                testID={"washer-progress-" + w.washerId}
                accessibilityRole="progressbar"
                accessibilityLabel={timerLabel + " · " + w.washerId}
                accessibilityValue={{ min: 0, max: 100, now: Math.round(timing.progress * 100) }}
                style={styles.progressTrack}
              >
                <View style={[
                  styles.progressFill,
                  {
                    width: `${timing.progress * 100}%`,
                    backgroundColor: timing.urgent ? theme.colors.panelNegative : theme.colors.panelProgress,
                  },
                ]} />
              </View>
            </>
          ) : <Text style={styles.hintText}>{t.sensor.unknown}</Text>}
        </GlassCard>

        
        <WasherTimeline title={t.my.timelineTitle} steps={timelineSteps}
          frameId={"my-timeline-" + w.washerId} frameLabel={`${washerLabel} · ${t.my.timelineTitle}`} />

        <DrumSimulator washer={w} />
      </PageColumns>
    </View>
  );
}

const styles = { ...laundryCardStyles, ...StyleSheet.create({
  reservedHero: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  reservedArt: { width: "28%", maxWidth: 104 },
  cancelHold: { minHeight: 44, alignSelf: "flex-start", justifyContent: "center", paddingHorizontal: 12, marginTop: 10,
    backgroundColor: theme.colors.brandPale, borderRadius: 12, borderWidth: 1, borderColor: "#A8BACB" },
  cancelText: { color: theme.colors.brandDark, fontWeight: "600" },
  overdueBanner: {
    marginTop: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    gap: 4,
  },
  overdueBannerTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: theme.colors.badgeOverdueText,
  },
  overdueBannerBody: {
    fontSize: 12.5,
    lineHeight: 17,
    color: theme.colors.badgeOverdueText,
  },
  timerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  timerDigits: {
    fontSize: 42,
    fontWeight: "700",
    color: theme.colors.panelText,
    fontVariant: ["tabular-nums"],
    letterSpacing: -1,
  },
  timerOverdueDigits: {
    color: theme.colors.panelNegative,
  },
  timerRight: {
    flex: 1,
    alignItems: "flex-end",
    gap: 4,
  },
  deadlineText: {
    fontSize: 14.5,
    fontWeight: "700",
    color: theme.colors.panelText,
    textAlign: "right",
  },
  hintText: {
    fontSize: 12,
    color: theme.colors.panelMuted,
    textAlign: "right",
  },
  progressTrack: {
    height: 4,
    borderRadius: 99,
    backgroundColor: theme.colors.panelProgressTrack,
    marginTop: 14,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 99,
  },
}) };
