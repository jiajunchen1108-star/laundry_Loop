// Shows one washer and the actions available for its current state.
import { Pressable, StyleSheet, Text, View } from "react-native";
import { AppShell } from "../components/AppShell";
import { GlassCard } from "../components/GlassCard";
import { getWasherDotColor, StatusBadge, washerStatusLabel } from "../components/StatusBadge";
import { useLaundry } from "../context/LaundryContext";
import { formatClockHHmm } from "../data/mock";
import { theme } from "../theme";

export function WasherDetailsScreen({ route, navigation }) {
  const { appState, t, language, dataSource, syncStatus, roomSnapshotPending } = useLaundry();
  const washerId = route.params?.washerId;
  const washer = appState.washers.find(item => item.washerId === washerId);
  const title = washer ? (language === "zh" ? washerId + " " + t.room.washer : t.room.washer + " " + washerId) : t.room.details;
  let emptyMessage = t.room.washerNotFound;
  if (!washerId) emptyMessage = t.room.missingWasherId;
  else if (dataSource === "nodered" && !syncStatus.ok) emptyMessage = t.room.detailsSyncFailed;
  else if (roomSnapshotPending) emptyMessage = t.room.loadingWashers;
  const fields = [];
  if (washer) {
    fields.push([t.sensor.netWeight, Number.isSafeInteger(washer.loadWeightGrams) ? washer.loadWeightGrams + " g" : t.sensor.unknown]);
    if (washer.cycleKey) fields.push([t.my.cycleLabel, t.cycles[washer.cycleKey] ?? washer.cycleKey]);
    if (washer.status === "Checked in" && Number.isFinite(washer.checkInExpiresAt)) fields.push([t.room.reservedUntil, formatClockHHmm(washer.checkInExpiresAt)]);
    if (washer.status === "Washing" && Number.isFinite(washer.washEndsAt)) fields.push([t.room.cycleEndsAt, formatClockHHmm(washer.washEndsAt)]);
    if (washer.status === "Awaiting pickup") {
      fields.push(
        [t.my.pickUpBy, washer.pickupDeadline || t.sensor.unknown],
        [t.room.minutesRemaining, Number.isInteger(washer.minutesLeft) ? washer.minutesLeft + " " + t.room.minUnit : t.sensor.unknown]
      );
    }
  }
  return (
    <AppShell title={title} locationText={t.locationRoom}>
      <View testID={washer ? "washer-detail-" + washerId : "washer-detail-missing"}>
        <GlassCard frameId={"room-washer-" + (washerId || "empty")} frameLabel={title}>
          {washer ? (
            <View style={styles.facts}>
              <StatusBadge label={washerStatusLabel(washer, t)} color={getWasherDotColor(washer)} />
              {fields.map(([label, value]) => (
                <View key={label} style={styles.row}>
                  <Text style={styles.label}>{label}</Text>
                  <Text style={styles.value}>{value}</Text>
                </View>
              ))}
            </View>
          ) : <Text accessibilityLiveRegion="polite" style={styles.label}>{emptyMessage}</Text>}
        </GlassCard>
        <Pressable testID="back-to-room" accessibilityRole="button" onPress={() => navigation.popTo("RoomMain")} style={styles.back}>
          <Text style={styles.backText}>{t.room.backToRoom}</Text>
        </Pressable>
      </View>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  facts: { gap: 12 },
  row: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 12 },
  label: { color: theme.colors.inkMuted, fontSize: 15 },
  value: { color: theme.colors.ink, fontWeight: "600", fontSize: 15 },
  back: { alignSelf: "flex-start", minHeight: 44, justifyContent: "center", marginTop: 8, paddingHorizontal: 6 },
  backText: { color: theme.colors.brandDark, fontWeight: "600" },
});
