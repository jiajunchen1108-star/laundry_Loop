// Wraps card contents in the selected glass material.
import { StyleSheet, View } from "react-native";
import { theme } from "../theme";
import { GlassSurface } from "./GlassSurface";

export function GlassCard({ variant = "light", frameId, frameLabel, style, children }) {
  const isAlert = variant === "alert";

  return (
    <View style={[styles.base, isAlert && styles.alert, style]}>
      {!isAlert && <GlassSurface variant={variant} radius={theme.radius.card} frameId={frameId} frameLabel={frameLabel} />}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: theme.radius.card,
    padding: theme.spacing.cardPad,
    shadowColor: theme.colors.brandDark,
    shadowOffset: { width: 0, height: 9 },
    shadowOpacity: 0.16,
    shadowRadius: 15,
    elevation: 3,
  },
  alert: {
    backgroundColor: theme.colors.badgeOverdueBg,
    borderColor: theme.colors.badgeOverdueBorder,
    borderWidth: 1,
  },
});
