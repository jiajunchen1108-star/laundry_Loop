// Reports simulated drum weights for pickup detection.
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useLaundry } from "../context/LaundryContext";
import { SINGLE_ITEM_GRAMS } from "../data/mock";
import { theme } from "../theme";

export function DrumSimulator({ washer }) {
  const { t, readOnlyRoom, residentMode, syncStatus, submitSimulatedPickup, simulateWashFinished, simulateDrumWeight } = useLaundry();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const residentPickup = residentMode && washer.isMine && !washer.hardware &&
    washer.status === "Awaiting pickup" && Boolean(washer.sessionId);
  if (readOnlyRoom && !residentPickup) return null;
  const grams = washer.loadWeightGrams;
  const reading = Number.isSafeInteger(grams) ? `${grams} g` : t.sensor.unknown;
  const id = washer.washerId;
  const actions = residentPickup ? [[t.resident.confirmPickup, () => submitSimulatedPickup(id, washer.sessionId)]]
    : washer.status === "Washing"
    ? [[t.my.simulateFinishBtn, () => simulateWashFinished(id)]]
    : [[t.sensor.oneItem, () => simulateDrumWeight(id, SINGLE_ITEM_GRAMS)],
       [t.sensor.empty, () => simulateDrumWeight(id, 0)]];

  async function send(action) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (failure) {
      setError(t.resident[failure.message] ?? t.resident.failed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.panel}>
      <Text style={styles.title}>{t.sensor.title} · {id}</Text>
      <Text style={styles.reading}>{t.sensor.netWeight} · {reading}</Text>
      <View style={styles.actions}>
        {actions.map(([label, action]) => (
          <Pressable key={label} accessibilityRole="button" disabled={busy || residentPickup && !syncStatus.ok}
            onPress={() => send(action)} style={styles.button}>
            <Text style={styles.buttonText}>{label}</Text>
          </Pressable>
        ))}
      </View>
      {error ? <Text accessibilityRole="alert" style={styles.reading}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: 8, padding: 12, borderRadius: theme.radius.card, backgroundColor: theme.colors.modalBg },
  title: { fontSize: 15, fontWeight: "700", color: theme.colors.ink },
  reading: { fontSize: 14, color: theme.colors.inkMuted },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  button: { justifyContent: "center", minHeight: 44, paddingHorizontal: 12, paddingVertical: 7,
    borderRadius: theme.radius.card - 12, backgroundColor: theme.colors.brand },
  buttonText: { fontSize: 14, fontWeight: "600", color: theme.colors.white },
});
