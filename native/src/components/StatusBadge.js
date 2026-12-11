// Displays the localized washer status with its assigned color.
import { StyleSheet, Text, View } from "react-native";
import { theme } from "../theme";

export function getWasherDotColor(washer) {
  if (!washer) return theme.colors.dotAvailable;
  if (washer.online === false || washer.status === "Unavailable") return theme.colors.inkMuted;
  if (washer.status === "Checked in") return theme.colors.brand;
  if (washer.status === "Awaiting pickup") {
    return washer.isOverdue ? theme.colors.dotOverdue : theme.colors.dotAwaiting;
  }
  if (washer.status === "Washing") {
    return theme.colors.dotWashing;
  }
  return theme.colors.dotAvailable;
}

export function washerStatusLabel(washer, t) {
  if (washer.online === false) return t.status.Offline;
  if (washer.status === "Checked in" && washer.isMine) return t.resident.reservedByYou;
  if (washer.status === "Awaiting pickup" && washer.isOverdue) return t.status.Overdue;
  return t.status[washer.status] ?? t.status.Unavailable;
}

export function StatusBadge({ color, label, lightText = false, pill = false }) {
  return (
    <View style={[styles.row, pill && styles.pill]}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text
        style={[
          styles.label,
          lightText ? styles.labelLight : styles.labelDark,
          pill && styles.pillLabel,
        ]}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: theme.radius.pill,
    backgroundColor: theme.colors.glassLightBg,
    borderWidth: 1,
    borderColor: theme.colors.panelBorder,
  },
  dot: {
    width: 9,
    height: 9,
    borderRadius: 99,
  },
  label: {
    flexShrink: 1,
    fontSize: 15,
    fontWeight: "600",
  },
  labelDark: {
    color: theme.colors.ink,
  },
  labelLight: {
    color: theme.colors.white,
  },
  pillLabel: {
    fontSize: 12,
  },
});
