// Shows a washer in the room list and opens its details.
import { SegmentedGlassFrameTint } from "../GlassFrameTint";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { getWasherDotColor, washerStatusLabel } from "../StatusBadge";
import { formatClockHHmm } from "../../data/mock";
import { theme } from "../../theme";

export function WasherRow({ washer, index, count, t, compact, syncStatus, residentMode, residentBusy, readOnlyRoom, onDetails, onWash, onReserve }) {
  const { washerId, loadWeightGrams } = washer;
  const label = washerStatusLabel(washer, t);
  const weight = Number.isSafeInteger(loadWeightGrams) ? loadWeightGrams + " g" : t.sensor.unknown;
  const available = washer.online !== false && washer.status === "Available";
  const showCheckIn = available && (residentMode ? syncStatus.ok : !readOnlyRoom);
  const ownWash = washer.isMine && washer.status !== "Available";
  const action = showCheckIn ? (residentMode ? t.resident.reserve : t.room.checkInPill) : ownWash ? t.room.myWashPill : null;
  const last = index === count - 1;
  return (
    <View style={[styles.listSegment, index === 0 && styles.firstRow, last && styles.listEnd]}>
      <SegmentedGlassFrameTint id="room-status" label={t.room.statusHeader} variant="light" edge={index === 0 ? "top" : last ? "bottom" : "middle"} />
      <View style={[styles.washerLine, index < count - 1 && styles.washerRowBorder]}>
        <Pressable testID={"washer-row-" + washerId}
          accessibilityRole="button" accessibilityLabel={t.room.viewDetails + " · " + washerId + " · " + label}
          style={({ pressed }) => [styles.detailLink, pressed && styles.mobileRowPressed]}
          onPress={() => onDetails(washerId)}>
          <Text style={compact ? styles.mobileWasherNumber : styles.washerNum}>{washerId}</Text>
          <View style={styles.rowDivider} />
          <View style={styles.rowMain}>
            <View style={styles.rowStatusLine}>
              <View style={[styles.smallDot, { backgroundColor: getWasherDotColor(washer) }]} />
              <Text style={styles.rowHeadline}>{label}</Text>
            </View>
            <Text style={styles.rowSubline}>{t.sensor.netWeight} · {weight}</Text>
            {washer.status === "Washing" && Number.isFinite(washer.washEndsAt) && (
              <Text style={styles.rowSubline}>{t.room.cycleEndsAt} {formatClockHHmm(washer.washEndsAt)}</Text>
            )}
          </View>
        </Pressable>
        {action && (
          <Pressable accessibilityRole="button" accessibilityLabel={action + " · " + washerId}
            disabled={residentMode && residentBusy}
            onPress={() => {
              if (showCheckIn) onReserve(washerId);
              else onWash(washerId);
            }}
            style={showCheckIn ? styles.checkInPill : styles.myWashPill}>
            <Text style={showCheckIn ? styles.checkInPillText : styles.myWashPillText}>{action}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  listSegment: { backgroundColor: "rgba(170,191,211,.54)", paddingHorizontal: 16, borderColor: "#A8BACB", borderLeftWidth: 1, borderRightWidth: 1 },
  firstRow: { borderTopWidth: 1, borderTopLeftRadius: 14, borderTopRightRadius: 14 },
  listEnd: { borderBottomWidth: 1, borderBottomLeftRadius: 14, borderBottomRightRadius: 14 },
  washerLine: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 74 },
  detailLink: { flex: 1, minWidth: 0, minHeight: 56, paddingVertical: 8, flexDirection: "row", alignItems: "center" },
  mobileRowPressed: { backgroundColor: theme.colors.dividerLight },
  mobileWasherNumber: { minWidth: 28, color: theme.colors.inkMuted, fontSize: 19, fontWeight: "600", fontVariant: ["tabular-nums"] },
  washerRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.dividerLight,
  },
  washerNum: {
    width: 34,
    fontSize: 22,
    fontWeight: "700",
    color: theme.colors.inkMuted,
    fontVariant: ["tabular-nums"],
  },
  rowDivider: {
    width: 1,
    height: 30,
    backgroundColor: theme.colors.dividerLight,
    marginHorizontal: 9,
  },
  rowMain: {
    flex: 1,
    gap: 3,
  },
  rowStatusLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  smallDot: {
    width: 8,
    height: 8,
    borderRadius: 99,
  },
  rowHeadline: {
    flexShrink: 1,
    fontSize: 16,
    fontWeight: "700",
    color: theme.colors.inkStrong,
  },
  rowSubline: {
    fontSize: 13,
    color: theme.colors.inkMuted,
  },
  myWashPill: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: theme.radius.pill,
    borderWidth: 1,
    borderColor: theme.colors.panelBorder,
    backgroundColor: theme.colors.brandPale,
  },
  myWashPillText: {
    fontSize: 12,
    fontWeight: "600",
    color: theme.colors.ink,
  },
  checkInPill: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.successBg,
    borderWidth: 1,
    borderColor: theme.colors.successBorder,
  },
  checkInPillText: {
    fontSize: 12,
    fontWeight: "700",
    color: theme.colors.badgeOnTimeText,
  },
});
